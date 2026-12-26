# 1 to 12 players: design

Status: approved and built on 2026-12-26. Mockup: `2026-12-26-twelve-players-mockup.png` (source: the `.html` beside it; made-up data, no real answers).

Replaces the parts of `2026-12-24-new-year-quiz-design.md` about four players and three fixed cycles. Points marked **(my call)** were not discussed.

## Goal

One, four and twelve players each get screens that look intended. Everyone on the sofa can find their own score, see who is answering and see who is out. The host chooses the length of Round 3 before the game starts.

## Decided

- The TV always shows every player's bauble during questions.
- Suggested Round 3 cycles: 3 for 1–4 players, 2 for 5–8, 1 for 9–12. The host can change it until Start.
- With one player, Round 3 skips guessing and rating. The picture opens with the character and description, and the player gets 3 points.

## Player identity: 12 different baubles

The four colours stay in join order. Players 5–8 repeat them with two stripes, players 9–12 with a dotted ring. **(my call)** Twelve separate colours would be hard to tell apart on red. The name is always shown, so nobody has to rely on colour or pattern.

The same bauble appears on the player's phone, so they can find themselves on the TV.

## TV

**1–4 players:** today's layout, unchanged. **(my call)**

**5–12 players:** one row of baubles across the full width, hanging from the garland, names underneath. The title and counter move to one line below the row, and the content starts lower (about 20cqw instead of 16–19cqw). All rounds share this row, Round 2 included.

| Moment | What the row shows |
|---|---|
| Someone answers | White ring, name on a white label. The "Отвечает …" tag stays. |
| Out for this question | Bauble faded, name crossed out |
| Writing or rating | ✓ when done, … while waiting. Replaces the lists of names, which do not fit 12. Text below: «Готово: 8 из 12» |
| Tie-breaker | Players not in the tie are faded |
| Lobby | ✓ for everyone who joined |

- **Names:** 1.45cqw or larger. Today a long name shrinks to 1.15cqw, so 12 players read no worse than four do now. Names over seven letters split into two lines.
- **Lobby text:** «В игре: 7. Есть ещё места», and «Все 12 мест заняты» when full. The game no longer waits for exactly four.
- **Round 5 answer** is the fullest screen: three statements, the note and the verdict. Statements shrink from 2.1 to 1.95cqw for 5 or more players.
- **Final, 5 or more players:** three large baubles for the first three in order, then everyone else in rows with place, name and score. Equal scores share a place number. Two or three winners all get the winner's size; with four or more tied winners, all baubles in the top row are medium. Several long names use today's smaller title sizes.

## Phone

- **Header:** bauble with the score, next to the name.
- **Lobby:** the player's bauble, large, with «Это твой шар на большом экране». The screen-lock advice stays.
- **Buzzer:** gold ring, because green on red is hard to see (1.23:1). All states and wording stay.
- **You got it:** gold ribbon with the answer and «Верно! +1». Others keep today's answer page.
- **Final:** places 1–4 keep their words, then «5-е место» and so on, with «из 12 игроков».
- **Changing phones:** the list of free seats scrolls when it is long.

## Host

- **Round 3 cycles** is in the lobby: buttons 1, 2 and 3, the number of pictures, the rough cost, and the suggestion. After Start it cannot change.
- The choice follows the suggestion as people join, until the host taps a number. That choice then stays, also after New game. **(my call)**
- A number that needs more characters than the list has is disabled, with the reason. Today that is 3 cycles for 11 or 12 players (33 or 36 characters; the list has 30). If more people join and the chosen number no longer fits, it drops to the highest that does, and the page says so.
- **Scores** grows to 12 rows and scrolls above the fixed bar.
- **Drawing:** failed pictures come first, so Try again and Skip are not buried among 12. **(my call)**

| Players | Suggested cycles | Pictures | Cost at $0.03 each |
|---|---|---|---|
| 1–4 | 3 | 3–12 | $0.09–0.36 |
| 5–8 | 2 | 10–16 | $0.30–0.48 |
| 9–12 | 1 | 9–12 | $0.27–0.36 |

## What the code change touches

- `src/game.js`: join limit and its message, a new host action for cycles, dealing characters by the real number of players instead of four, the chosen number of cycles kept in the saved game, the one-player path.
- `src/view.js`: number of cycles, suggestion and limit for the host; labels for the next step.
- `src/server.js`: allow the new action; check saves against their own number of cycles. A game saved by the current version must still open.
- `public/render.js`, `public/style.css`: bauble row, patterns, final, lobby, phone and host changes; «из 3» and the round's «3 круга» become the real number.
- Tests: 1, 4, 5, 8, 9 and 12 players; one full 12-player game over HTTP; secrecy checks with 12 phones; a restart in the middle.
- `README.md`, `DESIGN.md`: player count, cost, cycles, new bauble rules.

Answer secrecy, buzz order and the scoring rules do not change.

## To check before a 12-player party

- **12 pictures at once.** The program asks Gemini for all of them together; four is the most it does today. The key's rate limit is not known. If it refuses, requests need a queue.
- **Sofa distance.** The mockup was checked on a computer, not on the TV.
- **Length.** Round 3 with 8 players has 16 pictures to guess and rate, a third more than today's 12.

## Not included

More characters (six more would allow 3 cycles for everyone), joining after Start, teams, sound.
