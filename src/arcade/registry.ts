import type { AdSlotDef, GameDef, GameTab } from "./types";

export const DEFAULT_TABS: GameTab[] = [
  { id: "play", title: "Play" },
  { id: "modes", title: "Modes" },
  { id: "scores", title: "Scores" },
  { id: "admin", title: "Admin" },
];

/**
 * Single source of truth for cabinets, modes, tabs, and asset slots.
 * Adding a game: drop a folder under src/games/<id> and push one row here.
 */
export const GAMES: GameDef[] = [
  {
    id: "block-drop",
    title: "Block Drop",
    tagline: "Two walls. Rows and columns. Don't fill the corner.",
    status: "live",
    yearLabel: "Cabinet 01",
    cabinetAccent: "#7ec8c4",
    modes: [
      {
        id: "marathon",
        title: "Marathon",
        blurb: "Gravity climbs every ten lines. Pieces alternate from the top and the left.",
      },
      {
        id: "sprint",
        title: "Sprint 40",
        blurb: "Clear forty lines — full rows or full columns. Clock is the score.",
      },
      {
        id: "zen",
        title: "Zen",
        blurb: "Steady drift. No level-up. Stack toward the far walls.",
      },
    ],
    assetSlots: [
      { id: "marquee", kind: "image", label: "Cabinet marquee", hint: "Wide image for the cabinet top" },
      { id: "lock", kind: "audio", label: "Lock sound" },
      { id: "line", kind: "audio", label: "Line-clear sound" },
      { id: "bgm", kind: "audio", label: "Play music" },
    ],
    load: () => import("@/games/block-drop"),
  },
  {
    id: "signal-snake",
    title: "Signal Snake",
    tagline: "A cabinet reserved for a later grid crawler.",
    status: "coming-soon",
    yearLabel: "Cabinet 02",
    cabinetAccent: "#8aa0a8",
    modes: [{ id: "classic", title: "Classic", blurb: "Coming with the next install." }],
    assetSlots: [{ id: "marquee", kind: "image", label: "Cabinet marquee" }],
  },
  {
    id: "night-breaker",
    title: "Night Breaker",
    tagline: "Paddle, bricks, and a dim floor lamp. Not wired yet.",
    status: "coming-soon",
    yearLabel: "Cabinet 03",
    cabinetAccent: "#a89080",
    modes: [{ id: "standard", title: "Standard", blurb: "Coming with the next install." }],
    assetSlots: [{ id: "marquee", kind: "image", label: "Cabinet marquee" }],
  },
];

export const AD_SLOTS: AdSlotDef[] = [
  {
    id: "home-leaderboard",
    placement: "home-top",
    format: "leaderboard",
    label: "Advertising reserved",
  },
  {
    id: "home-rail",
    placement: "home-rail",
    format: "skyscraper",
    label: "Advertising reserved",
  },
  {
    id: "home-grid-native",
    placement: "home-grid",
    format: "native",
    label: "Advertising reserved",
  },
];

export function getGame(id: string): GameDef | undefined {
  return GAMES.find((g) => g.id === id);
}

export function listLiveGames(): GameDef[] {
  return GAMES.filter((g) => g.status === "live");
}

export function tabsFor(game: GameDef): GameTab[] {
  return game.tabs ?? DEFAULT_TABS;
}
