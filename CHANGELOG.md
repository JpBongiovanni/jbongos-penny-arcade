# Update log

Plain-language notes for each push to this repository. Newest first.

---

## 2026-09-09 — README and this update log

**Commit:** `47275fa`

What this push changed, in everyday words:

- Wrote a full **README** for the repo: what the arcade is, how to play Block Drop, controls, diagonal-clear rules, sign-in, and how to add a new cabinet.
- Added this **update log**. Each future push should get a short, simple entry at the top.

---

## 2026-09-09 — Controller badge, 16×16 well, diagonal clears

**Commit:** `83916cd`

What this push changed, in everyday words:

- **Block Drop is a bigger board.** The well grew from 12×12 to 16×16 so there is more room to turn and stack.
- **Clears are diagonals now, not rows or columns.** A slash (↘ or ↙) disappears only when every cell on that line is filled, with no holes, and the line is at least 8 blocks long. Short corners do not count.
- **After a slash, stacks settle in two steps.** Pieces that fell from the top drop down first. Pieces that came from the left then slide right. They cannot pass through each other.
- **Taps are one cell.** Holding an arrow still slides, but it waits a beat first so a quick tap does not skate across the board.
- **Pieces from the left look and sound different.** They are pastel. Pieces from the top stay bright. Each direction has its own falling, spawn, and slam sound.
- **D spins left, F spins right. Space slams.** Arrows only move the piece. They never drop it.
- **A controller lamp was added.** The floor and the game both show “No controller” until a pad is plugged in and a button is pressed, then “Controller connected.”
- **The top banner is cyberpunk blue and orange** and reads **J Bongo's Penny Arcade**.

---

## 2026-09-09 — First version of the arcade

**Commit:** `398db91`

What this first push put in the repo:

- The arcade **floor**: a grid of cabinet cards, reserved ad placeholders, and one live machine.
- **Block Drop** as a playable cabinet (square well, pieces from the top and the left, row and column clears at that time).
- Sign-in with X or Google. The first X account to sign in owns the floor. Guests can still play.
- Player profile: username, favorites, high scores.
- Keyboard, touch, and gamepad input wired as one set of actions.
- House layout so a new game is one folder plus one registry row.
