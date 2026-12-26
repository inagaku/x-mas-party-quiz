# New Year quiz

A quiz for 1 to 12 players. The program runs on your laptop. The TV shows the tasks, the players' phones are the buzzers, and you run the game from a private host page. Players see Russian; your page is in English.

Only Round 3 (AI pictures) needs the internet.

## Set up (once)

1. Install [Node.js](https://nodejs.org) 22.9 or newer.
2. Open Terminal, go to the project folder and run:

   ```sh
   npm install
   ```

3. In the project folder, create a file named `.env` with one line:

   ```
   GEMINI_API_KEY=your-key-here
   ```

   The key needs billing turned on. One picture costs about $0.03 (Google's price page, read on 2026-12-24). A full game makes one picture per player in each Round 3 cycle: 3 to 16 pictures with the suggested number of cycles, about $0.09 to $0.48, and never more than the 30 characters in the list (about $0.90). The host page shows the number and the cost before you start. **Try again** asks for one more. With 9 to 12 players, all their pictures are asked for at once; your key's rate limit may refuse some, then use **Try again**.

4. Check the key with one picture:

   ```sh
   node --env-file-if-exists=.env scripts/try-picture.js
   ```

   It saves `data/try.jpg`. Open it with `open data/try.jpg`. If you see an error instead, fix the key or billing before the party.

## Start

Connect the laptop to your home Wi-Fi and plug it in. Then run:

```sh
caffeinate -di npm start
```

`caffeinate -di` keeps both the laptop and its display awake while the program runs. Without it, the TV would go dark after some minutes. Keep the lid open and keep the Terminal window open. To stop the program, press Ctrl+C.

If macOS asks whether `node` may accept incoming network connections, click **Allow**. Without it, phones cannot connect.

## The three links

The program prints:

| Link | Where to open it |
|---|---|
| **Shared screen** (`localhost…/screen`) | On the laptop, shown on the TV. |
| **Host** (`…/host?key=…`) | On your own phone. Only you. |
| **Phones** | On each player's phone. The TV also shows it as a QR code. |

**Keep the host link away from players: that page shows every answer.** If the TV mirrors the laptop screen, never open the host page or this Terminal window where players can see it, and never open `content/tasks.json` there. Open the host link on your own phone, or connect the TV as a second (extended) display and drag only the shared screen onto it.

All phones must be on the same home Wi-Fi as the laptop, not the guest network.

The TV shows the QR code only before the game starts. To rejoin on another phone during the game, type the **Phones** link. Note it down at the start, so that you do not need to show the Terminal.

## Running the game

First, on every phone, yours included, set Auto-Lock (screen timeout) to **Never** or the longest option, and turn off Low Power Mode. A locked phone loses the buzz race.

1. Each player opens the game on their phone and types a name (up to 12 characters).
2. On the host page, choose the number of **Round 3 cycles** (how many times each player describes a character). It cannot change after Start. The page suggests 3 for 1–4 players, 2 for 5–8 and 1 for 9–12, and follows the number of players until you tap a button; your choice then stays, also after New game. A number that needs more characters than the list has is disabled. Then tap **Start**. You can start as soon as one player has joined; up to 12 can play, and nobody new can join after Start.
   The TV shows what Round 1 is about; every round starts with such a screen. Your page shows the same rules. When everyone is ready, tap **First question** (in Round 3, **Start writing**: the 20 seconds begin at once).
3. **A question:** it appears on the TV. The first player to tap the buzzer answers aloud. You tap **Correct, +1** or **Wrong**. After "Wrong" the others can buzz. If nobody knows, tap **Show answer**.
4. **Show hint** is there in Rounds 1, 2 and 4. The host page counts the seconds, so you can wait 20–30 seconds before using it.
5. The button at the bottom right moves the game on. Its label says what comes next.

The rounds:

1. **Emoji Cipher:** guess the film.
2. **Characters as Humans:** guess the character in the picture.
3. **Describe It to the AI,** once per cycle:
   - Each player sees a secret character on their phone and has 20 seconds to describe it, without naming it or the film.
   - The AI draws. When every picture is ready or skipped, tap **Show the pictures**.
   - If a picture fails, your page says why. You can send its author back to write again (see below) while the other pictures keep drawing.
   - Players guess each picture with the buzzer. The one who described it cannot buzz. A right guess gives 1 point.
   - The others then rate the likeness from 1 to 5, and the author gets the average. If someone does not rate, tap **Close rating**.
   - With one player there is nobody to guess or rate: each picture opens with the character and the description, and the player gets 3 points. Just tap the Next button.
4. A break, then **Funny Descriptions:** guess the film.
5. **Truth or AI:** the player says the number of the invented statement.

If players tie for first place, a tie-breaker starts. Only the tied players can buzz, and it adds no points.

## If something goes wrong

| Problem | What to do |
|---|---|
| A phone froze or shows «Нет связи с игрой» | Check its Wi-Fi and reload the page. The player keeps their name and score. |
| A player changes phone or browser | On the host page, under **Scores**, tap **Free seat** next to their name. On the new phone, open the game and tap «Я — *name*». (Before the game starts, Free seat removes the player; they just join again.) |
| The program stopped, or the laptop restarted | Start it again the same way. The game continues where it was, and open pages reconnect by themselves. A restart during the 20 seconds of writing gives the full time again. |
| A picture failed | The host page shows the reason. Tap **Try again** (the same text), **Rewrite: same character** or **Rewrite: new character** (the author gets 20 seconds again), or **Skip (+3 points)**. A blocked text will not pass with **Try again**: use a rewrite. |
| Drawing hangs | Wait up to about 2 minutes. Then the buttons for a failed picture appear on the host page. |
| A score is wrong | Use **−** and **+** under **Scores**. |
| A button did not react | Wait a second and tap again. The buttons ignore taps right after they change. |
| The printed address is wrong, or phones cannot open it | Find the laptop's IP address (System Settings → Wi-Fi → Details) and start with `HOST_IP=192.168.1.23 caffeinate -di npm start`, using your number. Also check the firewall (System Settings → Network → Firewall) and that phones are not on the guest network. |
| "Port 3000 is already in use" | Close the other copy of the program, or start with `PORT=3001 caffeinate -di npm start`. |

If the laptop's address changes in the middle of a game, the links change too and phones are no longer recognised. Stop the program (Ctrl+C) and start it again, because the links and the QR code are made at startup. Then open the new links, tap **Free seat** for each player, and let them take their seats again.

**New game** (under Scores) puts all scores back to zero and keeps the players.

## Changing the tasks

All questions and answers are in `content/tasks.json`. **It contains every answer**, so do not open it in front of players.

1. On the host page, tap **New game**, then stop the program.
2. Edit the file. Keep the same number of items in each list, and the same tie-breaker film.
3. Run `npm test`. It catches common mistakes, such as a text too long for the screen.
4. Start the program again.

If you change the list of Round 2 pictures, the saved game is set aside and everyone joins again.

## Test run before the party

Use other people than your players if you can, or skip through quickly: whoever sees the questions now will know them at the party.

- [ ] `npm install` done, `.env` has the key, one real picture made with `scripts/try-picture.js`
- [ ] The laptop is on the home Wi-Fi, not a guest network
- [ ] Started with `caffeinate -di npm start`; firewall prompt allowed
- [ ] The shared screen is on the TV in full screen, and readable from the sofa
- [ ] With the TV connected, leave the laptop untouched for 15 minutes: the TV and the laptop screen stay on
- [ ] On every phone, yours included: Auto-Lock (screen timeout) is Never or the longest option, and Low Power Mode is off
- [ ] At least two real phones joined with the QR code
- [ ] The host page is open on your phone and cannot be seen by players
- [ ] A phone that was locked for a minute shows the current question after waking
- [ ] One Round 3 played all the way: writing, real pictures, guessing, rating
- [ ] Program stopped and started again in the middle; the game continued
- [ ] Afterwards: **New game**, then **Free seat** for each test player
