# Failed pictures: show the reason, let the player rewrite

## Why

When a picture fails, the host sees only "picture failed" and can retry or skip. A blocked prompt fails again on retry, and nobody knows why.

## Goals

- The log and the host page say why a picture failed.
- The host can send the player of a failed picture back to write, for the same character or a new one, with the same writing time as the first time (20 s).

Not goals: reasons on phones or the shared screen; rewriting a picture that succeeded.

## Approaches

1. **Rewrite right away (chosen).** Only that player rewrites while the other pictures keep drawing. Needs a timer per entry.
2. Rewrite after drawing. One shared countdown once all other pictures are done. Everyone waits longer, and re-entering the writing phase changes the step, which would disturb pictures in progress.

## Reason codes (Gemini Interactions API)

The API is Interactions, so `promptFeedback.blockReason` (generateContent) does not apply. Source: <https://aistudio.google.com/docs/api-errors>.

| Kind | Codes | Retried once automatically |
|---|---|---|
| Blocked | `safety`, `prohibited_content`, `blocklist`, `spii`, `recitation`, `language`, `content_blocked`, `image_safety`, `image_prohibited_content`, `image_recitation`, `image_other` | no |
| No usable result | `no_image`, `malformed_function_call`, `malformed_tool_call`, `unexpected_tool_call`, `too_many_tool_calls`, `missing_thought_signature` | yes |
| Request or service | `invalid_request`, `failed_precondition`, `parameter_unknown`, `authentication`, `payment_required`, `permission_denied`, `not_found`, `model_not_found`, `already_exists`, `aborted`, `out_of_range`, `rate_limit_exceeded`, `quota_exceeded`, `too_many_requests`, `cancelled`, `api_error`, `unimplemented`, `service_unavailable`, `deadline_exceeded` | yes |

The docs do not say which field of a successful (HTTP 200) reply carries a block code. Read, in order: `error.code`, `errors[].code`, then `status` if it is not `completed`. Compare codes without regard to case.

## Reason: log and host page

- `gemini.js` throws an error that carries `code` next to the message.
- Log: code, HTTP status, Gemini's message. When there is no code, also the reply without image data, cut to 500 characters. The key is removed, as now.
- The failed entry stores a short reason and is saved with the game.
- Host page: a plain line and the code, for example "Blocked: unsafe image (image_safety)". Unknown code: show it as it is. Our own failures: time limit, missing key, network error, unusable file type.

## Rewrite

- A failed entry gets two more buttons: **Rewrite: same character** and **Rewrite: new character**. Try again and Skip stay.
- The entry becomes "rewriting". "Show the pictures" waits for it.
- That phone shows the writing screen with the character, an empty box and a fresh countdown. Other phones do not change. The host list shows "rewriting…".
- Done or time up with text: the picture is drawn. Time up without text: the entry goes back to failed with its old character, description and reason.
- A new character is one not dealt to anyone in this game and not offered to another rewrite. It replaces the old one only when a description arrives. With none left, the button is disabled.
- No limit on rewrites per picture.
- After a server restart, a rewrite gets the full time again, like the writing phase.

## Constraints

- Rules stay pure in `game.js`; timers stay in `server.js`; views list their fields in `view.js`.
- Saves made before this change still load.
- Host page text in English, phone text in Russian.

## Left to the builder

Names of actions and fields, exact wording of the reason lines, styling.

## Open risk

No real blocked request was tried, so where Gemini puts the code is unconfirmed. The logged reply will show it the first time.
