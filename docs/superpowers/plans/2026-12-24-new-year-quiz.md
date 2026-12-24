# New Year Quiz Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a quiz website that runs on the host's laptop for one four-player New Year's party.

**Architecture:** All game rules live in one pure function, `dispatch(state, action, ctx)`. A small HTTP server calls it, saves the state to a file, and pushes a separate view to each page over server-sent events. Views are built per role, so answers never leave the laptop. Pages turn a view into HTML with pure functions that Node can test.

**Tech Stack:** Node.js 22 (ES modules, `node:http`, `node:test`, built-in `fetch`), one package: `qrcode`. Plain HTML, CSS and JavaScript.

**Spec:** `docs/superpowers/specs/2026-12-24-new-year-quiz-design.md`
**Approved mockup:** `.superpowers/brainstorm/29003-1798119703/content/all-screens-v2.html`; Round 2 is option A in `look-and-feel.html` in the same folder.

## Global Constraints

- Node 22 or later. No dependency other than `qrcode`. No build step.
- Player-facing text is in Russian; the host page is in English.
- Player text must not assume gender: «Отвечает Аня», «Автор: Аня», «Побеждает Аня!». Points use `Intl.PluralRules('ru')`: 1 очко, 2 очка, 5 очков.
- Answers, unshown hints and other players' secret characters never reach the shared screen or phones. Picture addresses reveal nothing.
- Only Round 3 may use the internet. Fonts (Pacifico, Golos Text, with Cyrillic) are served from the laptop.
- `GEMINI_API_KEY` is read from `.env` (`node --env-file-if-exists=.env`). `.env` and `data/` are never committed.
- Points: 1 per correct answer or guess; the describer gets the average of ratings 1–5, rounded with `Math.round`; 3 points for a skipped picture or when no ratings arrive; 0 for an empty description.
- Writing time is 30 seconds, kept by the laptop.
- Hints exist only in Rounds 1 and 2.

## Review Focus

1. **A tap meant for the previous question** (slow Wi-Fi, a double click on Next): ignored, never applied to the new question. Tested in Task 1.
2. **A phone that slept or lost Wi-Fi:** it shows the current question within 2 seconds of waking, as the same player. Tested in Tasks 4 and 8.
3. **Time runs out while someone is typing:** the text typed so far is used. Tested in Task 2.
4. **Two players with the same name, or a blank or very long one:** a clear Russian message, not a broken scoreboard. Tested in Task 1.
5. **`<`, `&` or quotes in a name or description:** shown as ordinary text. Tested in Task 7.

## Files

| File | Responsibility |
|---|---|
| `src/game.js` | All rules: `createGame`, `dispatch`, `GameError` |
| `src/view.js` | What each role may see: `viewFor` |
| `src/server.js` | HTTP, live updates, cookies, saving, the 30-second timer |
| `src/gemini.js` | One description in, one picture out |
| `src/main.js` | Startup: reads settings, prints links |
| `content/tasks.json` | All tasks and answers |
| `public/render.js` | View to HTML for screen, phone and host |
| `public/client.js` | Connection, taps, countdown; shared by the three pages |
| `public/screen.html`, `phone.html`, `host.html`, `style.css`, `fonts/` | Pages and look |
| `test/*.test.js` | Tests, run with `npm test` |

## Shared shapes

```js
// state
{ phase, step, round, item,          // round 0–4; step rises by 1 on every phase or item change
  players: [{ id, name, score, token }],
  q: { openedAt, buzzedBy, out: [], hintShown, solvedBy, eligible },  // eligible: player ids
  r3: { deck: [8 character indexes], cycle, deadline, order: [playerId], current,
        entries: [{ playerId, character, text, submitted, status, picture, ratings: {}, points }] },
  pics: { [randomId]: fileName },    // Round 2 pictures
  tieWinner }
// phase:  lobby question answer write draw guess rate rated break tie tieAnswer final
// entry.status:  pending ready failed skipped empty
// ctx:  { now: ms, random: () => 0..1, tasks }
```

| Actor | Actions |
|---|---|
| Player (`playerId` added by the server) | `join {name, token}`, `claim {playerId, token}`, `buzz {step}`, `describe {step, text, final}`, `rate {step, value}` |
| Host | `start`, `correct {step, playerId}`, `wrong {step, playerId}`, `hint {step}`, `reveal {step}`, `next {step}`, `closeRating {step}`, `retryPicture {playerId}`, `skipPicture {playerId}`, `adjust {playerId, delta}`, `freeSeat {playerId}`, `newGame` |
| System | `timeUp {step}`, `pictureReady {step, playerId, picture}`, `pictureFailed {step, playerId}` |

An action with an old `step`, or one the phase does not allow, throws `GameError` and changes nothing.

---

### Task 1: Speed-question rules

**Files:** Create `package.json`, `.gitignore`, `src/game.js`, `test/helpers.js`, `test/speed.test.js`

**Interfaces:**
- Produces: `createGame(ctx) -> state`; `dispatch(state, action, ctx) -> state` (returns a new object, never changes its input); `class GameError extends Error` with a Russian `message` for player actions.
- Produces in `test/helpers.js`: `ctx` (fixed clock, seeded random, small sample tasks with 2 items per speed round and 10 characters) and `play(state, ...actions) -> state`, which fills in the current `step` when an action omits it.

- [ ] **Step 1: Set up.** `git init`; `package.json` with `"type": "module"`, `"start": "node --env-file-if-exists=.env src/main.js"`, `"test": "node --test"`; `.gitignore` with `node_modules/`, `.env`, `data/`, `.superpowers/`, `.DS_Store`.
- [ ] **Step 2: Write failing tests** in `test/speed.test.js`:

| Test | Asserts |
|---|---|
| first buzz wins | after Аня then Миша buzz: `q.buzzedBy` is Аня; Миша's buzz throws |
| correct | Аня `score === 1`, `phase === 'answer'`, `q.solvedBy` is Аня |
| wrong | `q.out` contains Аня, `buzzedBy === null`; Аня's next buzz throws; Миша's works |
| reveal | `phase === 'answer'`, no score changes |
| judging a different player | `correct` with a `playerId` that is not `buzzedBy` throws |
| old step | `buzz` and `next` carrying the previous `step` throw, and state is unchanged |
| hints | allowed in rounds 0 and 1; throws in rounds 3 and 4 |
| names | trimmed; empty, over 12 characters, and `аня` after `Аня` all throw; a fifth player throws |
| start | throws with 1 player; works with 2, 3 and 4 |
| adjust | `delta` of 1 or −1 only; score never goes below 0 |
| seats | after `freeSeat`, `claim` gives the new token the same player and score; `claim` on a taken seat throws |

- [ ] **Step 3:** Run `npm test`. Expected: FAIL, `src/game.js` not found.
- [ ] **Step 4: Implement** the lobby, question and answer phases, `adjust`, `freeSeat`, `claim`, and `newGame` (back to the lobby, keeping players and tokens, scores at 0). `next` moves through the items of a round, then to the next round.
- [ ] **Step 5:** Run `npm test`. Expected: PASS.
- [ ] **Step 6: Commit** `feat: speed-question rules`.

### Task 2: Round 3, break, tie and final

**Files:** Modify `src/game.js`; create `test/round3.test.js`, `test/ending.test.js`

**Interfaces:**
- Consumes: Task 1.
- Produces: the remaining phases and actions; `winners(state) -> playerId[]` exported from `src/game.js`.

- [ ] **Step 1: Write failing tests** in `test/round3.test.js`:

| Test | Asserts |
|---|---|
| deck | over 200 random games: 8 characters, all different; each player gets a different one in each cycle |
| draft survives time-out | `describe {final: false, text: 'рыжий'}`, then `timeUp`: entry text is `рыжий`, `phase === 'draw'` |
| everyone finished | four `final: true` descriptions move to `draw` without waiting |
| empty | blank text at `timeUp`: `status === 'empty'`, `points === 0`, never in `order` |
| late text | `describe` after `timeUp` throws |
| length | text over 500 characters is cut to 500 |
| draw waits | `next` throws while any entry is `pending` or `failed` |
| skip | `skipPicture` on a failed entry: describer `+3`, never in `order` |
| retry | `retryPicture` on a failed entry sets `pending`; on any other status it throws |
| describer cannot buzz | the describer's `buzz` in `guess` throws |
| correct guess | guesser `+1`, `phase === 'rate'`; `reveal` also leads to `rate`, with no points |
| ratings | 4, 4, 3 gives `points === 4`; 4, 3, 3 gives 3; the describer, a second rating, and values 0, 6 and 2.5 throw |
| close | `closeRating` with ratings 5 and 2 gives 4; with none gives 3 |
| flow | after the last rated picture of cycle 0, `next` goes to `write` with `cycle === 1`; after cycle 1, to `break` |
| nothing to show | all four entries empty or skipped: `next` from `draw` goes straight to the next cycle or the break |

- [ ] **Step 2: Write failing tests** in `test/ending.test.js`: a single leader after Round 5 goes to `final`; a tie for first goes to `tie` with `eligible` equal to the tied players; a non-tied player's buzz throws; a correct answer sets `tieWinner` and changes no score; `reveal` then `next` gives `winners(state)` with all tied players.
- [ ] **Step 3:** Run `npm test`. Expected: the new tests FAIL.
- [ ] **Step 4: Implement.** `guess` and `tie` reuse the buzz, correct and wrong code from Task 1. `order` is a random shuffle of entries with status `ready`.
- [ ] **Step 5:** Run `npm test`. Expected: PASS.
- [ ] **Step 6: Commit** `feat: round 3, tie-breaker and final`.

### Task 3: What each page may see

**Files:** Create `src/view.js`, `test/view.test.js`

**Interfaces:**
- Consumes: `state`, `winners`.
- Produces: `viewFor(state, who, ctx) -> view`, where `who` is `{role: 'screen'}`, `{role: 'host'}` or `{role: 'phone', playerId | null}`.

```js
// every view
{ role, phase, step, round, item, itemCount, cycle, msLeft,
  players: [{ id, name, score }], buzzedBy, out, winners }
// added when relevant
task:    { emojis } | { picture } | { text } | { statements }
hint, answer            // screen: only once shown. host: always
finished: [playerId]    // who has written or rated
reveal:  { name, text, authorId, points }   // screen and phones: rate and rated phases only
me:      { id, name, score, canBuzz, isOut, isAuthor, character, rated, place }  // phone
freeSeats: [{ id, name }]                      // phone without a player
entries, elapsedMs                             // host
```

- [ ] **Step 1: Write failing tests.** Walk one full game with `play`. At every step, `JSON.stringify` of the screen view and each phone view must not contain: the current answer before the `answer` phase; the hint before `hintShown`; another player's character before `rate`; any Round 2 file name; any `token`. Also: a phone's own character is present in `write`; the host view has the answer in `question`; `msLeft` is 18000 when 12 seconds have passed.
- [ ] **Step 2:** Run `npm test`. Expected: FAIL, `src/view.js` not found.
- [ ] **Step 3: Implement** by building each view from an explicit list of fields, never by copying state and deleting.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: per-role views`.

### Task 4: Server

**Files:** Create `src/server.js`, `src/main.js`, `test/server.test.js`

**Interfaces:**
- Consumes: `createGame`, `dispatch`, `viewFor`.
- Produces: `createServer({ tasks, dataDir, hostKey, publicUrl, drawPicture, writeMs = 30000 }) -> Promise<http.Server>`. `drawPicture(text) -> Promise<{ data: Buffer, mimeType: string }>` is passed in, so tests need no internet.

| Address | Behaviour |
|---|---|
| `GET /` , `/screen`, `/host?key=…` | Pages. A correct key sets an HttpOnly cookie; `/host` without it returns 403 |
| `GET /events?role=…` | Server-sent events: the current view at once, then after every change; a comment every 15 seconds |
| `POST /act` | JSON action. The cookie decides who is acting; `playerId` from a phone is ignored except in `claim`. `GameError` returns 409 `{message}` |
| `GET /pic/:id` | A Round 2 or generated picture by random id; unknown ids return 404 |
| `GET /qr.svg` | QR code for `publicUrl` |
| `GET /public/*` | Static files; paths outside `public/` return 404 |

- [ ] **Step 1: Write failing tests** against a real server on port 0 with a fake `drawPicture`:

| Test | Asserts |
|---|---|
| live update | a join by one phone reaches an open screen connection |
| same player after reconnecting | a new `/events` connection with the same cookie receives `me.id` unchanged and the current `step` |
| roles | a phone cookie sending `correct` gets 403; `/events?role=host` without the host cookie gets 403 |
| restart | stop, then create again with the same `dataDir`: scores, phase and players are the same |
| restart while drawing | pending pictures are requested again |
| restart while writing | the timer still ends the phase |
| damaged save | invalid JSON in the save file: it is renamed `game.broken.json` and a new game starts |
| picture failure | `drawPicture` rejects: the entry becomes `failed` and the server keeps running |
| late picture | a picture arriving after `skipPicture` changes nothing |
| bad requests | a body over 10 KB returns 413; invalid JSON returns 400; `/public/../.env` returns 404 |

- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3: Implement.** Save by writing `data/game.json.tmp`, then renaming it. Generated pictures go in `data/pictures/`. Handle actions one at a time, in arrival order.
- [ ] **Step 4: Implement `src/main.js`.** Port from `PORT` or 3000. Laptop address from `HOST_IP`, otherwise the first non-internal IPv4, preferring `en0`. The host key is random, kept in `data/host-key`. Print the shared-screen link, the host link and the phone link. Warn if `GEMINI_API_KEY` is missing, but still start.
- [ ] **Step 5:** Run `npm test`. Expected: PASS.
- [ ] **Step 6: Commit** `feat: game server`.

### Task 5: Gemini pictures

**Files:** Create `src/gemini.js`, `test/gemini.test.js`, `scripts/try-picture.js`

**Interfaces:**
- Produces: `makeDrawPicture({ apiKey, model = 'gemini-nano-banana-3', fetch = globalThis.fetch }) -> drawPicture`

Request, from the documentation read on 2026-12-24 (`https://aistudio.google.com/docs/image-generation`):

```
POST https://generativelanguage.googleapis.com/v1beta/interactions
x-goog-api-key: <key>    Content-Type: application/json    Api-Revision: 2026-05-20
{ "model": …, "input": [{ "type": "text", "text": … }],
  "response_format": { "type": "image", "mime_type": "image/jpeg", "aspect_ratio": "3:4", "image_size": "1K" } }
```

The picture is in `steps[]` with `type === "model_output"`, then `content[]` with `type === "image"`: `data` (base64) and `mime_type`. The documentation read did not show what a refusal looks like, so any reply without an image counts as a failure.

Prompt, with the player's text at the end: `Нарисуй одного персонажа по описанию игрока. Стиль: объёмный мультфильм, персонаж целиком, простой фон, без надписей. Описание: `

- [ ] **Step 1: Write failing tests** with a fake `fetch`: the picture is decoded; the body matches the request above; one failure followed by success resolves after 2 calls; two failures reject after exactly 2 calls; a reply without an image counts as a failure; each call has a 60-second limit; error messages never contain the key.
- [ ] **Step 2:** Run `npm test`. Expected: FAIL. Then implement and run again. Expected: PASS.
- [ ] **Step 3: Add `scripts/try-picture.js`**, which draws one fixed description and saves `data/try.jpg`. Run it only once the host has put a key in `.env`. Expected: a picture of a character. If the key is missing, say so in the report and carry on.
- [ ] **Step 4: Commit** `feat: Gemini pictures`.

### Task 6: The tasks

**Files:** Create `content/tasks.json`, `test/tasks.test.js`

**Interfaces:**
- Produces:

```js
{ emoji:        [{ emojis, answer, hint }],            // 8, in the host's order
  humans:       [{ file, answer, hint }],              // 12, files in cartoon-characters/
  characters:   [{ name, from }],                      // 30
  descriptions: [{ text, answer }],                    // 12
  truth:        [{ statements: [3], invented: 0|1|2, sources: [url], note }],  // 6
  tie:          { emojis, answer } }                   // Зверополис
```

- [ ] **Step 1: Write failing tests:** the counts above; every `emojis` has 4–5 emojis (count with `Intl.Segmenter`); every `file` exists; no character name also appears in `humans`; no description contains a word of 4 or more letters from its answer; every `truth` item has 2 or more sources; the position of the invented statement varies.
- [ ] **Step 2: Write the tasks** in Russian, using Russian release titles for the films listed in the host's plan. Descriptions are at most 160 characters, and statements at most 90, so they fit the approved cards.
- [ ] **Step 3: Check the facts.** Find a reliable source for each true statement. Search for each invented one to make sure it is not accidentally true. Record the links in `sources`.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: quiz tasks`. **The host then reads `content/tasks.json` and approves it.**

### Task 7: Shared screen

**Files:** Create `public/render.js`, `public/client.js`, `public/screen.html`, `public/style.css`, `public/fonts/`, `test/render.test.js`

**Interfaces:**
- Consumes: the view from Task 3 and the addresses from Task 4.
- Produces: `screenHtml(view) -> string`, `esc(text) -> string`, `points(n) -> string` in `render.js`; `connect(role, onView)` and `act(action) -> Promise<{ok, message}>` in `client.js`.

- [ ] **Step 1: Write failing tests:** `points` for 1, 2, 5, 11 and 21; every phase returns non-empty HTML for its sample view; a player named `<b>&"` and a description containing `<img>` appear escaped in every phase; `final` with one winner contains «Побеждает», with two «Побеждают».
- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3: Implement** the approved mockup for every phase. New screens in the same style: drawing («ИИ рисует…»), rated (the points earned) and the tie-breaker («Решающий вопрос»). Leave clear space between the round line and the tilted stamp in Round 3; they nearly touch in the mockup. Download both fonts as WOFF2 into `public/fonts/` with their licences.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5: Look at every phase** in a browser at 1920×1080 and 1366×768, using the longest real task of each kind and 12-character names. Expected: nothing cut off or overlapping, and no requests to other sites in the network log.
- [ ] **Step 6: Commit** `feat: shared screen`.

### Task 8: Phone and host pages

**Files:** Modify `public/render.js`, `public/client.js`, `public/style.css`, `test/render.test.js`; create `public/phone.html`, `public/host.html`

**Interfaces:**
- Consumes: `connect`, `act`, `esc`, `points`.
- Produces: `phoneHtml(view) -> string`, `hostHtml(view) -> string`.

- [ ] **Step 1: Write failing tests:**
  - Phone: the buzzer is disabled when `canBuzz` is false; «Пропускаешь этот вопрос» when `isOut`; «Это твоя картинка» when `isAuthor`; five rating buttons, and none after rating; `phoneHtml` in `write` is identical when only `msLeft`, `finished` or scores change, so the text box is never replaced while someone types.
  - Host: Correct and Wrong appear only when someone has buzzed; Show hint only in Rounds 1 and 2; Try again and Skip only for failed pictures; every description is visible in Round 3.
- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3: Implement the phone.** Replace the page only when its HTML changes. Buzz on `pointerdown`. Send drafts 300 ms after the last keystroke. Reconnect when the page becomes visible again, and show «Нет связи с игрой» after 3 seconds offline. Refused actions show the server's message. Text boxes use at least 16 px type, so iPhones do not zoom in.
- [ ] **Step 4: Implement the host page.** The Next button says what comes next, such as "Start Round 3: writing". New game asks for confirmation. It works on a 375 px wide phone.
- [ ] **Step 5:** Run `npm test`. Expected: PASS.
- [ ] **Step 6: Check in a browser** at 375×667 and 390×844. Close the phone connection, move to the next question, and restore it. Expected: the new question appears within 2 seconds, as the same player.
- [ ] **Step 7: Commit** `feat: phone and host pages`.

### Task 9: Full game and party instructions

**Files:** Create `test/full-game.test.js`, `README.md`

- [ ] **Step 1: Write a full-game test** through the real server with four phones, a host, the real `tasks.json` and a fake `drawPicture`: every round, one wrong answer, one failed picture that is skipped, a tie and the tie-breaker. Asserts the exact final scores and one winner.
- [ ] **Step 2:** Run `npm test`. Expected: PASS.
- [ ] **Step 3: Play once in browsers** with the shared screen, the host page and four separate phone sessions. Restart the program in Round 3 and carry on.
- [ ] **Step 4: Write `README.md`** in English: install, add the key, start (`caffeinate -i npm start`, so the laptop stays awake), which link goes where, the firewall prompt, and a checklist for the test run with the TV, two or more real phones, home Wi-Fi and one real picture.
- [ ] **Step 5: Commit** `docs: party instructions`.

**Left for the host:** approve the tasks, add a Gemini key with billing enabled, and do the test run with real phones and the TV.
