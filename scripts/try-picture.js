// Draws one description (the first argument, or a sample) and saves data/try.jpg, to check the key and the model.
// Run: node --env-file-if-exists=.env scripts/try-picture.js
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { makeDrawPicture } from '../src/gemini.js';

const dataDir = new URL('../data/', import.meta.url);
const file = fileURLToPath(new URL('try.jpg', dataDir));
const drawPicture = makeDrawPicture({ apiKey: process.env.GEMINI_API_KEY });

try {
  const { data, mimeType } = await drawPicture(process.argv[2] ?? 'Рыжий кот в красном шарфе и валенках несёт пузатый самовар.');
  mkdirSync(dataDir, { recursive: true });
  writeFileSync(file, data);
  console.log(`Saved ${file} (${mimeType}, ${data.length} bytes)`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
