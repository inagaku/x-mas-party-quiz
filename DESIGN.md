---
name: Новогодняя викторина
description: A sixties New Year postcard of a Berlin Christmas market where every player is a snowman who grows with the score
colors:
  night: "#10142e"
  dusk: "#20285a"
  slate: "#565e8f"
  slate-low: "#353c66"
  asleep: "#454c78"
  ink: "#1a1733"
  snow: "#f3f6ff"
  snow-shade: "#b9c6ec"
  moonlight: "#dfe6ff"
  lamp: "#ffe2a8"
  scarf-red: "#d8344a"
  berry: "#a81f38"
  bulb-gold: "#ffc145"
  gold-low: "#d98a2a"
  gold-side: "#c97f1e"
  wine: "#5a1526"
  fir: "#1f7a55"
  buzzer-green: "#28895f"
  fir-low: "#14513f"
  scarf-blue: "#3c66c4"
  timber: "#7a4226"
  timber-light: "#a4623a"
  timber-dark: "#4a2418"
  gingerbread: "#ffe9c2"
  gingerbread-low: "#e0b987"
  placeholder: "#5a6088"
  easel: "#2f3c7e"
  host-indigo: "#2b3a86"
  host-indigo-low: "#1a2459"
  host-ground: "#dfe6fb"
  host-answer: "#d8f0e4"
  host-low: "#d3dcf5"
  host-line: "#d3dce2"
  host-red: "#c42a42"
  host-red-low: "#84172e"
typography:
  screen-title: { fontFamily: "Nunito, sans-serif", fontSize: "4.8cqw", fontWeight: 900, lineHeight: 1.15 }
  screen-champion: { fontFamily: "Nunito, sans-serif", fontSize: "6.6cqw", fontWeight: 900, lineHeight: 1.15 }
  screen-answer: { fontFamily: "Nunito, sans-serif", fontSize: "3.6cqw", fontWeight: 900, lineHeight: 1.15 }
  screen-task: { fontFamily: "Nunito, sans-serif", fontSize: "2.8cqw", fontWeight: 700, lineHeight: 1.35 }
  screen-tag: { fontFamily: "Nunito, sans-serif", fontSize: "2.4cqw", fontWeight: 900, lineHeight: 1.25 }
  screen-sub: { fontFamily: "Nunito, sans-serif", fontSize: "2cqw", fontWeight: 800, lineHeight: 1.35 }
  screen-score: { fontFamily: "Quicksand, Nunito, sans-serif", fontSize: "2.7cqw", fontWeight: 700, lineHeight: 1.1 }
  screen-timer: { fontFamily: "Quicksand, Nunito, sans-serif", fontSize: "13cqw", fontWeight: 700, lineHeight: 1.08 }
  phone-big: { fontFamily: "Nunito, sans-serif", fontSize: "12cqw", fontWeight: 900, lineHeight: 1.15 }
  phone-buzzer: { fontFamily: "Nunito, sans-serif", fontSize: "min(17cqw, 10dvh)", fontWeight: 900, lineHeight: 1 }
  phone-name: { fontFamily: "Nunito, sans-serif", fontSize: "8cqw", fontWeight: 900, lineHeight: 1.15 }
  phone-button: { fontFamily: "Nunito, sans-serif", fontSize: "6.8cqw", fontWeight: 900, lineHeight: 1.2 }
  phone-footer: { fontFamily: "Nunito, sans-serif", fontSize: "max(16px, 5cqw)", fontWeight: 800, lineHeight: 1.25 }
  host-title: { fontFamily: "Quicksand, Nunito, sans-serif", fontSize: "23px", fontWeight: 700, lineHeight: 1.25 }
  host-body: { fontFamily: "Nunito, sans-serif", fontSize: "16px", fontWeight: 400, lineHeight: 1.5 }
rounded:
  all: "0"
components:
  screen-card: { backgroundColor: "{colors.snow}", textColor: "{colors.ink}", rounded: "{rounded.all}" }
  screen-tag: { backgroundColor: "{colors.snow}", textColor: "{colors.berry}", typography: "{typography.screen-tag}", padding: "0.7cqw 1.7cqw 0.9cqw" }
  screen-tag-hint: { backgroundColor: "{colors.bulb-gold}", textColor: "{colors.ink}" }
  screen-tag-correct: { backgroundColor: "{colors.fir}", textColor: "#ffffff" }
  screen-tag-progress: { backgroundColor: "{colors.timber}", textColor: "#ffffff" }
  answer-sign: { backgroundColor: "{colors.bulb-gold}", textColor: "{colors.wine}", typography: "{typography.screen-answer}" }
  buzzer-ready: { backgroundColor: "{colors.buzzer-green}", textColor: "#ffffff", typography: "{typography.phone-buzzer}", width: "min(76cqw, 44dvh)" }
  buzzer-answering: { backgroundColor: "{colors.bulb-gold}", textColor: "{colors.ink}" }
  buzzer-off: { backgroundColor: "{colors.slate}", textColor: "#ffffff" }
  phone-button: { backgroundColor: "{colors.buzzer-green}", textColor: "#ffffff", typography: "{typography.phone-button}" }
  phone-field: { backgroundColor: "{colors.snow}", textColor: "{colors.ink}" }
  host-button: { backgroundColor: "#ffffff", textColor: "{colors.host-indigo}" }
  host-button-next: { backgroundColor: "{colors.host-indigo}", textColor: "#ffffff" }
---

# Design System: Новогодняя викторина

## Overview

**Creative North Star: "The Scoreboard Is the Crowd"**

A postcard from the sixties lives behind the quiz: Berlin at blue hour, days before New Year 2027. The TV Tower, the Brandenburg Gate and the cathedral stand over four market stalls. Snow falls, a big wheel turns, people chat over mugs, and a "2027" rocket crosses the sky. In front, on the snow, stand the players: one snowman each, with a sign for the name and score. The snowmen grow as they earn points.

The look is cheap, cheerful print: flat shapes, few inks, a second ink that never lands exactly on the first, and paper grain. No gradients, no glow, no neon.

Three surfaces share it at different strengths. The TV has the whole scene. The phone has a smaller market, the player's own snowman and one big control. The host page has only flat frames and the type, on a plain light ground, so that it stays quick to use.

**Where things live**
- `public/market.js`, `public/people.js`, `public/animals.js`: the scenery and its guests, drawn as SVG markup.
- `public/scene.js`: paints them on the canvas behind the TV and phones, and moves what moves.
- `public/sprites.js`: snowmen, the buzzer and the self-printing postcard, as inline SVG.
- `public/style.css`: everything else.

## Colors

- **Sky:** eight steps from Night (#10142e) through plum to ember (#f08a55) on the TV; the phone stops at plum, so white text stays readable.
- **Snow** (#f3f6ff) with **Snow Shade** (#b9c6ec): cards, fields, the ground.
- **Ink** (#1a1733): every outline, and text on light surfaces.
- **Bulb Gold** (#ffc145): an answer, a hint, points, a choice, whose turn it is.
- **Fir** (#1f7a55) and **Buzzer Green** (#28895f): correct, and go.
- **Timber** (#7a4226): stalls, the podium, progress.
- **Slate** (#565e8f): anything that waits or cannot be pressed.
- **Host Indigo** (#2b3a86): moves the game on, host page only.

Player colours follow join order: red, gold, green, blue. Six hats (Santa, cosmonaut helmet, ushanka, bobble hat, bucket, antlers) run alongside, so all twelve players differ.

**The Gold Means Reward Rule.** Ordinary text and buttons are never gold.

**The Name Beside Colour Rule.** Colour and hat repeat what the sign already says. No player or state is shown by colour alone.

## Typography

**Nunito** (400 to 900) sets all Russian text. **Quicksand** (700) sets scores, timers, numerals on their own and the host page's English headings. Quicksand has no Cyrillic, and its marks look thin inside a line of heavy Nunito, so the two are never mixed in one line.

TV sizes are in `cqw` of the scene, phone sizes in `cqw` of the column. Phone text is never below 14px, and fields are at least 16px, so iPhones do not zoom in. White text on the scene carries a solid Ink shadow down and to the right.

## Layout

**TV.** Title and counter top left; announcements (who answers, who got it, how many are done) top right; the task from 12cqw down; the snowmen in one row along the bottom, highest score on the left. This is the same for 1 and for 12 players. Round 2 and guessing put a large photo on the left with everything else beside it. The task may cover the town, but must end above the snowmen's faces.

**Phone.** One column up to 430px: my snowman and score, one main thing, one line of instruction standing on the snow. While a player writes or rates, the scene fades back.

**Host.** Two columns, one below 760px, and an action bar fixed to the bottom. Every action keeps its own cell.

**The One Job Rule.** A phone page has one thing to do or to know, plus one line saying where to look.

## Elevation & Depth

**The Second Ink Rule.** The only depth is a flat second colour that landed a little to the side: Scarf Red under cards, the answer sign and fields; Ink under tags and buttons. Nothing blurs or glows. `--px` is one unit of the drawings (.2604cqw on the TV, 3px on phones, 2px on the host page), and offsets are multiples of it.

## Shapes

Corners of cards, tags and buttons are square. The buzzer, the moon and the snowmen are round. A photo has the perforated edge of a stamp.

## Components

- **Snowman.** Radius 7 to 12 units: fast growth at first, then slower, never past 12. *Answering:* arms up, hopping, white frame on the sign. *Got it:* jumps. *Out:* asleep, dimmed, hat over the eyes, name crossed out. *Waiting:* grey sign with an ellipsis; done is a tick. On the phone it hops when tapped.
- **Card.** Snow-coloured paper with Scarf Red showing at the right and bottom edges.
- **Tag.** A short bold sign: green for correct, gold for hints and points, timber for progress. Not a button.
- **Who answers.** A gold sign at the top right (beside the picture in Round 2 and when guessing) with the name in the largest type that fits.
- **Answer sign.** Gold with a red four-point star on each side. Appears only when an answer is revealed.
- **Photo.** A slightly tilted postage stamp.
- **Buzzer.** A thick round button with a dotted ring. Green with a white rim when live, gold when it is your turn, slate with the reason written on it otherwise. It sinks when pressed.
- **Podium.** Places one to three on wrapped presents (red, green, blue), however many players share them; everyone else in a smaller row in front.
- **Answers of «100 к 1».** Slate covers with a number; they open one by one, the best last.
- **Song chart, host page.** Indigo bars on the low indigo, with a red line where the song is; Play or Pause beside it.
- **Host buttons.** White with a flat indigo frame; green is Correct, red is Wrong or New game, indigo moves on. The line above the buttons names who buzzed or was judged, with Undo.

## Motion

Paper slides and swings: smooth, short, never bouncy. The canvas runs at about 60 frames a second.

People mostly stand and talk, face to face; one group walks at a time. Fireworks go up every 10 to 20 seconds, to the right of the title. Rare: a rabbit, fox, raccoon or hog on skis or a snowboard (45 to 90 seconds), the Berlin bear, a yellow tram or a gust of wind (40 to 80), a small comet (35 to 70). Never the same animal, or the same town guest, twice in a row. A right answer sets off fireworks wherever the cards leave room, also in front of the town; in the final they do not stop. Tapping the scene makes fireworks in the sky, a puff on the snow, or a hop from an animal or the bear. The phone is quieter: snow, garland, two friends talking, a comet.

**Reactions on the TV** (`public/stage.js`). *Wrong:* a snowball flies in for 0.38 s, then the sign says who missed and what it cost; a newer view never waits for it. *Right:* the winner jumps and a wave runs along the row. *Nobody:* all shrug. *Overtaking:* snowmen slide past each other, whoever moves up hops. *Song:* they dance only while sound is really playing. *Final:* third, second, then the winner after a longer wait; phones that saw the last question wait for it too.

With reduced motion the scene is a still picture and all CSS loops stop.

**The Never Hide the Question Rule.** Entrances move things but never fade them in, so a slow laptop cannot hide a task.

## Do's and Don'ts

- **Do** draw new scenery as flat SVG shapes in the colours above; keep what stands still in a layer.
- **Do** keep the sky behind titles clear of the rocket, fireworks and large stars.
- **Do** write every state in words as well as showing it.
- **Do** put small text over the town on a card, tag or Ink plate.
- **Do** give text that stands right on the scene to `keepClear`: snow and fireworks stay off it.
- **Don't** let the scene know anything about answers or scores.
- **Don't** use rounded corners, gradients, blur or glow on controls.
- **Don't** add scenery to the host page.
- **Don't** use emoji or glyphs as icons. Emoji belong to the Round 1 puzzles.
