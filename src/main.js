// Startup: reads settings, starts the server, prints the links.
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from './server.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const dataDir = path.join(root, 'data');
const port = Number(process.env.PORT || 3000);

function hostKey() {
  const file = path.join(dataDir, 'host-key');
  try {
    const saved = readFileSync(file, 'utf8').trim();
    if (saved) return saved;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  const key = randomBytes(16).toString('hex');
  writeFileSync(file, key, { mode: 0o600 });
  return key;
}

function lanAddress() {
  const { en0 = [], ...others } = networkInterfaces();
  const found = [en0, ...Object.values(others)].flat().find((a) => a.family === 'IPv4' && !a.internal);
  return found?.address;
}

async function pictureMaker(apiKey) {
  try {
    const { makeDrawPicture } = await import('./gemini.js');
    return makeDrawPicture({ apiKey });
  } catch (error) {
    if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
    return () => Promise.reject(new Error('picture drawing is not built yet'));
  }
}

const address = process.env.HOST_IP || lanAddress();
if (!address) console.warn('No network address found: phones cannot connect. Join Wi-Fi or set HOST_IP.');
if (!process.env.GEMINI_API_KEY) console.warn('GEMINI_API_KEY is missing: Round 3 pictures will not work.');

mkdirSync(dataDir, { recursive: true });
const key = hostKey();
const phoneUrl = `http://${address || 'localhost'}:${port}/`;
const server = await createServer({
  tasks: JSON.parse(readFileSync(path.join(root, 'content', 'tasks.json'), 'utf8')),
  dataDir,
  hostKey: key,
  publicUrl: phoneUrl,
  drawPicture: await pictureMaker(process.env.GEMINI_API_KEY),
});

try {
  server.listen(port);
  await once(server, 'listening');
} catch (error) {
  if (error.code !== 'EADDRINUSE') throw error;
  console.error(`Port ${port} is already in use. Close the other program or start with PORT=<number>.`);
  process.exit(1);
}

console.log(`Shared screen: http://localhost:${port}/screen
Host:          ${phoneUrl}host?key=${key}
Phones:        ${phoneUrl}`);
