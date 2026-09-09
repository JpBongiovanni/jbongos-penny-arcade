export type GameStatus = "live" | "coming-soon";

export type AssetKind = "image" | "audio";

export type AssetSlot = {
  id: string;
  kind: AssetKind;
  label: string;
  hint?: string;
};

export type GameMode = {
  id: string;
  title: string;
  blurb: string;
};

export type GameTab = {
  id: string;
  title: string;
};

export type GameDef = {
  id: string;
  title: string;
  tagline: string;
  status: GameStatus;
  yearLabel: string;
  cabinetAccent: string;
  modes: GameMode[];
  assetSlots: AssetSlot[];
  tabs?: GameTab[];
  load?: () => Promise<{ mount: GameMount }>;
};

export type AdFormat = "leaderboard" | "skyscraper" | "native";

export type AdPlacement = "home-top" | "home-rail" | "home-grid";

export type AdSlotDef = {
  id: string;
  placement: AdPlacement;
  format: AdFormat;
  label: string;
};

export type ScoreEntry = {
  id: string;
  gameId: string;
  modeId: string;
  name: string;
  score: number;
  lines: number;
  level: number;
  durationMs: number;
  at: number;
  local: boolean;
};

export type ScoreDraft = Omit<ScoreEntry, "id" | "at" | "local" | "name"> & {
  name?: string;
};

export type SessionIdentity = {
  displayName: string;
  createdAt: number;
  kind: "local";
};

export type GameHud = {
  score: number;
  lines: number;
  level: number;
  phase: GamePhase;
  hold: string | null;
  holdLocked: boolean;
  next: string[];
  timeMs: number;
  message?: string;
  incoming?: "down" | "right";
};

export type GamePhase =
  | "ready"
  | "playing"
  | "paused"
  | "clearing"
  | "over"
  | "won";

export type GameSnapshot = GameHud & {
  board: number[][];
  active: ActivePiece | null;
  ghostX: number | null;
  ghostY: number | null;
};

export type ActivePiece = {
  type: string;
  x: number;
  y: number;
  rot: number;
  axis?: "down" | "right";
};

export type GameContext = {
  gameId: string;
  modeId: string;
  canvas: HTMLCanvasElement;
  input: import("./input").InputService;
  scores: import("./scores").ScoreService;
  session: import("./session").SessionService;
  assets: import("./assets").AssetService;
  audio: import("./audio").AudioService;
  onHud: (hud: GameHud) => void;
  onGameOver: (draft: ScoreDraft) => void;
};

export type GameHandle = {
  start: (modeId: string) => void;
  pause: () => void;
  resume: () => void;
  destroy: () => void;
  isPaused: () => boolean;
  getHud: () => GameHud;
};

export type GameMount = (
  root: HTMLElement,
  ctx: Omit<GameContext, "canvas"> & { canvas: HTMLCanvasElement },
) => GameHandle;
