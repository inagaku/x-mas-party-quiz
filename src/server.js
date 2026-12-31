// HTTP, live updates, cookies, saving, picture requests and the writing timer.
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';
import { createGame, CYCLES, dispatch, FILL_MS, GameError, WRITE_MS } from './game.js';
import { usableSongs } from './songs.js';
import { viewFor } from './view.js';

const PUBLIC = fileURLToPath(new URL('../public', import.meta.url));
const CHARACTERS = fileURLToPath(new URL('../cartoon-characters', import.meta.url));
const PAGES = { '/': 'phone.html', '/screen': 'screen.html', '/host': 'host.html' };
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.wav': 'audio/wav',
  '.woff2': 'font/woff2', '.ico': 'image/x-icon',
};
const EXTENSIONS = { 'image/jpeg': '.jpg', 'image/png': '.png' };
const ALLOWED = {
  phone: ['join', 'claim', 'buzz', 'describe', 'fill', 'rate'],
  host: [
    'showLobby', 'start', 'setCycles', 'toggleRound', 'moveRound', 'correct', 'wrong', 'undo', 'hint', 'play', 'seek', 'pause', 'reveal', 'next', 'skipRound', 'closeRating',
    'retryPicture', 'skipPicture', 'rewriteSame', 'rewriteNew', 'sortAnswer', 'adjust', 'freeSeat', 'newGame',
  ],
};
const BODY_LIMIT = 10 * 1024;
const PING_MS = 10000;
const DRAW_MS = 130000;

const digest = (text) => createHash('sha256').update(text).digest();
const same = (a, b) => timingSafeEqual(digest(a), digest(b));

const cookies = (req) => Object.fromEntries(
  (req.headers.cookie ?? '').split(';').map((part) => part.trim().split('=')),
);
const setCookie = (name, value) => `${name}=${value}; HttpOnly; SameSite=Lax; Path=/; Max-Age=86400`;

function send(res, status, body = '', type = 'text/plain; charset=utf-8', headers = {}) {
  res.writeHead(status, { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff', ...headers });
  res.end(body);
}
const sendJson = (res, status, value, headers) => send(res, status, JSON.stringify(value), TYPES['.json'], headers);
const refuse = (res, status, message) => sendJson(res, status, { message });
const notFound = (res) => send(res, 404, 'Not found');

async function sendFile(res, file, headers) {
  let body;
  try {
    body = await readFile(file);
  } catch (error) {
    if (!['ENOENT', 'EISDIR', 'ENOTDIR', 'ERR_INVALID_ARG_VALUE'].includes(error.code)) console.error(error);
    return notFound(res);
  }
  return send(res, 200, body, TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream', headers);
}

async function readBody(req) {
  const chunks = [];
  let size = 0;
  // An oversized body is still read to the end, so the client gets the 413 instead of a reset.
  for await (const chunk of req) {
    size += chunk.length;
    if (size <= BODY_LIMIT) chunks.push(chunk);
  }
  return size > BODY_LIMIT ? null : Buffer.concat(chunks).toString();
}

// Throws if the save cannot be shown with the current tasks.
function checkSave(state, ctx) {
  const listed = ctx.tasks.humans.map(({ file }) => file).sort();
  if (JSON.stringify(Object.values(state.pics).sort()) !== JSON.stringify(listed)) {
    throw new Error('its pictures do not match the tasks');
  }
  if (state.phase !== 'lobby' && !Array.isArray(state.rounds)) throw new Error('it is from an older version');
  // A game that has not finished Round 3 needs a character for every cycle.
  // A save without its own number of cycles was dealt in fours.
  if (state.r3 && state.round <= state.rounds.indexOf('describe')) {
    const { deck, cycles } = state.r3;
    if (deck.length !== (cycles ? cycles * state.players.length : 4 * CYCLES)) throw new Error('its characters do not match its cycles');
  }
  viewFor(state, { role: 'host' }, ctx);
}

function readSongs(dir) {
  if (!dir) return usableSongs([]);
  try {
    return usableSongs(readdirSync(dir));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return usableSongs([]); // no folder: the game has no song round
  }
}

export async function createServer({
  tasks, songsDir, dataDir, hostKey, publicUrl, drawPicture, writeMs = WRITE_MS, fillMs = FILL_MS, drawMs = DRAW_MS, pingMs = PING_MS,
}) {
  const saveFile = path.join(dataDir, 'game.json');
  const pictures = path.join(dataDir, 'pictures');
  const qr = await QRCode.toString(publicUrl, { type: 'svg' });
  const { songs, ignored: ignoredSongs } = readSongs(songsDir);
  const streams = new Map(); // response -> { role, token }
  const jobs = new Map(); // "step:playerId" -> AbortController of a picture request
  let timer = null;
  let rewriteTimers = [];
  let closed = false;

  const context = () => ({ now: Date.now(), random: Math.random, tasks, songs, ignoredSongs, writeMs, fillMs });

  function load() {
    let text;
    try {
      text = readFileSync(saveFile, 'utf8');
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      return createGame(context());
    }
    try {
      const saved = JSON.parse(text);
      checkSave(saved, context());
      // A stop during writing must not use up the writing time.
      if (saved.phase === 'write') saved.r3.deadline = Date.now() + writeMs;
      if (saved.phase === 'fill') saved.feud.deadline = Date.now() + fillMs;
      for (const { rewrite } of saved.r3?.entries ?? []) if (rewrite) rewrite.deadline = Date.now() + writeMs;
      return saved;
    } catch (error) {
      const broken = path.join(dataDir, 'game.broken.json');
      renameSync(saveFile, broken);
      console.error(`The saved game cannot be used (${error.message}). Moved to ${broken}; starting a new game.`);
      return createGame(context());
    }
  }

  mkdirSync(pictures, { recursive: true });
  let state = load();

  function save() {
    try {
      writeFileSync(`${saveFile}.tmp`, JSON.stringify(state), { mode: 0o600 }); // holds player tokens
      renameSync(`${saveFile}.tmp`, saveFile);
    } catch (error) {
      console.error('Could not save the game:', error);
    }
  }

  const playerByToken = (token) => (token ? state.players.find((p) => p.token === token) : undefined);

  function push(res, { role, token }) {
    try {
      const view = viewFor(state, { role, playerId: playerByToken(token)?.id }, context());
      if (role === 'host') view.phoneUrl = publicUrl;
      res.write(`data: ${JSON.stringify(view)}\n\n`);
    } catch (error) {
      console.error('Could not send a view:', error);
    }
  }

  function apply(action) {
    state = dispatch(state, action, context());
    save();
    for (const [res, who] of streams) push(res, who);
    resume();
  }

  // Starts whatever the current state is waiting for: the writing timers or pictures.
  function resume() {
    if (closed) return;
    clearTimeout(timer);
    rewriteTimers.forEach(clearTimeout);
    rewriteTimers = [];
    if (state.phase === 'write' || state.phase === 'fill') {
      const { step } = state;
      const { deadline } = state.phase === 'write' ? state.r3 : state.feud;
      timer = setTimeout(() => apply({ type: 'timeUp', step }), Math.max(0, deadline - Date.now()));
    }
    if (state.phase !== 'draw') return;
    for (const entry of state.r3.entries) {
      const key = `${state.step}:${entry.playerId}`;
      if (entry.status === 'pending' && !jobs.has(key)) draw(key, state.step, entry);
      if (entry.status === 'rewriting') {
        const { step } = state;
        const { playerId, rewrite } = entry;
        rewriteTimers.push(setTimeout(() => apply({ type: 'rewriteTimeUp', step, playerId }), Math.max(0, rewrite.deadline - Date.now())));
      }
    }
  }

  async function draw(key, step, { playerId, text }) {
    const abort = new AbortController();
    jobs.set(key, abort);
    const failure = (message, code) => Object.assign(new Error(message), { code });
    const limit = setTimeout(() => abort.abort(failure(`no picture within ${drawMs / 1000} s`, 'time_limit')), drawMs);
    const aborted = new Promise((_resolve, reject) => {
      abort.signal.addEventListener('abort', () => reject(abort.signal.reason));
    });
    const wanted = () => !closed && state.step === step
      && state.r3.entries.some((e) => e.playerId === playerId && e.status === 'pending');
    let result = { type: 'pictureFailed', step, playerId };
    try {
      const { data, mimeType } = await Promise.race([
        // then() turns a synchronous throw into a rejection, so apply() never re-enters resume().
        Promise.resolve().then(() => drawPicture(text, { signal: abort.signal })),
        aborted,
      ]);
      if (!wanted()) return;
      if (!Object.hasOwn(EXTENSIONS, mimeType) || !data?.length) throw failure(`unusable picture (${mimeType})`, 'bad_file');
      const picture = randomBytes(12).toString('hex');
      writeFileSync(path.join(pictures, picture + EXTENSIONS[mimeType]), data);
      result = { type: 'pictureReady', step, playerId, picture };
    } catch (error) {
      // A DOMException has a numeric code, which says nothing to the host.
      const code = typeof error?.code === 'string' ? error.code : null;
      result.reason = code;
      if (!closed) {
        console.error(`Picture failed${code ? ` (${code})` : ''}:`, `${error?.message ?? error}${error?.reply ? ` | ${error.reply}` : ''}`);
      }
    } finally {
      clearTimeout(limit);
      jobs.delete(key);
    }
    if (!wanted()) return;
    try {
      apply(result);
    } catch (error) {
      console.error('Could not record a picture:', error);
    }
  }

  async function act(req, res, role) {
    if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
      return refuse(res, 415, 'Send application/json');
    }
    const text = await readBody(req);
    if (text === null) return refuse(res, 413, 'Too long');
    let body;
    try {
      body = JSON.parse(text);
    } catch {
      body = null;
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) return refuse(res, 400, 'Send a JSON object');

    const jar = cookies(req);
    if (!Object.hasOwn(ALLOWED, role) || !ALLOWED[role].includes(body.type)) return refuse(res, 403, 'Not allowed');
    if (role === 'host' && !same(jar.host ?? '', hostKey)) return refuse(res, 403, 'Not allowed');

    let action = body;
    let headers;
    if (role === 'phone') {
      const player = playerByToken(jar.phone);
      if (body.type === 'join' || body.type === 'claim') {
        // A phone that already plays keeps its token, so the rules refuse a second seat.
        const token = player ? jar.phone : randomBytes(16).toString('hex');
        action = { type: body.type, name: body.name, playerId: body.playerId, token };
        headers = { 'Set-Cookie': setCookie('phone', token) };
      } else {
        if (!player) return refuse(res, 403, 'Сначала войди в игру');
        action = { ...body, playerId: player.id };
      }
    }
    try {
      apply(action);
    } catch (error) {
      if (error instanceof GameError) return refuse(res, 409, error.message);
      throw error;
    }
    return sendJson(res, 200, {}, headers);
  }

  function events(req, res, role) {
    const jar = cookies(req);
    if (!['screen', 'phone', 'host'].includes(role) || (role === 'host' && !same(jar.host ?? '', hostKey))) {
      return refuse(res, 403, 'Not allowed');
    }
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' });
    res.write('retry: 1000\n\n');
    const who = { role, token: role === 'phone' ? jar.phone : undefined };
    streams.set(res, who);
    res.on('close', () => streams.delete(res));
    return push(res, who);
  }

  function picture(res, id) {
    const headers = { 'Cache-Control': 'private, max-age=86400' };
    if (Object.hasOwn(state.pics, id)) return sendFile(res, path.join(CHARACTERS, state.pics[id]), headers);
    if (!state.r3?.entries.some((e) => e.picture === id)) return notFound(res);
    const file = Object.values(EXTENSIONS).map((ext) => path.join(pictures, id + ext)).find(existsSync);
    return file ? sendFile(res, file, headers) : notFound(res);
  }

  function song(res, id) {
    const files = state.songs?.files ?? {};
    if (!Object.hasOwn(files, id)) return notFound(res);
    return sendFile(res, path.join(songsDir, files[id]), { 'Cache-Control': 'private, max-age=86400' });
  }

  async function handle(req, res) {
    // Parsed against a fixed origin; the URL class also resolves any ".." segments.
    const url = new URL(`http://quiz${req.url}`);
    const { pathname, searchParams } = url;
    if (req.method === 'POST' && pathname === '/act') return act(req, res, searchParams.get('role'));
    if (req.method !== 'GET') return notFound(res);
    if (pathname === '/events') return events(req, res, searchParams.get('role'));
    if (pathname === '/qr.svg') return send(res, 200, qr, TYPES['.svg']);
    if (pathname.startsWith('/pic/')) return picture(res, pathname.slice('/pic/'.length));
    if (pathname.startsWith('/song/')) return song(res, pathname.slice('/song/'.length));
    if (pathname.startsWith('/public/')) {
      let name;
      try {
        name = decodeURIComponent(pathname.slice('/public/'.length));
      } catch {
        return notFound(res);
      }
      const file = path.resolve(PUBLIC, name);
      return file.startsWith(PUBLIC + path.sep) ? sendFile(res, file) : notFound(res);
    }
    if (!Object.hasOwn(PAGES, pathname)) return notFound(res);
    if (pathname === '/host') {
      const key = searchParams.get('key');
      if (key !== null && same(key, hostKey)) res.setHeader('Set-Cookie', setCookie('host', hostKey));
      else if (!same(cookies(req).host ?? '', hostKey)) {
        return send(res, 403, 'Open the host link that the program printed at startup.');
      }
    }
    return sendFile(res, path.join(PUBLIC, PAGES[pathname]));
  }

  const server = http.createServer((req, res) => {
    handle(req, res).catch((error) => {
      console.error('Request failed:', error);
      if (res.headersSent) res.destroy();
      else refuse(res, 500, 'Server error');
    });
  });

  const ping = setInterval(() => {
    // A named event, not a comment: pages reconnect when they hear nothing.
    for (const res of streams.keys()) res.write('event: ping\ndata: {}\n\n');
  }, pingMs).unref();

  // Waiting work starts only once the port is ours, so a second copy never spends on pictures.
  server.on('listening', resume);

  const close = server.close.bind(server);
  server.close = (callback) => {
    closed = true;
    clearTimeout(timer);
    rewriteTimers.forEach(clearTimeout);
    clearInterval(ping);
    for (const abort of jobs.values()) abort.abort(new Error('server closed'));
    for (const res of streams.keys()) res.end();
    close(callback);
    server.closeAllConnections();
    return server;
  };

  return server;
}
