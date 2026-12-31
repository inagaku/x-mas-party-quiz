// The host's song chart: shows where the song is, plays it on the TV from any place, and pauses it.
const BARS = 200;
const RATE = 8000; // samples per second: enough for a chart, and small in a phone's memory

export const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

// The average power of each equal part, against the strongest. Peaks would make a loud song one solid block.
export function loudness(samples, bars = BARS) {
  const part = samples.length / bars;
  const powers = Array.from({ length: bars }, (_, i) => {
    const piece = samples.subarray(Math.floor(i * part), Math.floor((i + 1) * part));
    return piece.reduce((sum, v) => sum + v * v, 0) / (piece.length || 1);
  });
  const most = Math.max(...powers) || 1;
  return powers.map((v) => v / most);
}

// Where a song is, some seconds after the server said so. It stops at the end of its clip.
export function placeOf({ at, leftMs }, since, duration = Infinity) {
  const place = Math.min(at + Math.min(since, leftMs / 1000), duration);
  return { place, playing: since < leftMs / 1000 && place < duration };
}

async function loadChart(id) {
  const res = await fetch(`/song/${id}`);
  if (!res.ok) throw new Error(`song: ${res.status}`);
  const buffer = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await res.arrayBuffer());
  return { duration: buffer.duration, bars: loudness(buffer.getChannelData(0)) };
}

// send posts an action. The element is one for the whole page, so that a repaint does not draw the chart again.
export function createPlayer(send) {
  const element = document.createElement('div');
  element.className = 'player';
  element.innerHTML = `<button type="button"></button><div class="chart"><canvas></canvas><i></i>
    <input type="range" min="0" step="1" aria-label="Place in the song"></div><p><span></span><span></span></p>`;
  const [toggle, chart, canvas, line, range] = ['button', '.chart', 'canvas', 'i', 'input'].map((s) => element.querySelector(s));
  const [now, note] = element.querySelectorAll('span');
  let song = null;
  let step;
  let busy = false; // somebody is answering
  let seen = 0; // when the server last said where the song is
  let sound = null; // { duration, bars } of this song, once loaded
  let drag = null; // the second under the finger

  const current = () => placeOf(song, (performance.now() - seen) / 1000, sound?.duration);

  function show() {
    if (!song) return;
    const { place, playing } = current();
    const shown = drag ?? place;
    now.textContent = clock(shown) + (sound ? ` / ${clock(sound.duration)}` : '');
    toggle.textContent = playing ? '❚❚ Pause' : '▶ Play';
    toggle.disabled = range.disabled = busy;
    if (!sound) return;
    line.style.left = `${(shown / sound.duration) * 100}%`;
    range.value = shown;
    range.setAttribute('aria-valuetext', clock(shown));
  }

  function draw() {
    canvas.width = BARS * 4;
    canvas.height = 96;
    const paper = canvas.getContext('2d');
    paper.fillStyle = getComputedStyle(element).color;
    sound?.bars.forEach((v, i) => paper.fillRect(i * 4, 48 - v * 46, 3, Math.max(2, v * 92)));
  }

  function load(id) {
    sound = null;
    drag = null;
    draw();
    line.hidden = range.hidden = true;
    note.textContent = 'Loading the chart…';
    loadChart(id).then((loaded) => {
      if (song?.id !== id) return;
      sound = loaded;
      range.max = Math.floor(sound.duration);
      line.hidden = range.hidden = false;
      note.textContent = 'Tap to play from there';
      draw();
      show();
    }).catch((error) => {
      console.error('Could not draw the song:', error);
      if (song?.id === id) note.textContent = 'No chart for this song';
    });
  }

  const seek = (value) => send({ type: 'seek', step, value });

  toggle.addEventListener('click', () => {
    const { place, playing } = current();
    if (playing) send({ type: 'pause', step });
    else seek(sound && place >= sound.duration ? 0 : place);
  });
  // The range is for the keyboard. A finger uses the chart itself: iPhones do not jump to a tap on a range.
  range.addEventListener('change', () => seek(Number(range.value)));
  const under = (event) => {
    const { left, width } = chart.getBoundingClientRect();
    return Math.min(1, Math.max(0, (event.clientX - left) / width)) * (sound.duration - 0.1);
  };
  chart.addEventListener('pointerdown', (event) => {
    if (!sound || busy || event.button) return;
    chart.setPointerCapture(event.pointerId);
    drag = under(event);
    show();
  });
  chart.addEventListener('pointermove', (event) => {
    if (drag === null) return;
    drag = under(event);
    show();
  });
  chart.addEventListener('pointerup', () => {
    if (drag === null) return;
    seek(drag);
    drag = null;
  });
  chart.addEventListener('pointercancel', () => { drag = null; });
  setInterval(show, 100);

  return {
    see(view, slot) {
      const changed = view.song?.id !== song?.id;
      ({ song, step } = view);
      busy = Boolean(view.buzzedBy);
      seen = performance.now();
      if (!song) return;
      if (busy) drag = null;
      if (slot && !slot.contains(element)) slot.replaceChildren(element);
      if (changed) load(song.id);
      show();
    },
  };
}
