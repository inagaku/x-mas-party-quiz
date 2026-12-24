import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeDrawPicture } from '../src/gemini.js';

const KEY = 'secret-key-123';
const PROMPT = 'Нарисуй одного персонажа по описанию игрока. Стиль: объёмный мультфильм, персонаж целиком, простой фон, без надписей. Описание: ';

const image = { type: 'image', data: Buffer.from('jpeg-bytes').toString('base64'), mime_type: 'image/jpeg' };
const good = () => Response.json({ steps: [{ type: 'thought' }, { type: 'model_output', content: [{ type: 'text', text: 'ok' }, image] }] });
const bad = (status, message) => () => Response.json({ error: { message } }, { status });

// Each call takes the next reply; the last one repeats.
function fake(...replies) {
  const calls = [];
  const fetch = async (url, options) => {
    calls.push({ url, ...options });
    return replies[Math.min(calls.length, replies.length) - 1](options);
  };
  return { calls, fetch };
}

const hang = ({ signal }) => new Promise((_resolve, reject) => {
  if (signal.aborted) reject(signal.reason);
  signal.addEventListener('abort', () => reject(signal.reason));
});

const draw = (fetch, options) => makeDrawPicture({ apiKey: KEY, fetch })('зелёный великан', options);

test('sends the documented request and decodes the picture', async () => {
  const { calls, fetch } = fake(good);
  assert.deepEqual(await draw(fetch), { data: Buffer.from('jpeg-bytes'), mimeType: 'image/jpeg' });
  assert.equal(calls.length, 1);
  const [{ url, method, headers, body }] = calls;
  assert.equal(url, 'https://generativelanguage.googleapis.com/v1beta/interactions');
  assert.equal(method, 'POST');
  assert.deepEqual(headers, { 'x-goog-api-key': KEY, 'Content-Type': 'application/json', 'Api-Revision': '2026-05-20' });
  assert.deepEqual(JSON.parse(body), {
    model: 'gemini-nano-banana-3',
    input: [{ type: 'text', text: `${PROMPT}зелёный великан` }],
    response_format: { type: 'image', mime_type: 'image/jpeg', aspect_ratio: '3:4', image_size: '1K' },
  });
});

test('tries a second time after one failure', async () => {
  const { calls, fetch } = fake(bad(500, 'oops'), good);
  assert.equal((await draw(fetch)).mimeType, 'image/jpeg');
  assert.equal(calls.length, 2);
});

test('gives up after exactly two failures, with status and Gemini message', async () => {
  const { calls, fetch } = fake(bad(429, 'Quota exceeded'));
  await assert.rejects(draw(fetch), { message: 'Gemini HTTP 429: Quota exceeded' });
  assert.equal(calls.length, 2);
});

test('a reply without an image is a failure', async () => {
  for (const reply of [{}, { steps: [{ type: 'model_output', content: [{ type: 'text', text: 'no' }] }] }]) {
    const { calls, fetch } = fake(() => Response.json(reply));
    await assert.rejects(draw(fetch), { message: 'Gemini HTTP 200: no picture in the reply' });
    assert.equal(calls.length, 2);
  }
  const { fetch } = fake(() => new Response('<html>', { status: 502 }));
  await assert.rejects(draw(fetch), { message: 'Gemini HTTP 502: no picture in the reply' });
});

test('error messages are short and never contain the key', async () => {
  const long = `bad key ${KEY} ${'x'.repeat(500)} ${KEY}`;
  for (const reply of [bad(400, long), () => { throw new TypeError(`invalid header ${KEY}`); }]) {
    await assert.rejects(draw(fake(reply).fetch), (error) => {
      assert.ok(!error.message.includes(KEY), error.message);
      assert.ok(error.message.length <= 'Gemini HTTP 400: '.length + 200);
      assert.equal(error.cause, undefined);
      return true;
    });
  }
});

test('without a key: rejects at once and makes no request', async () => {
  const { calls, fetch } = fake(good);
  for (const apiKey of [undefined, '']) {
    await assert.rejects(makeDrawPicture({ apiKey, fetch })('кот'), { message: 'GEMINI_API_KEY is missing' });
  }
  assert.equal(calls.length, 0);
});

test('each call has its own 60-second limit', async (t) => {
  const limits = [];
  t.mock.method(AbortSignal, 'timeout', (ms) => {
    const abort = new AbortController();
    limits.push(ms);
    queueMicrotask(() => setImmediate(() => abort.abort(new Error('too slow'))));
    return abort.signal;
  });
  const { calls, fetch } = fake(hang);
  await assert.rejects(draw(fetch, { signal: new AbortController().signal }), { message: 'too slow' });
  assert.deepEqual(limits, [60000, 60000]);
  assert.equal(calls.length, 2);
});

test('no second try once the caller gives up', async () => {
  const abort = new AbortController();
  const { calls, fetch } = fake(hang);
  const result = draw(fetch, { signal: abort.signal });
  abort.abort(new Error('server closed'));
  await assert.rejects(result, { message: 'server closed' });
  assert.equal(calls.length, 1);
});
