// Song clips on the shared screen. The host's taps arrive as views; this decides what to play.
const FADE = 0.01; // seconds, so that a cut does not click

// last is the key of the previous view: undefined on a fresh page, null when it had no song.
// reconnected: taps may have been missed, and their moment has passed.
export function cue(view, last, reconnected = false) {
  if (!view.song) return { key: null, action: 'stop' };
  const key = `${view.step}:${view.song.plays}`;
  if (view.buzzedBy || view.song.ms === null) return { key, action: 'stop' };
  // A page that has just opened stays silent until the next tap.
  if (last === undefined || last === key) return { key, action: 'keep' };
  return { key, action: reconnected ? 'stop' : 'play' };
}

export function startSound({ button, onError, onPlay = () => {} }) {
  const audio = new AudioContext();
  const loaded = new Map(); // song id -> promise of its sound
  let last;
  let playing = null;
  let request = 0; // rises with every stop, so a clip still loading knows it is no longer wanted
  let wanted = false; // songs are still to come
  let current = null; // the song on show, whose failure is worth a message

  const showButton = () => { button.hidden = !wanted || audio.state === 'running'; };
  audio.addEventListener('statechange', showButton);

  function start(buffer, from, seconds) {
    const source = new AudioBufferSourceNode(audio, { buffer });
    const gain = audio.createGain();
    const now = audio.currentTime;
    const length = Math.min(seconds, buffer.duration - from);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(1, now + FADE);
    gain.gain.setValueAtTime(1, now + length - FADE);
    gain.gain.linearRampToValueAtTime(0, now + length);
    source.connect(gain).connect(audio.destination);
    source.start(now, from, length);
    playing = source;
    source.onended = () => { if (playing === source) onPlay(false); };
    onPlay(true);
  }

  function stop() {
    request += 1;
    playing?.stop();
    playing = null;
    onPlay(false);
  }

  function load(id) {
    if (!loaded.has(id)) {
      const sound = fetch(`/song/${id}`).then(async (res) => {
        if (!res.ok) throw new Error(`song: ${res.status}`);
        return audio.decodeAudioData(await res.arrayBuffer());
      });
      sound.catch(() => {
        loaded.delete(id); // the next tap tries again
        if (current === id) onError(true);
      });
      loaded.set(id, sound);
    }
    return loaded.get(id);
  }

  async function play({ id, from, ms }) {
    stop();
    const mine = request;
    try {
      const buffer = await load(id);
      if (request !== mine || audio.state !== 'running') return;
      if (from >= buffer.duration) throw new Error('the start is past the end of the song');
      start(buffer, from, ms / 1000);
      onError(false);
    } catch (error) {
      console.error('Could not play the song:', error);
      if (current === id) onError(true);
    }
  }

  // Two notes: the host hears that the TV has sound, and at what volume.
  function chime() {
    [660, 880].forEach((frequency, i) => {
      const note = new OscillatorNode(audio, { frequency });
      const gain = new GainNode(audio, { gain: 0.2 });
      note.connect(gain).connect(audio.destination);
      note.start(audio.currentTime + i * 0.18);
      note.stop(audio.currentTime + i * 0.18 + 0.16);
    });
  }

  button.addEventListener('click', async () => {
    await audio.resume();
    chime();
  });

  return {
    see(view, reconnected) {
      wanted = view.songs > 0;
      showButton();
      const { song } = view;
      if ((song?.id ?? null) !== current) {
        current = song?.id ?? null;
        onError(false);
      }
      const { key, action } = cue(view, last, reconnected);
      const stopped = action === 'stop' && last !== undefined;
      last = key;
      if (stopped) stop();
      if (!song) return;
      // Whole songs take much memory: keep this one and the next.
      for (const id of loaded.keys()) if (id !== song.id && id !== song.next) loaded.delete(id);
      load(song.id);
      if (song.next) load(song.next);
      if (action === 'play') play(song);
    },
  };
}
