# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Players:** 1 to 12 friends in one room, each playing for themselves. They read Russian. They look at a shared TV from the sofa and hold their own phone as a buzzer.
- **Host:** always the same person, the owner of this project. They run the evening from a private page on their own phone, know the game, and edit the task file by hand. The host page does not need to teach a newcomer.

## Product Purpose

A holiday quiz for a party at home. It is built to be reused at later parties, with other groups and new questions.

It succeeds if it runs the whole evening without technical trouble and feels like part of the holiday. It fails if an answer leaks to a player, a buzz order looks unfair, scores are lost, or it feels like office quiz software.

## Positioning

The players write the game's best material: each describes a secret character, an AI draws it from their words, and the others guess it and rate the likeness. Everything else runs on one laptop in the room, with no accounts and no app to install.

## Operating Context

- Three surfaces run at once: the **shared screen** on the TV (`/screen`), one **phone** page per player, and the **host** page on the host's phone (private link).
- Everyone is on the same home Wi-Fi. Only the AI pictures in Describe It to the AI need the internet.
- Players answer aloud; the phone only settles who was first. The host judges Correct or Wrong.
- The host controls the pace. One break comes between two rounds, after Describe It to the AI unless the host moves it or turns it off before Start.
- Phones lock, lose Wi-Fi, reload and get swapped in the middle of a game.
- Setup, party checklist and troubleshooting are in `README.md`.

## Capabilities and Constraints

Rounds, in the usual order (before Start the host can reorder them or turn some off):

1. Emoji Cipher: guess the film.
2. Characters as Humans: guess the character in the picture.
3. Describe It to the AI: write for 20 seconds, AI draws, guess, rate from 1 to 5.
4. Guess the Song: clips from 0.5 to 16 seconds, guessed with the buzzer; the host can also play from any place and pause. Left out when the song folder is empty.
5. Funny Descriptions: guess the film.
6. «100 к 1»: five timed forms of five questions from real broadcasts of the show; popular answers are worth more, and the first three places get 3, 2 and 1 points, with equal totals sharing a place.
7. Truth or AI: find the invented statement; right gives 2 points, wrong takes 1 away, never below 0.

The host can end any round early; scores are kept.

A tie for first place opens a tie-breaker for the tied players only.

1 to 12 players. Before Start the host sets the number of cycles in Describe It to the AI (1 to 3; suggested 3 for 1–4 players, 2 for 5–8, 1 for 9–12). With one player, that round skips guessing and rating, and each picture gives 3 points.

Durable constraints:

- Answers, hints not yet shown and other players' secret characters never reach the shared screen or phones. Picture addresses must not give answers away.
- The laptop holds the only true state, saved after every change. A restart or reload continues the same game with names and scores.
- One small Node.js program with plain web pages, no build step. Fonts are stored locally.
- Player-facing text is Russian. The host page is English.
- Names are up to 12 characters.
- Questions live in `content/tasks.json`, which contains every answer. Earlier games are kept in `content/archive/`.
- Songs are files in `songs/`, outside git. A file name is the answer. The TV page needs one click before it may play sound.
- Each AI picture costs about $0.03 (price read on 2026-12-24).

Not included: play over the internet, teams, player accounts, a task editor, sound outside the song round.

## Brand Commitments

- The players' pages are called «Новогодняя викторина».
- The interface speaks to players warmly and briefly, as «ты».
- The current Christmas Berlin scenery is not a commitment. Later work may change it.

## Evidence on Hand

- Real questions and hints: `content/tasks.json` (contains answers).
- Round 2 pictures, twelve per game: `cartoon-characters/` (file names contain answers).
- Product spec: `docs/superpowers/specs/2026-12-24-new-year-quiz-design.md`. It still describes four players and an "Old New Year postcard" look; this file is newer.
- A critique of the phone page: `.impeccable/critique/`.
- There are no player quotes, photos or usage figures. Do not invent any.

## Product Principles

1. **The evening comes first.** Reliability and quick recovery beat new features.
2. **Fair and secret, visibly so.** Players must trust the buzz order and never glimpse an answer.
3. **People look at each other, not at phones.** The phone does one job at a time; the TV and the room carry the fun.
4. **Every group size is a real case.** One, four and twelve players must each look intended and keep a good pace.
5. **The host is busy.** Host controls work at a glance, with one hand, in the middle of a party.

## Accessibility & Inclusion

No specific player needs are known. General requirements: shared-screen text readable from a sofa, large phone controls, and reduced-motion settings respected. With up to 12 players, colour alone cannot identify a player; always show the name.
