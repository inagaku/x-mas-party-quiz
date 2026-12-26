// Live connection, actions and the countdown, shared by the screen, phone and host pages.
import { seconds } from './render.js';

const LOST_AFTER_MS = 3000;
const SILENT_AFTER_MS = 25000; // the server pings every 10 seconds
const REQUEST_LIMIT_MS = 5000;
const NO_LINK = 'Нет связи с игрой';

let role;
let onView;
let source;
let retry;
let lost;
let heard;
let deadline = null;
let first = true; // the next view is the first of its connection
let banner;

const found = () => {
  heard = Date.now();
  clearTimeout(lost);
  lost = undefined;
  banner.hidden = true;
};
const missing = () => {
  lost ??= setTimeout(() => { banner.hidden = false; }, LOST_AFTER_MS);
};

// Also used by phones after join or claim: the stream reads their cookie only when it opens.
export function reconnect() {
  clearTimeout(retry);
  source?.close();
  missing();
  heard = Date.now();
  source = new EventSource(`/events?role=${role}`);
  source.onopen = () => { first = true; found(); };
  source.addEventListener('ping', found);
  source.onmessage = (event) => {
    found();
    const view = JSON.parse(event.data);
    deadline = view.msLeft === null ? null : performance.now() + view.msLeft;
    onView(view, first);
    first = false;
    tick();
  };
  source.onerror = () => {
    missing();
    // EventSource retries dropped connections itself, but gives up on an HTTP error.
    if (source.readyState === EventSource.CLOSED) retry = setTimeout(reconnect, 1000);
  };
}

// Counts down between updates, touching only the marked elements.
function tick() {
  if (deadline === null) return;
  const left = Math.max(0, Math.ceil((deadline - performance.now()) / 1000));
  for (const el of document.querySelectorAll('[data-countdown]')) el.textContent = left;
  for (const el of document.querySelectorAll('[data-seconds]')) el.textContent = seconds(left);
}

export function connect(who, callback) {
  role = who;
  onView = callback;
  banner = document.body.appendChild(document.createElement('div'));
  banner.className = 'offline';
  banner.setAttribute('role', 'alert');
  banner.textContent = who === 'phone' ? `${NO_LINK}. Проверь Wi-Fi — подключимся сами` : NO_LINK;
  banner.hidden = true;
  document.addEventListener('visibilitychange', () => { if (!document.hidden) reconnect(); });
  window.addEventListener('pageshow', reconnect);
  window.addEventListener('offline', reconnect);
  window.addEventListener('online', reconnect);
  // A connection can die without an error, for instance while a phone sleeps.
  setInterval(() => { if (Date.now() - heard >= SILENT_AFTER_MS) reconnect(); }, 1000);
  setInterval(tick, 200);
  reconnect();
}

// Replaces the content only when it changed, so animations do not restart on every update.
export function paint(element, html) {
  if (element.painted === html) return;
  element.innerHTML = html;
  element.painted = html;
}

export async function act(action) {
  try {
    const response = await fetch(`/act?role=${role}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(action),
      signal: AbortSignal.timeout(REQUEST_LIMIT_MS), // a hung request would hold up later drafts
    });
    const { message } = await response.json();
    return { ok: response.ok, message };
  } catch {
    return { ok: false, message: NO_LINK };
  }
}

let drafts = Promise.resolve();

// One at a time, so an older draft never overwrites a newer one. The action is made when the
// request leaves, so it carries the newest text.
export function sendLatest(makeAction) {
  drafts = drafts.then(() => act(makeAction()));
  return drafts;
}

// The box keeps its text even after the page has moved on.
export function sendText(box, final) {
  const step = Number(box.dataset.step);
  return sendLatest(() => ({ type: 'describe', step, text: box.value, final }));
}
