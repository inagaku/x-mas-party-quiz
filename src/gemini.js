// One description in, one picture out, from the Gemini Interactions API.
const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const PROMPT = 'Нарисуй одного персонажа по описанию игрока. Стиль: объёмный мультфильм, персонаж целиком, простой фон, без надписей. Описание: ';
const CALL_MS = 60000;
const MESSAGE_LIMIT = 200;
const REPLY_LIMIT = 500;
// The prompt itself was refused: asking again would only be refused again.
const BLOCKED = new Set([
  'safety', 'prohibited_content', 'blocklist', 'spii', 'recitation', 'language', 'content_blocked',
  'image_safety', 'image_prohibited_content', 'image_recitation', 'image_other',
]);

const failure = (message, code, reply) => Object.assign(new Error(message), { code }, reply && { reply });

export function makeDrawPicture({ apiKey, model = 'gemini-nano-banana-3', fetch = globalThis.fetch }) {
  // Everything that gets logged passes through here: it must not carry the key.
  const clean = (text, limit = MESSAGE_LIMIT) => String(text).replaceAll(apiKey, '[key]').slice(0, limit);

  async function ask(text, signal) {
    const limit = AbortSignal.timeout(CALL_MS);
    // fetch() and text() throw for the network; the time limit throws a TimeoutError.
    const lost = (error) => {
      if (signal?.aborted) throw error;
      throw failure(clean(error?.message ?? error), error?.name === 'TimeoutError' ? 'time_limit' : 'network_error');
    };
    const response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'x-goog-api-key': apiKey, 'Content-Type': 'application/json', 'Api-Revision': '2026-05-20' },
      body: JSON.stringify({
        model,
        input: [{ type: 'text', text: PROMPT + text }],
        response_format: { type: 'image', mime_type: 'image/jpeg', aspect_ratio: '3:4', image_size: '1K' },
      }),
      signal: signal ? AbortSignal.any([signal, limit]) : limit,
    }).catch(lost);
    const raw = await response.text().catch(lost);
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
      // The docs do not say where a blocked picture puts its code, so look everywhere it could be.
      const status = reply?.status === 'completed' ? undefined : reply?.status;
      const named = [reply?.error?.code, reply?.errors?.[0]?.code].find((c) => typeof c === 'string' && c);
      const code = named || (typeof status === 'string' && status);
      const message = reply?.error?.message || reply?.errors?.[0]?.message || 'no picture in the reply';
      throw failure(
        `Gemini HTTP ${response.status}: ${clean(message)}`,
        code ? clean(code.toLowerCase()) : response.ok ? 'no_picture' : `http_${response.status}`,
        !named && clean(reply ? JSON.stringify(reply, (key, value) => (key === 'data' ? undefined : value)) : raw, REPLY_LIMIT),
      );
    }
    return { data: Buffer.from(image.data, 'base64'), mimeType: image.mime_type };
  }

  return async function drawPicture(text, { signal } = {}) {
    if (!apiKey) throw failure('GEMINI_API_KEY is missing', 'missing_key');
    try {
      try {
        return await ask(text, signal);
      } catch (error) {
        if (signal?.aborted || BLOCKED.has(error.code)) throw error;
        return await ask(text, signal);
      }
    } catch (error) {
      // A fresh error, so no cause or header dump travels with it.
      const message = String(error?.message ?? error);
      throw failure(
        message.startsWith('Gemini HTTP ') ? message : clean(message),
        typeof error?.code === 'string' ? error.code : undefined,
        error?.reply,
      );
    }
  };
}
