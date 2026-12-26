# New Year Quiz: design

Status: waiting for approval. Host only: contains answers.

Points marked **(my call)** were filled in by Claude and not discussed. Change any of them.

## What it is for

A quiz website for one New Year's party: four friends in one room, each playing for themselves, about 50–60 minutes plus a break. The host runs it from a laptop. A shared screen shows the tasks, phones are the buzzers, and the host has a private page.

Assumed, not confirmed: the party is around New Year's Eve 2026.

**It succeeds if** it runs the whole evening without technical trouble and feels like part of the holiday.

**It fails if** an answer leaks to a player, a buzz order looks unfair, scores are lost, or it feels like office quiz software.

**Not included:** play over the internet, teams, player accounts, more than four players, a task editor, sound.

## Decisions made with the host

- One small Node.js program on the laptop, with plain web pages.
- Players see Russian. The host page is in English.
- The look is "Old New Year postcard".
- Buzzing is on phones only; nobody slaps the table.
- Round 3 has guessing and then a rating from 1 to 5. The describer gets the average rating, and a correct guess earns 1 point.
- Secret characters in Round 3 are picked at random.
- Round 4 has hints, supplied by the host with the descriptions (this replaces the earlier decision to have none).

## Approaches considered

| Approach | Trade-off |
|---|---|
| **Small Node.js program, plain pages (chosen)** | Fewest things to fail; only Round 3 needs the internet. Animations are made by hand. |
| The same with React | Easier complex animation, but adds a build step and many packages. |
| Hosted online | No home Wi-Fi trouble, but every round needs the internet, and the answers and API key leave the laptop. |

## Rounds and points

| Round | Content | Points | Most one player can get |
|---|---|---|---|
| 1. Emoji Cipher | 8 films | 1 per answer | 8 |
| 2. Characters as Humans | 12 pictures | 1 per answer | 12 |
| 3. Describe It to the AI | 12 pictures, 3 per player | 1 per guess, plus the average rating (1–5) for your own picture | 24 (9 guesses + 15) |
| Break | | | |
| 4. Funny Descriptions | 12 descriptions | 1 per answer | 12 |
| 5. Truth or AI | 6 sets of three statements | 1 per answer | 6 |
| **Total** | | | **62** |

### Speed questions (Rounds 1, 2, 4, 5 and guessing in Round 3)

1. The host opens the question. It appears on the shared screen and the phone buttons turn on.
2. The first buzz to reach the laptop wins, and the other buttons lock. The shared screen shows who is answering.
3. The player answers aloud. The host presses Correct or Wrong.
4. Correct gives 1 point and shows the answer on the shared screen.
5. Wrong puts that player out for this question. The other buttons turn on again.
6. If everyone is out, or nobody knows, the host presses Show answer. Nobody scores.

Hints exist only in Rounds 1, 2 and 4, when the host presses Show hint. The host page counts the seconds since the question opened, so the host can wait 20–30 seconds. Round 5 has no hints **(my call)**, because they would give away the invented statement.

In Round 5, the player says the number of the invented statement. The answer screen marks it.

### Round 3

There are three cycles. In each one:

1. **Write.** Each player privately sees one secret character and has 20 seconds to describe it without naming it or the film. All four write at once. The laptop keeps the time. When it runs out, whatever has been typed is sent.
2. **Draw.** The laptop asks Gemini for all four pictures at once. The shared screen shows «ИИ рисует…».
3. **Guess.** Pictures appear one at a time, in random order, as a speed question. The describer cannot buzz.
4. **Rate.** The character, the description and its author appear. The other three rate the likeness from 1 to 5. This happens even if nobody guessed.
5. **Score.** The describer gets the average rating, rounded to a whole number **(my call)**. A correct guess has already earned its 1 point.

Random picking:

- Twelve different characters are drawn from a list of about 30, with no repeats in a game.
- The 12 characters from Round 2 are not on the list.

When something goes wrong **(all my calls)**:

- **Empty description:** no picture and no points. That turn is skipped.
- **Gemini fails or refuses:** the laptop tries once more by itself. The host can then press Try again or Skip. A skipped picture gives its describer 3 points, so a technical fault does not decide the game.
- **Someone does not rate:** the host can close the rating, and the average uses the ratings received. With none received, the describer gets 3 points.
- **Someone names the character:** the host sees every description and corrects the score by hand.

### Tie for first place

Only the tied players can buzz on the Zootopia emoji puzzle. The first correct answer wins and adds no points. If nobody gets it, they share first place **(my call)**.

## Screens

The approved mockup is `.superpowers/brainstorm/29003-1798119703/content/all-screens-v2.html`; Round 2 is in `look-and-feel.html`, option A, in the same folder.

- **Shared screen:** joining with a QR code, a screen for each round, Round 3 writing, drawing, guessing and rating, break, tie-breaker, final. The drawing and tie-breaker screens are not in the mockup and follow the same style.
- **Phone:** name entry, buzzer, "out for this question", writing, "this is your picture", rating, waiting, break, final place.
- **Host page:** the current question with its answer and hint, who buzzed, who is out, Correct and Wrong, Show hint where allowed, Show answer, Next, Round 3 controls, scores with − and +, and New game, which asks for confirmation.

### The look

- Night-blue sky, snow hills, dark green fir trees, falling snow. Red, gold, green and white baubles carry the scores.
- Brush lettering (Pacifico) for titles and Golos Text for everything else. Both are stored on the laptop.
- Pictures are postage stamps with perforated edges. Text tasks are white cards.
- Text on the shared screen is readable from a sofa. Phone buttons are large.
- Snow stops for anyone whose device asks for reduced motion.
- The host page is plain and quick to use.

## How it works

- The laptop holds the only true state of the game. Screens and phones just display it and send button presses.
- Updates reach every page immediately, without refreshing.
- The state is saved to a file after every change. Restarting the program continues the same game.
- A phone that reloads or loses Wi-Fi returns to the same player. The host can free a seat if someone changes phones **(my call)**.
- Every round opens with a rules screen: what will be shown, how to answer, and how points work. The host moves on when everyone is ready.
- The game is meant for four players, but the host can start as soon as one has joined.

### Keeping answers secret

- Answers, hints not yet shown and other players' secret characters are never sent to the shared screen or phones.
- Picture addresses give nothing away. The current file names, such as `01-shrek.png`, contain the answers.
- The host page needs a private link, which the program prints at startup. Opening the ordinary address on a phone does not reach it.
- The Gemini key stays on the laptop, outside the web pages and outside any shared code.

## Tasks to write

Claude drafts these in Russian and the host checks them before the party. They live in one plain file on the laptop.

- Round 1: 8 emoji puzzles and hints
- Round 2: 12 hints; the pictures already exist in `cartoon-characters/`
- Round 3: about 30 well-known characters
- Round 4: 12 funny descriptions
- Round 5: 6 sets of statements, with a source for every true one and a check that the invented one is really false
- Tie-breaker: Zootopia in emojis

Titles for Rounds 1, 2 and 4 are those in the host's plan.

## Checks before the party

- Automatic tests cover buzz order, wrong answers, Round 3 scoring, random picking, ties, restart and answer secrecy.
- A full test run uses the real TV, at least two phones, the home Wi-Fi (not a guest network) and the laptop's firewall.
- One real picture is made with the host's Gemini key. Making pictures may need a paid key; this is not yet confirmed.

## Left to the builder

File layout, how live updates are sent, the exact Gemini model (check the current documentation), the drawing instructions added to each description, and small animations.
