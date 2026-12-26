# Picture Failure Reasons and Rewrite Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show why a picture failed, and let the host send that player back to write again.

**Architecture:** `gemini.js` attaches a `code` to its errors. `game.js` stores it on the failed entry and adds a per-entry `rewriting` status inside the `draw` phase. `server.js` runs one timer per open rewrite; `view.js` and `render.js` show it.

**Tech Stack:** Node ≥22.9, `node:test`, no new dependencies.

**Spec:** [docs/superpowers/specs/2026-12-26-picture-failures-design.md](../specs/2026-12-26-picture-failures-design.md)

## Global Constraints

- Rules stay pure in `game.js`; timers stay in `server.js`; views list their fields in `view.js`.
- Rewrite time = writing time (`ctx.writeMs ?? WRITE_MS`, 20 s).
- Blocked codes are not retried automatically; everything else is retried once.
- Reasons appear only in the log and on the host page. Host text in English, phone text in Russian.
- The API key never reaches a log. Saves made before this change still load.
- The tree already holds uncommitted work in these same files. Commit it (or get the user's word to mix it) before the first commit step.

## Review Focus

1. Server restart while a rewrite is open: full time again, draft kept (Task 3).
2. Two rewrites with a new character at once: two different characters (Task 2).
3. Phone reload during a rewrite: the draft and the remaining time are back (Task 2).
4. Save from before this change with a failed picture and no reason: host page shows "picture failed" (Task 4).
5. New game while a rewrite is open: the old timer does nothing and logs nothing (Task 3).

---

### Task 1: Reason codes from Gemini

**Files:** Modify `src/gemini.js`; Test `test/gemini.test.js`

**Interfaces:**
- Produces: `drawPicture` rejects with `Error` carrying `code: string` (lower case) and, only when Gemini sent no code, `reply: string` (≤500 chars, no image data, no key). Messages stay as now.

Code values: from the reply `error.code`, else `errors[0].code`, else `status` when present and not `completed`; only strings. With none: `http_<status>` for a non-OK response, `no_picture` for OK. Own failures: `missing_key`, `time_limit` (`TimeoutError`), `network_error` (anything else thrown by `fetch`). A caller's abort passes through unchanged.

- [ ] **Step 1: Write the failing tests**

```js
const BLOCKED = ['safety', 'prohibited_content', 'blocklist', 'spii', 'recitation', 'language', 'content_blocked',
  'image_safety', 'image_prohibited_content', 'image_recitation', 'image_other'];

test('a blocked prompt is not retried, wherever the code is', async () => {
  for (const code of BLOCKED) {
    for (const [status, body] of [
      [400, { error: { code, message: 'no' } }],
      [200, { status: 'failed', errors: [{ code: code.toUpperCase(), message: 'no' }] }],
    ]) {
      const { calls, fetch } = fake(() => Response.json(body, { status }));
      await assert.rejects(draw(fetch), { code });
      assert.equal(calls.length, 1, code);
    }
  }
});

test('other codes are retried once', async () => {
  for (const [reply, code] of [
    [() => Response.json({ error: { code: 'quota_exceeded', message: 'q' } }, { status: 429 }), 'quota_exceeded'],
    [() => Response.json({ errors: [{ code: 'no_image' }] }), 'no_image'],
    [() => Response.json({ status: 'incomplete' }), 'incomplete'],
    [() => new Response('<html>', { status: 502 }), 'http_502'],
    [() => { throw new TypeError('fetch failed'); }, 'network_error'],
  ]) {
    const { calls, fetch } = fake(reply);
    await assert.rejects(draw(fetch), { code });
    assert.equal(calls.length, 2, code);
  }
});

test('a reply without a code is kept for the log, without picture data or key', async () => {
  const body = { status: 'completed', note: KEY, steps: [{ type: 'other', data: 'A'.repeat(900) }] };
  await assert.rejects(draw(fake(() => Response.json(body)).fetch), (error) => {
    assert.equal(error.code, 'no_picture');
    assert.ok(error.reply.includes('"type":"other"') && error.reply.length <= 500);
    assert.ok(!error.reply.includes(KEY) && !error.reply.includes('AAAA'));
    return true;
  });
});
```

Also add `{ code: 'missing_key' }` to the no-key test and `{ code: 'time_limit' }` to the 60-second test (make its abort reason `new DOMException('too slow', 'TimeoutError')`).

- [ ] **Step 2:** `node --test test/gemini.test.js` — the new assertions FAIL.
- [ ] **Step 3:** Implement in `src/gemini.js`. A module-level `const BLOCKED = new Set([...])`; the second attempt is skipped when `BLOCKED.has(error.code)`. The fresh error at the end copies `code` and `reply`. Cut data with a `JSON.stringify` replacer on the key `data`; for a non-JSON reply use the raw text.
- [ ] **Step 4:** `node --test test/gemini.test.js` — PASS.
- [ ] **Step 5:** Commit `src/gemini.js test/gemini.test.js`: "feat: Gemini failure codes, no retry for blocked prompts".

### Task 2: Rewrite rules and views

**Files:** Modify `src/game.js`, `src/view.js`; Test `test/round3.test.js`, `test/view.test.js`

**Interfaces:**
- Produces, actions:
  - `{ type: 'pictureFailed', step, playerId, reason? }` sets `entry.reason` (`string | null`).
  - `{ type: 'rewriteSame' | 'rewriteNew', playerId }` (host, not stepped, add to `HOST_ACTIONS`): failed → `status: 'rewriting'`, `entry.rewrite = { character, text: '', deadline }`.
  - `describe` also accepted in `draw` for a `rewriting` entry, writing into `entry.rewrite.text`.
  - `{ type: 'rewriteTimeUp', step, playerId }` (stepped, internal).
- Produces, `game.js` exports: `freeCharacters(state, ctx): number[]`, `UNFINISHED = ['pending', 'failed', 'rewriting']`.
- Produces, views: host `entries[].reason`, host `freeCharacters: number` (count); the rewriting phone gets `me.character`, `me.text`, `me.submitted: false` and `msLeft`; everyone else keeps `msLeft: null`.

Rules: finishing a rewrite (final `describe`, or time up) with non-blank text moves `character` and trimmed `text` onto the entry, sets `pending`, clears `reason`; a replaced character index is replaced in `r3.deck` and appended to `r3.retired` (may be absent in old saves). Blank text: back to `failed`, nothing else changes. Always delete `entry.rewrite`. Free = not in `deck`, not in `retired`, not in any `entry.rewrite`. `retryPicture` clears `reason`. `next`, `nextLabel` and `drawing` use `UNFINISHED`.

- [ ] **Step 1: Write the failing tests** (`test/round3.test.js`)

```js
const failedOne = () => {
  const s = drawing();
  const [a, b] = ids(s);
  return [play(s, { type: 'pictureFailed', playerId: a, reason: 'image_safety' }), a, b];
};
const same = (playerId) => ({ type: 'rewriteSame', playerId });
const fresh = (playerId) => ({ type: 'rewriteNew', playerId });
const up = (playerId) => ({ type: 'rewriteTimeUp', playerId });

test('rewrite of the same character draws the new text', () => {
  let [s, a] = failedOne();
  s = play(s, same(a));
  assert.equal(entryOf(s, a).status, 'rewriting');
  assert.deepEqual(entryOf(s, a).rewrite, { character: entryOf(s, a).character, text: '', deadline: ctx.now + 20000 });
  refuses(s, next, /not ready/);
  s = play(s, describe(a, ' синий '));
  assert.deepEqual([entryOf(s, a).status, entryOf(s, a).text, entryOf(s, a).reason], ['pending', 'синий', null]);
  assert.equal(entryOf(s, a).rewrite, undefined);
});

test('time up: a draft is drawn, blank keeps the failed entry', () => {
  let [s, a] = failedOne();
  const before = structuredClone(entryOf(s, a));
  s = play(s, fresh(a), describe(a, '  ', false), up(a));
  assert.deepEqual(entryOf(s, a), before);
  s = play(s, same(a), describe(a, 'синий', false), up(a));
  assert.equal(entryOf(s, a).status, 'pending');
});

test('a new character is unused, differs between rewrites and retires the old one', () => {
  let [s, a, b] = failedOne();
  const old = entryOf(s, a).character;
  s = play(s, failed(b), fresh(a), fresh(b));
  const [x, y] = [a, b].map((p) => entryOf(s, p).rewrite.character);
  assert.notEqual(x, y);
  assert.ok(!s.r3.deck.includes(x) && !s.r3.deck.includes(y));
  s = play(s, describe(a, 'синий'));
  assert.equal(entryOf(s, a).character, x);
  assert.equal(s.r3.deck.length, 12);
  assert.ok(s.r3.deck.includes(x) && !s.r3.deck.includes(old));
  assert.ok(!freeCharacters(s, ctx).includes(old));
});

test('rewrite refusals', () => {
  const [s, a, b] = failedOne();
  refuses(s, same(b));
  refuses(s, describe(a, 'x'));
  refuses(play(s, same(a)), same(a));
  refuses({ ...s, r3: { ...s.r3, retired: freeCharacters(s, ctx) } }, fresh(a), /No unused characters/);
});
```

And in `test/view.test.js`, using its existing `phone`/`host` helpers:

```js
// after describe(b, 'черн', false) on a rewriting entry, ctx.now + 5000
assert.equal(phone(s, b, later).msLeft, 15000);
assert.equal(phone(s, b, later).me.text, 'черн');
assert.equal(phone(s, b, later).me.submitted, false);
assert.equal(phone(s, a, later).msLeft, null);
assert.equal(phone(s, a, later).me.character, null);
assert.equal(host(s).entries[1].reason, 'image_safety');
assert.equal(screen(s).drawing, true);
assert.equal(screen(s).msLeft, null);
assert.ok(!JSON.stringify(screen(s)).includes('image_safety'));
```

- [ ] **Step 2:** `node --test test/round3.test.js test/view.test.js` — FAIL (`Неизвестное действие`).
- [ ] **Step 3:** Implement as above.
- [ ] **Step 4:** Same command — PASS.
- [ ] **Step 5:** Commit: "feat: rewrite a failed picture".

### Task 3: Server timers, reasons and log

**Files:** Modify `src/server.js`; Test `test/server.test.js`

**Interfaces:**
- Consumes: error `code`/`reply` (Task 1); actions and `entry.rewrite.deadline` (Task 2).
- Produces: `rewriteSame`, `rewriteNew` in `ALLOWED.host`.

`draw()` sends `reason: typeof error.code === 'string' ? error.code : null` (a `DOMException` has a numeric `code`). Its own errors get `time_limit` and `bad_file`. Log: `Picture failed (<code>): <message>`, without the brackets when there is no code, followed by ` | <reply>` when present. `resume()` clears and re-arms one timeout per `rewriting` entry; `close` clears them; `load()` gives open rewrites the full `writeMs` again.

- [ ] **Step 1: Write the failing tests.** Using `start`, `toWriting`, `describeAll`, `events`, `host`, `statuses`:
  - `'a rewrite times out on its own'`: `writeMs: 80`, drawPicture rejects with `Object.assign(new Error('no'), { code: 'image_safety', reply: '{}' })`; after `failed,failed` the host view has `entries[0].reason === 'image_safety'` and the log line is `'Picture failed (image_safety): no | {}'`; `host(app, 'rewriteSame', { playerId: first })` → `rewriting,failed` → `failed,failed`.
  - `'a restart gives an open rewrite its full time and keeps the draft'`: `writeMs: 5000`, open a rewrite, post a non-final `describe` from that phone, `stop`, start again on the same `dataDir`; status is `rewriting`, the phone view has `me.text` equal to the draft and `msLeft > 4000`.
  - `'new game ends an open rewrite quietly'`: `writeMs: 40`, `rewriteSame`, `newGame`, wait 80 ms; phase is `lobby`, no `console.error` beyond the picture failures.

  Update the existing expected log line to `'Picture failed (time_limit): no picture within 0.08 s'`.
- [ ] **Step 2:** `node --test test/server.test.js` — FAIL (403 for `rewriteSame`).
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Same command — PASS.
- [ ] **Step 5:** Commit: "feat: rewrite timers and failure reasons in the log".

### Task 4: Host and phone pages

**Files:** Modify `public/render.js`, `public/phone.html`, `README.md` (the Round 3 steps and the "A picture failed" row); `public/style.css` only if the four buttons do not wrap; Test `test/render.test.js`

**Interfaces:** Consumes the view fields of Task 2. `host.html` needs no change.

Host: a failed entry shows the reason line and four buttons (`retryPicture`, `skipPicture`, `rewriteSame` "Rewrite: same character", `rewriteNew` "Rewrite: new character", the last disabled when `freeCharacters` is 0). Status of a rewriting entry: `rewriting…`. Reason line is `<text> (<code>)`, or the bare code if unknown, or nothing if absent:

| Code | Text |
|---|---|
| `safety`, `content_blocked` | Blocked: unsafe content |
| `prohibited_content` | Blocked: prohibited content |
| `blocklist` | Blocked: forbidden word |
| `spii` | Blocked: personal data |
| `recitation`, `image_recitation` | Blocked: too close to existing work |
| `language` | Blocked: unsupported language |
| `image_safety` | Blocked: unsafe image |
| `image_prohibited_content` | Blocked: prohibited image |
| `image_other` | Blocked: image problem |
| `no_image`, `no_picture` | Gemini returned no picture |
| `quota_exceeded`, `rate_limit_exceeded`, `too_many_requests` | Rate limit or quota |
| `authentication`, `permission_denied`, `payment_required` | API key or billing problem |
| `missing_key` | GEMINI_API_KEY is missing |
| `time_limit`, `deadline_exceeded` | Took too long |
| `network_error` | No connection to Gemini |
| `bad_file` | Unusable picture file |

Phone: `PHONE.draw` returns `writing(v)` when `v.me.character` is set. In `phone.html` the end-of-time draft timer condition becomes `view.msLeft !== null && view.me && !view.me.submitted`.

- [ ] **Step 1: Write the failing tests** in `test/render.test.js`, extending its host entries fixture:
  - failed entry with `reason: 'image_safety'` contains `Blocked: unsafe image (image_safety)`, and one each of `data-act="rewriteSame"` / `"rewriteNew"`;
  - `reason: 'weird_code'` shows `weird_code`; no `reason` shows `picture failed` and no `()`;
  - `freeCharacters: 0` disables only `rewriteNew`;
  - status `rewriting` shows `rewriting…` and no entry buttons;
  - `phoneHtml` of a `draw` view with `me.character: 'Шрек'` contains `<textarea` and `data-countdown`; with `me.character: null` it contains neither.
- [ ] **Step 2:** `node --test test/render.test.js` — FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test` — all PASS.
- [ ] **Step 5:** Try it in the browser: start with no `GEMINI_API_KEY`, play to drawing, check the reason line, both rewrite buttons and the phone countdown.
- [ ] **Step 6:** Commit: "feat: failure reason and rewrite buttons on the host page".
