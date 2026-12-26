// The song folder: a file name is the answer, and may end with the second to start from.
const SONG = /^(.*?)(?: @(\d+))?\.(?:mp3|m4a|wav)$/i;

export function songOf(file) {
  const [, title, from = 0] = SONG.exec(file);
  return { title: title.trim().normalize('NFC'), from: Number(from) }; // a Mac splits й and ё in file names
}

export function usableSongs(names) {
  const shown = names.filter((name) => !name.startsWith('.')).sort();
  const usable = (name) => SONG.test(name) && songOf(name).title !== '';
  return { songs: shown.filter(usable), ignored: shown.filter((name) => !usable(name)) };
}
