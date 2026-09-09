# J Bongo's Penny Arcade

Browser arcade. The floor is a cabinet grid. Click a live cabinet to play.

## Add a game

1. Copy `src/games/_template` to `src/games/<id>`.
2. Implement `mount()` (canvas loop, input actions, scores).
3. Push one row onto `GAMES` in `src/arcade/registry.ts`.

That is the whole install. Do not hardcode cabinets in the home page.

## House rules

- Ads live in `AdService` (`src/arcade/ads.ts`). Games never import a network snippet. Monetization is off; slots render labeled placeholders.
- Sign in with X or Google. The first X account to sign in owns the floor. There is no PIN.
- Players get a profile: username, favorite cabinets, and signed-in high scores.
- Guest scores stay on this browser. Signed-in scores go to the cabinet network.
- Admin is owner-only. Owner can replace per-game assets (IndexedDB). Rule changes still go through the builder.
- Input is one action layer: keyboard, touch, and Gamepad API.

## Block Drop

Square 12×12 well. Pieces alternate from the top (fall, stick to the floor) and from the left (travel right, stick to the right wall). Clear a full row or a full column — stacks then settle down and right. Lose when locked blocks occupy the marked top-left corner, or a new piece cannot enter. 7-bag, SRS kicks, lock delay, hold, next, ghost. Marathon / sprint 40 / zen.
