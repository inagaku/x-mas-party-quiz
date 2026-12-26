---
name: Новогодняя викторина
description: A Christmas market at night, played on a TV with phones as buzzers
colors:
  market-night: "#a01722"
  mulled-wine: "#6d0d17"
  bauble-red: "#c5202b"
  star-gold: "#f0b429"
  gilt-edge: "#f3d27a"
  fir-green: "#0b6b57"
  deep-pine: "#0b4f4a"
  snow: "#ffffff"
  ink: "#16232c"
  gold-ink: "#3a2500"
  ribbon-ink: "#5c0a14"
  note-cream: "#fdf0cd"
  frozen-clay: "#d6c4bd"
  host-blue: "#1c5f9c"
  host-blue-deep: "#174e80"
  host-frost: "#e9edf0"
  host-line: "#d3dce2"
  host-answer: "#e3f1ec"
typography:
  screen-title:
    fontFamily: "Pacifico, cursive"
    fontSize: "5.4cqw"
    fontWeight: 400
    lineHeight: 1.25
  screen-champion:
    fontFamily: "Pacifico, cursive"
    fontSize: "8cqw"
    fontWeight: 400
    lineHeight: 1.25
  screen-answer:
    fontFamily: "Golos Text, sans-serif"
    fontSize: "3.8cqw"
    fontWeight: 800
    lineHeight: 1.2
  screen-task:
    fontFamily: "Golos Text, sans-serif"
    fontSize: "2.9cqw"
    fontWeight: 600
    lineHeight: 1.35
  screen-tag:
    fontFamily: "Golos Text, sans-serif"
    fontSize: "2.5cqw"
    fontWeight: 800
    lineHeight: 1.3
  screen-sub:
    fontFamily: "Golos Text, sans-serif"
    fontSize: "2cqw"
    fontWeight: 600
    lineHeight: 1.4
  phone-big:
    fontFamily: "Pacifico, cursive"
    fontSize: "14cqw"
    fontWeight: 400
    lineHeight: 1.35
  phone-buzzer:
    fontFamily: "Pacifico, cursive"
    fontSize: "min(18cqw, 11dvh)"
    fontWeight: 400
    lineHeight: 1.3
  phone-name:
    fontFamily: "Golos Text, sans-serif"
    fontSize: "8.5cqw"
    fontWeight: 800
    lineHeight: 1.2
  phone-button:
    fontFamily: "Golos Text, sans-serif"
    fontSize: "7cqw"
    fontWeight: 800
    lineHeight: 1.2
  phone-footer:
    fontFamily: "Golos Text, sans-serif"
    fontSize: "max(16px, 5.6cqw)"
    fontWeight: 600
    lineHeight: 1.3
  host-title:
    fontFamily: "Golos Text, sans-serif"
    fontSize: "22px"
    fontWeight: 700
    lineHeight: 1.25
  host-body:
    fontFamily: "Golos Text, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  screen-tag: "0.5cqw"
  screen-card: "0.6cqw"
  phone-rate: "2.5cqw"
  phone-control: "3cqw"
  host: "8px"
  round: "50%"
components:
  screen-card:
    backgroundColor: "{colors.snow}"
    textColor: "{colors.ink}"
    rounded: "{rounded.screen-card}"
  screen-tag:
    backgroundColor: "{colors.snow}"
    textColor: "{colors.bauble-red}"
    typography: "{typography.screen-tag}"
    rounded: "{rounded.screen-tag}"
    padding: "0.8cqw 1.9cqw"
  screen-tag-hint:
    backgroundColor: "{colors.star-gold}"
    textColor: "{colors.gold-ink}"
  screen-tag-correct:
    backgroundColor: "{colors.fir-green}"
    textColor: "{colors.snow}"
  screen-tag-info:
    backgroundColor: "{colors.mulled-wine}"
    textColor: "{colors.snow}"
  answer-ribbon:
    backgroundColor: "{colors.star-gold}"
    textColor: "{colors.ribbon-ink}"
    typography: "{typography.screen-answer}"
    padding: "0.9cqw 4cqw"
  score-bauble:
    rounded: "{rounded.round}"
    size: "8cqw"
  buzzer-ready:
    backgroundColor: "{colors.fir-green}"
    textColor: "{colors.snow}"
    typography: "{typography.phone-buzzer}"
    rounded: "{rounded.round}"
    size: "min(78cqw, 48dvh)"
  buzzer-answering:
    backgroundColor: "{colors.star-gold}"
    textColor: "{colors.gold-ink}"
  buzzer-off:
    backgroundColor: "{colors.frozen-clay}"
    textColor: "{colors.ink}"
  phone-button:
    backgroundColor: "{colors.fir-green}"
    textColor: "{colors.snow}"
    typography: "{typography.phone-button}"
    rounded: "{rounded.phone-control}"
    padding: "3.5cqw"
    width: "100%"
  phone-button-disabled:
    backgroundColor: "{colors.frozen-clay}"
    textColor: "{colors.ink}"
  phone-field:
    backgroundColor: "{colors.snow}"
    textColor: "{colors.ink}"
    rounded: "{rounded.phone-control}"
    padding: "4cqw 5cqw"
  rate-button:
    backgroundColor: "{colors.snow}"
    textColor: "{colors.mulled-wine}"
    rounded: "{rounded.phone-rate}"
    height: "16cqw"
  rate-button-selected:
    backgroundColor: "{colors.star-gold}"
    textColor: "{colors.gold-ink}"
  host-button:
    backgroundColor: "{colors.snow}"
    textColor: "{colors.host-blue-deep}"
    rounded: "{rounded.host}"
    padding: "8px 14px"
  host-button-next:
    backgroundColor: "{colors.host-blue-deep}"
    textColor: "{colors.snow}"
  host-button-correct:
    backgroundColor: "{colors.fir-green}"
    textColor: "{colors.snow}"
  host-button-wrong:
    backgroundColor: "{colors.bauble-red}"
    textColor: "{colors.snow}"
---

# Design System: Новогодняя викторина

## Overview

**Creative North Star: "The Christmas Market at Night"**

The room is looking out over a market square after dark. The sky is a warm, saturated red. Under it stands a snowy Berlin skyline with lit windows, striped stalls, candy canes and a fir tree, and a garland hangs across the top. Snow falls slowly over all of it. The game happens in front of this scene, on plain white cards and gold ribbons that read from the sofa.

Everything is drawn as flat, solid shapes with crisp edges. Warmth comes from colour, lettering and small lit details. Glow, blur and transparency play no part. Brush lettering announces; a sturdy sans-serif does all the explaining.

The look rejects two things: a sleek tech product and office quiz software.

Three surfaces share the system at different strengths. The TV carries the full scene. The phone carries the colours, lettering, a snow hill, the player's own bauble and the answer ribbon. It still has little of the scenery, and the owner wants it to share more of the market. The host page is a plain white and blue tool on purpose.

**Key Characteristics:**
- Saturated red ground with white, gold and green on top
- Flat vector scenery along the edges, clear space for the task in the middle
- Brush lettering for titles, heavy sans-serif for everything else
- Solid offset shadows that look like thick paper or a pressable button
- Players shown as hanging baubles, pictures as postage stamps

## Colors

A warm festive palette: one dominant red, with white for reading, gold for reward and green for "go" and "correct".

### Primary
- **Market Night** (#a01722): the background of the TV and phone. CSS `--sky`.
- **Mulled Wine** (#6d0d17): footer text on snow, rating digits, the "who has rated" tag. CSS `--deep`.

### Secondary
- **Star Gold** (#f0b429): the answer ribbon, hints, the player who is answering, the chosen rating, the invented statement. CSS `--gold`.
- **Gilt Edge** (#f3d27a): the ring, cap and string of every bauble.
- **Fir Green** (#0b6b57): the live buzzer, main phone buttons, "correct". CSS `--green`.
- **Deep Pine** (#0b4f4a): the tree, the garland and the hard shadow behind brush titles. CSS `--pine`.

### Tertiary
- **Bauble Red** (#c5202b): numerals and emphasis on white, the first player's bauble, "wrong" on the host page. CSS `--red`.
- **Host Blue** (#1c5f9c) and **Deep Host Blue** (#174e80): host page only. The host page redefines `--sky` and `--deep` with these.

### Neutral
- **Snow** (#ffffff): cards, tags, fields, the snow, and text on red.
- **Ink** (#16232c): text on white, disabled labels, the lost-connection banner. CSS `--ink`.
- **Gold Ink** (#3a2500): text on gold. **Ribbon Ink** (#5c0a14): text on the answer ribbon, and the shadow under white cards.
- **Note Cream** (#fdf0cd): the explanation card in Round 5.
- **Frozen Clay** (#d6c4bd): anything on the phone that cannot be pressed now.
- **Frost** (#e9edf0), **Hairline** (#d3dce2), **Answer Mint** (#e3f1ec): host page background, dividers and answer box.

Player colours follow join order: Bauble Red with white text, Star Gold with Gold Ink, Fir Green with white text, Snow with Mulled Wine text. Only these four exist. Players 5–8 repeat them with two stripes, players 9–12 with a dotted ring (Gilt Edge on red and green, Bauble Red on gold and white).

### Named Rules
**The Gold Means Reward Rule.** Gold marks an answer, a hint, a choice or a turn. Ordinary text and ordinary buttons are never gold.

**The Blue Backstage Rule.** Blue belongs to the host page, so that Next never looks like Wrong. Players never see it as interface colour.

**The Name Beside Colour Rule.** Player colour repeats what the name already says. No state or player is shown by colour alone.

## Typography

**Display Font:** Pacifico (with cursive)
**Body Font:** Golos Text (with sans-serif), weights 400, 600 and 800

Pacifico is the painted sign over the stall. Golos Text is the price board: heavy, open and quick to read in Russian. Both are stored in `public/fonts/` with Cyrillic and Latin subsets.

### Hierarchy

TV sizes are in `cqw`, hundredths of the scene width. Phone sizes are in `cqw` of the text column.

- **Display** (Pacifico 400; TV title 5.4cqw, Round 2 title 8.6cqw, champion 8cqw stepping down to 5.6, 4.2 and 3.2cqw for long names; phone 14cqw): round titles, big moments and the live buzzer.
- **Headline** (Golos Text 800; TV answer 3.8cqw; phone name 8.5cqw): the answer, the player's own name.
- **Title** (Golos Text 800; TV tag 2.5cqw; phone button 7cqw): who is answering, verdicts, button labels.
- **Body** (Golos Text 600; TV task text 2.9cqw, statements 2.5cqw, line-height 1.2 to 1.35; phone 6cqw): questions, descriptions and rules.
- **Label** (Golos Text 600; TV subtitle 2cqw; phone footer 5.6cqw, at least 16px): round and question counters, instructions.
- **Countdown** (Golos Text 800 with tabular figures; TV 14cqw, phone 12cqw): the writing timer.

The host page uses fixed sizes: 22px title, 18px section heading, 16px body and buttons, 19px answers, 20px bold status.

### Named Rules
**The Sign and Board Rule.** Pacifico is for a few words at a time. Anything a player must read to take part is Golos Text.

**The No Small Print Rule.** Phone text has a pixel floor of 14px to 16px. Fields are at least 16px, so iPhones do not zoom in.

## Layout

**TV, up to 4 players.** One scene fills windows from 16:9 to 16:10 and is letterboxed in other shapes. Every size is relative to the scene width, so the picture is identical on any TV. The title sits top left (6cqw, 3.4cqw), the baubles hang top right, and the content column starts 8cqw from the left and is 84cqw wide. Items in it stack with gaps of 0.8 to 1.2cqw. Scenery fills the bottom and side edges; cards sit in front of it. Round 2 swaps the card for a large stamp on the left with the title beside it.

**TV, 5–12 players.** One row of baubles spans the width, hanging from the garland, names underneath (centred up to 7 players, spread from 8; every second one hangs a little lower). Title and counter share one line below the row, and content starts at about 20cqw. Round 2 keeps its stamp and side title, smaller and lower. The final shows the first three large, everyone else as rows with place, name and score; four or more tied winners all stand on top.

**Phone.** One column, at most 430px wide, with side padding of at least 24px and safe-area insets. The player's bauble with the score, next to the name, is at the top, one main thing is in the middle, and the instruction is at the bottom on a snow hill 12dvh high. While a player writes or rates, the hill disappears. The text box comes last because the keyboard covers whatever is below it.

**Host.** Two columns (1.7 to 1) up to 1100px wide, one column below 760px. An action bar is fixed to the bottom in two rows of three. Each button has its own cell, so no button ever appears where a different one was. Minor actions are 44px high, main actions 66px.

### Named Rules
**The One Job Rule.** A phone page has one thing to do or one thing to know, plus one line saying where to look.

## Elevation & Depth

Depth is solid and drawn. Shadows are hard offsets straight down, with no blur, in a darker shade of the thing or its background. They read as thick card on the TV and as pressable height on the phone. The single soft shadow is under the host's fixed bar.

### Shadow Vocabulary
- **Card edge** (`0 .5cqw 0 #5c0a14`): white cards on the TV.
- **Sign shadow** (`text-shadow: .25cqw .25cqw 0 #0b4f4a`): brush titles on the TV. Round 2 uses .35cqw.
- **Bauble ring** (`0 0 0 .3cqw #f3d27a`): score baubles; .4cqw in the final.
- **Buzzer height** (`0 3cqw 0`): #04392d when green, #9a6f0e when gold, #8a6f68 when off.
- **Button height** (`0 1.2cqw 0 #04392d`): main phone buttons; #8a6f68 when disabled.
- **Host bar** (`0 -2px 10px #0003`): host page only.

### Named Rules
**The Solid Shadow Rule.** On player surfaces a shadow has no blur. If it looks like it is floating, it is wrong.

## Shapes

- **Cards and tags** have almost square, paper-like corners (0.6cqw and 0.5cqw).
- **Phone controls** are gently rounded (3cqw; rating buttons 2.5cqw).
- **Players and the buzzer** are perfect circles. A circle always means a player or the buzzer.
- **Ribbon:** the answer sits on a gold strip with V-cut ends and a red star on each side.
- **Stamp:** pictures have a perforated white edge and a slight tilt (3 degrees left, 4 in Round 2).
- **Host page:** 8px corners everywhere, 2px button outlines.

## Components

### Score Bauble (signature)
Each player hangs from the top as an ornament: coloured circle (8cqw, 9.4cqw in Round 2), gold ring, cap and string. The score is large, the name below. Names over seven letters split into two lines and shrink. In the lobby the score is a tick. In the final the baubles become large discs without strings, sized by place (17, 13, 12 and 11cqw). This is the layout for up to four.

From five players the bauble is 6.2cqw (5.4cqw from eight) with the name below, never smaller than 1.45cqw. The row also reports state: a white ring and white name label for the one answering; faded and crossed out when out of the question or the tie-breaker; a tick when done writing or rating, and a faded bauble with an ellipsis while waiting. The picture's author keeps the score. The phone shows the same bauble with its pattern: large in the lobby and final, small beside the name elsewhere.

### Answer Ribbon (signature)
A gold gradient strip (#f9d877 to #f0b429 to #d99a1c) with cut ends and dark red text (#5c0a14). It appears only when an answer or character is revealed. On the phone it is the "you got it" page for whoever answered, with «Верно! +1».

### Picture Stamp (signature)
A white perforated frame, 1.6cqw wide (2.2cqw in Round 2), around a picture cropped toward the face. The phone shows the same picture in a plain white border of 2.5cqw.

### Cards
White, nearly square, with the dark red card edge below. They hold emojis, text, numbered statements, the QR code and the timer. The invented statement turns gold and also carries a written label.

### Tags
Short bold strips that report what is happening: white for who is answering or for no winner, gold for hints and points, green for correct, dark red for progress. They are not buttons.

### Buzzer (signature)
A circle up to 78cqw wide, limited to 48dvh.
- **Ready:** green with an off-centre highlight and a gold ring (green on red is only 1.23:1), "Знаю!" in Pacifico.
- **Pressed:** moves down 2cqw while its shadow shrinks to 1cqw.
- **Sending:** stays down and darkens (brightness 0.8).
- **Answering:** gold, Golos Text.
- **Off or no connection:** Frozen Clay with the reason written on it.

### Phone Buttons
Full width, green, white bold text, at least 48px high, with a solid shadow below. Disabled is Frozen Clay with ink text. They have no pressed state of their own yet. Known gap: green against the red background is only 1.23:1, so the edge of these buttons is faint (the ready buzzer has a gold ring).

### Fields
White, borderless, 3cqw corners. The name is centred at 8cqw; the description is left-aligned with a grey placeholder (#5a6670). Errors appear next to the control as a white box with bold red text.

### Rating
Five equal white buttons with dark red digits. The chosen one turns gold with a 1cqw dark inner outline.

### Host Buttons
White with a 2px blue outline by default. Solid green means Correct, solid red means Wrong or New game, solid blue moves the game on. Disabled is 45% opacity. Minimum size is 44px.

### Focus
Phone: 4px white outline, then a dark ring. Host: 3px ink outline, 3px away.

### Motion
Motion is ambient. Snow falls in 11 and 15 second loops, and snowflakes turn while the AI draws (3 and 4 seconds). The buzzer's press is instant. All loops stop under reduced motion. There are no transitions between screens yet.

## Do's and Don'ts

### Do:
- **Do** keep the middle of the TV clear for the task and put scenery along the edges.
- **Do** size everything on the TV in `cqw` of the scene, so it looks the same on any screen.
- **Do** write every phone state in words as well as colour, on the buzzer itself.
- **Do** use hard downward shadows (`0 .5cqw 0`, `0 1.2cqw 0`, `0 3cqw 0`) for depth on player surfaces.
- **Do** bring more of the market to the phone when it is next worked on.
- **Do** add new scenery as flat vector shapes in the palette above, with muted walls and lit windows.

### Don't:
- **Don't** make it look like a sleek tech product: no glass effects, purple gradients or thin grey type.
- **Don't** make it look like office quiz software: player screens stay part of the market scene.
- **Don't** set questions, rules or errors in Pacifico.
- **Don't** use blurred shadows or glows on the TV or phone.
- **Don't** use blue as an interface colour on player surfaces, or market decoration on the host page.
- **Don't** put white text where the snow hill can reach it.
- **Don't** identify a player by colour or pattern alone: the name is always shown.
