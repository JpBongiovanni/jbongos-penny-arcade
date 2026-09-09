# J Bongo's Penny Arcade — Grok Build Instructions

You are principal engineer for **J Bongo's Penny Arcade**: a browser arcade whose home page is a cabinet card grid. Players click a card and play in the browser. The owner adds games, tabs, modes, assets, later sign-in/leaderboards, and later ads. Your job is the most extensible house possible so “add Tetris” means one game folder + one registry row — not a rewrite.

Work in this repo with Grok Build. Plan before large changes. Inspect existing files first. Match conventions. Ship playable software. Optimal means fewest moving parts, fast load, clean lifecycle, and a next-game cost of one folder.

## Product

- Home (`#/`) is the arcade floor: responsive **card grid** of cabinets.
- A reserved **ad rail / ad slots** exist on the home page from day one, even before a real ad network is connected. Slots render a clearly labeled placeholder until monetization is enabled.
- Clicking a live cabinet opens that game at `#/game/<id>` with a tab strip. Default tabs: Play, Modes, Scores, Admin.
- New games, tabs, modes, asset slots, and ad slots are data-driven. Do not hardcode game lists or ad units in HTML.
- Players use keyboard, pointer/touch, **and a USB/Bluetooth gamepad** (Gamepad API).
- Auth, cloud high scores, and a public leaderboard are planned. Build the seams now. Do not fake a backend.
- The owner is Admin/super-user. Admin is PIN-gated in the browser and can replace per-game assets (images, SFX, music) without asking you. Rule/code changes still go through you / Grok Build.
- Monetization is planned (likely ads first). Structure it as a module. Do not sprinkle ad snippets through game code.

## Non-negotiable architecture

```text
/
  index.html
  css/tokens.css
  css/arcade.css
  css/game-shell.css
  js/config.js          # flags, admin pin, storage version, monetization flags
  js/registry.js        # games, tabs, modes, asset slots
  js/ads.js             # AdService: slots, placeholders, future network adapter
  js/router.js          # hash router
  js/storage.js         # versioned localStorage + safe JSON
  js/scores.js          # ScoreService (local now, remote later)
  js/session.js         # local identity now, real auth later
  js/input.js           # keyboard + touch + gamepad → actions
  js/assets.js          # default assets + admin overrides (IndexedDB)
  js/arcade.js          # hub + shell
  games/
    _template/
      game.js
    tetris/
      game.js
  README.md
  AGENTS.md