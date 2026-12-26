# Two new rounds: Guess the Song and «100 к 1»

Status: waiting for approval.

Points marked **(my call)** were filled in by Claude and not discussed. Change any of them.

## What it is for

More variety in the quiz, and content that is easy to refresh for each new group of guests. (This is Claude's reading of the request; the host did not correct it.)

**It succeeds if** both rounds run from the host's phone without technical trouble, and the song list can be replaced in minutes.

**It fails if** a song title or a listed answer leaks early, a clip fails to play in front of the room, typed answers are lost, or the host spends so long sorting answers that the room goes quiet.

**Not included:** choosing or reordering rounds on the host page, streaming services, an editor for songs or questions, AI matching of answers, real survey data, sound anywhere except the song round.

## Decisions made with the host

- Songs come from a folder of audio files. The file name is the answer.
- A wrong answer puts the player out for that song.
- «100 к 1» uses prepared answers with points. The game matches typed answers first; the host sorts the leftovers.
- Each «100 к 1» heat gives 5, 4, 3, 2, 1 quiz points to the first five places.
- Both rounds join the existing quiz in a fixed order.

## Approaches considered

| Approach | Trade-off |
|---|---|
| **Two new rounds in a fixed order (chosen)** | One scoreboard and one Start, least risk on the night. The order cannot be changed from the host page. |
| The host chooses rounds before Start | Flexible evenings, but more to build, many combinations to test, and the break needs its own rule. |
| A separate program for the new games | The quiz stays untouched, but players join twice and the host copies points by hand. |

## Order

1. Emoji Cipher
2. Characters as Humans
3. Describe It to the AI, then the break
4. **Guess the Song**
5. Funny Descriptions
6. **«100 к 1»**
7. Truth or AI

If the song folder is empty when the host taps Start, the song round is left out and the later rounds are renumbered. The list of rounds is fixed at Start and saved with the game. All counts shown to players follow it («Раунд 4 из 7», «Впереди ещё четыре раунда»).

The order is written in one place in the program, and rounds are referred to by name, not number.

## Guess the Song

### The folder

- The folder is `songs/` in the project. It is kept out of git, like other private files.
- Files are `.mp3`, `.m4a` or `.wav`, named like `ABBA - Happy New Year.mp3`. The name without the ending is the answer.
- To start a song later than its beginning, add the second to the name: `ABBA - Happy New Year @12.mp3` **(my call)**. The `@12` is not shown.
- The folder is read when the program starts. To change songs: stop the program, replace the files, start it again.
- The lobby on the host page shows how many songs were found, or that the round will be skipped. It names any file it cannot use.
- Every song in the folder is played, in random order **(my call)**. The README suggests about 8.

### One song

1. The TV shows the song number and a waiting picture. The buzzers are off until the first clip has started **(my call)**.
2. The host taps **Play**: the TV plays 0.5 seconds. **Play longer** plays 1, 2, 4, 8, then 15 seconds, always from the same starting point. **Replay** repeats the current length.
3. A buzz stops the music at once. The player answers aloud.
4. **Correct** gives 1 point, whatever the clip length. **Wrong** puts the player out for this song; the music stays silent until the host taps a play button **(my call)**.
5. After a right answer or **Show answer**, the TV shows the title and plays up to 30 seconds **(my call)**. Moving on stops the music.

There are no hints. The host page shows the title and the current clip length throughout.

### Sound on the TV

- Browsers block sound until someone clicks the page. The TV page shows a **sound button** whenever sound is blocked, also after a reload. One click turns sound on and plays a short test chime.
- If a clip cannot play, the TV says so in Russian. The host can still tap **Show answer** and move on.
- Reloading the TV page never starts a clip by itself.
- Songs are loaded before they are needed, so a clip starts promptly and half a second sounds like half a second.

### Secrecy

The title and file name never reach the TV or phones before the answer is shown. The TV gets a song address that says nothing about the title, as with the Round 2 pictures. Phones never get the address.

## «100 к 1»

### Questions

- They live in `content/tasks.json`: three heats of five questions.
- Each question has 5 to 8 listed answers. Each answer has its points and, optionally, other wordings that count as the same answer. Points go down the list and add up to no more than 100.
- Claude drafts the first 15 questions, in Russian. **The points are invented, not survey results**; the host should read them through before the party.
- `npm test` checks the format, and that no wording belongs to two answers of the same question.

### One heat

Inside the round, a heat is «Кон 1 из 3» for players and "heat 1 of 3" for the host **(my call)**.

1. **Fill in (60 seconds).** Each phone shows the same five questions with a text field under each, up to 40 characters. Typing is saved as it happens. A player can tap **Готово** early, with blanks if they like. The heat closes when everyone has finished or time runs out, and whatever is typed counts. The TV shows the time left and how many have finished.
2. **Check.** The game matches answers. The host sees the leftovers, grouped by question, with identical ones merged. For each, the host taps a listed answer or **0**. An unsorted leftover counts as 0, and the Next button says how many there are **(my call)**. The TV shows a waiting screen.
3. **Boards.** One TV screen per question: the listed answers with their points, and who gave each **(my call)**. The host taps through all five.
4. **Places.** The TV shows each player's total for the heat, their place and the quiz points earned.

The host starts the first heat from the rules screen, and later ones from the places screen.

### Matching

- Capitals, е/ё, punctuation and extra spaces are ignored.
- Small typos are allowed: one wrong, missing or extra letter in words of 5 letters or more, two in words of 10 or more, and the number of words must match **(my call)**. If a typo could mean two listed answers, it goes to the host.
- Answers matched only through a typo also appear on the host page, already sorted, so a wrong match can be changed **(my call)**.

### Points

- A player's heat total is the sum of the listed points for their five answers.
- Places 1 to 5 give 5, 4, 3, 2 and 1 quiz points. Lower places give none.
- Equal totals share a place and its points, and the next place is skipped: two players in first place get 5 each, and the next gets 3.
- A total of 0 earns nothing.
- The most one player can win is 15. Alone, a player gets 5 for any heat with a total above 0.

### Secrecy

Listed answers reach the TV and phones only when that question's board is shown. Other players' typed answers stay hidden until then too.

## When something goes wrong

| Problem | What happens |
|---|---|
| The program restarts during the 60 seconds | Typed answers are kept and the full time starts again, as in the AI round. |
| The program restarts while the host is sorting | Choices already made are kept. |
| A phone reloads while filling in | It returns to the form with what was typed. |
| A song file is removed during a game | That song cannot play; the host shows the answer and moves on. Scores are kept. |
| A game from before this change is in progress | It is set aside and everyone joins again. A saved lobby keeps its players. |

## Constraints

- One small Node.js program, plain pages, no build step, nothing new to install. Both rounds work without internet.
- Players read Russian; the host page is English.
- One, four and twelve players must all look right on the TV, including the boards with twelve names and the places screen.
- Host buttons keep the existing protections against double and late taps.
- New screens follow the current pixel-art market look.
- The other five rounds and the tie-breaker keep their rules.

## Documents to update

`README.md` (rounds, song folder, sound button, troubleshooting, party checklist) and `PRODUCT.md` (rounds; sound is no longer excluded).

## Before building

The working folder has uncommitted changes in the same files this work touches. They should be committed first.

## Left to the builder

Layout of the new screens, exact Russian wording, how the TV cuts clips, how typo distance is computed, and the data format inside the task file.
