export const APP = {
  name: "J Bongo's Penny Arcade",
  shortName: "Penny Arcade",
  owner: "J Bongo",
} as const;

export const STORAGE_VERSION = 1;
export const STORAGE_PREFIX = "jbongo-arcade";

export const FLAGS = {
  monetizationEnabled: false,
} as const;

export const SCORE_LIMIT = 20;

export const INPUT_DEFAULTS = {
  /** Pause after the first cell so a tap is exactly one space. */
  dasMs: 160,
  /** Slow auto-shift while held — about three frames per cell. */
  arrMs: 50,
  bufferMs: 140,
  stickDeadzone: 0.18,
} as const;
