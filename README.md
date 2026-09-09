# J Bongo's Penny Arcade

A browser arcade. The home page is a floor of cabinet cards. Click a live cabinet to play in the browser. Keyboard, touch, and a USB/Bluetooth controller all work.

This repo is private: [JpBongiovanni/jbongos-penny-arcade](https://github.com/JpBongiovanni/jbongos-penny-arcade).

**What changed in each push** is in [CHANGELOG.md](CHANGELOG.md), in plain language.

## Play

1. Open the floor.
2. Click **Block Drop**.
3. Hit **Start**.

Guest play works with no account. Sign in with X or Google to keep a username, favorite cabinets, and high scores across devices. The first X (or Grok) account to sign in owns the floor. There is no PIN. Google-only cannot claim owner.

The banner shows **No controller** until a pad is plugged in and a button is pressed. Then it reads **Controller connected**.

## Block Drop

A 16×16 square well. Pieces take turns coming from the **top** (fall down, stick to the floor) and from the **left** (travel right, stick to the right wall). Top-entry pieces are saturated CRT colors. Left-entry pieces are pastel. Each direction has its own fall, spawn, and slam sound.

### Controls

| Action | Keys |
| --- | --- |
| Move (from the top) | ← → |
| Move (from the left) | ↑ ↓ |
| Slam | Space |
| Rotate left | D |
| Rotate right | F |
| Hold | C or Shift |
| Pause | Esc |

A single tap moves **one** cell. Hold an arrow for a moment and the piece starts a slow slide. Arrows never drop.

On a phone, use the on-screen pad.

### How to clear

Rows and columns do **not** clear.

A **diagonal slash** clears when every cell on that line is filled, with no gaps, and the line is at least **8** cells long. Both ↘ (blue guides) and ↙ (orange guides) count. Short corner crumbs do not count. Color does not matter.

After a slash:

1. Top-entry (saturated) blocks fall **down**. Pastel blocks stay put and act as shelves.
2. Left-entry (pastel) blocks slide **right**. Saturated blocks stay put and act as walls.
3. That pair repeats until the stack is still. If new slashes complete, they clear again.

You lose when a locked block sits in the marked **top-left corner**, or a new piece cannot enter.

Modes: Marathon, Sprint 40, Zen. 7-bag randomizer, SRS kicks, lock delay, hold, next queue, ghost piece.

## House rules

- Ads are reserved slots on the floor. They show a labeled placeholder until monetization is turned on. Games never talk to an ad network.
- Admin is owner-only. The owner can replace per-game images and sounds. Rule and code changes still go through this repo.
- Guest scores stay on that browser. Signed-in scores go to the cabinet network.
- Input is one action layer: keyboard, touch, and Gamepad API.

## Add a game

1. Copy `src/games/_template` to `src/games/<id>`.
2. Implement `mount()` (canvas loop, input actions, scores).
3. Push one row onto `GAMES` in `src/arcade/registry.ts`.

That is the whole install. Do not hardcode cabinets in the home page.

```
src/arcade/         house: registry, ads, input, scores, auth helpers
src/games/<id>/     one folder per cabinet
src/components/arcade/
src/routes/         /  /game/$id  /login  /profile
```
