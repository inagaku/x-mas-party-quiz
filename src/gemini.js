// One description in, one picture out, from the Gemini Interactions API.
const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const PROMPT = 'Нарисуй одного персонажа по описанию игрока. Стиль: объёмный мультфильм, персонаж целиком, простой фон, без надписей. Описание: ';
const CALL_MS = 60000;
const MESSAGE_LIMIT = 200;

export function makeDrawPicture({ apiKey, model = 'gemini-nano-banana-3', fetch = globalThis.fetch }) {
  // Every message passes through here: the server logs it, and it must not carry the key.
  const clean = (message) => String(message).replaceAll(apiKey, '[key]').slice(0, MESSAGE_LIMIT);

  async function ask(text, signal) {
    const limit = AbortSignal.timeout(CALL_MS);
    const response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'x-goog-api-key': apiKey, 'Content-Type': 'application/json', 'Api-Revision': '2026-05-20' },
      body: JSON.stringify({
        model,
        input: [{ type: 'text', text: PROMPT + text }],
        response_format: { type: 'image', mime_type: 'image/jpeg', aspect_ratio: '3:4', image_size: '1K' },
      }),
      signal: signal ? AbortSignal.any([signal, limit]) : limit,
    });
    const raw = await response.text();
    let reply;
    try {
      reply = JSON.parse(raw);
    } catch {
      reply = null;
    }
    const image = response.ok && reply?.steps
      ?.filter((step) => step?.type === 'model_output')
      .flatMap((step) => step.content ?? [])
      .find((part) => part?.type === 'image' && part.data);
    if (!image) {
      throw new Error(`Gemini HTTP ${response.status}: ${clean(reply?.error?.message || 'no picture in the reply')}`);
    }
    return { data: Buffer.from(image.data, 'base64'), mimeType: image.mime_type };
  }

  return async function drawPicture(text, { signal } = {}) {
    if (!apiKey) throw new Error('GEMINI_API_KEY is missing');
    try {
      try {
        return await ask(text, signal);
      } catch (error) {
        if (signal?.aborted) throw error;
        return await ask(text, signal);
      }
    } catch (error) {
      // A fresh error, so no cause or header dump travels with it.
      const message = String(error?.message ?? error);
      throw new Error(message.startsWith('Gemini HTTP ') ? message : clean(message));
    }
  };
}
