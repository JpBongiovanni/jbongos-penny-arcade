export const SIZE = 12;
export const COLS = SIZE;
export const ROWS = SIZE;
export const HIDDEN = 0;
export const VISIBLE = SIZE;

export type PieceId = "I" | "O" | "T" | "S" | "Z" | "J" | "L";
export type Axis = "down" | "right";

export const PIECE_IDS: PieceId[] = ["I", "O", "T", "S", "Z", "J", "L"];

export const PIECE_INDEX: Record<PieceId, number> = {
  I: 1,
  O: 2,
  T: 3,
  S: 4,
  Z: 5,
  J: 6,
  L: 7,
};

/** Guideline-ish CRT colors — canvas only, not UI chrome. */
export const PIECE_COLORS = [
  "#00000000",
  "#6ec8c8",
  "#c8b86e",
  "#9a90b8",
  "#7eaf7a",
  "#c47a72",
  "#6e8eb8",
  "#c4966e",
];

/** SRS spawn orientations. Cells are [x, y] with y down. */
export const SHAPES: Record<PieceId, number[][][]> = {
  I: [
    [[0, 1], [1, 1], [2, 1], [3, 1]],
    [[2, 0], [2, 1], [2, 2], [2, 3]],
    [[0, 2], [1, 2], [2, 2], [3, 2]],
    [[1, 0], [1, 1], [1, 2], [1, 3]],
  ],
  O: [
    [[1, 0], [2, 0], [1, 1], [2, 1]],
    [[1, 0], [2, 0], [1, 1], [2, 1]],
    [[1, 0], [2, 0], [1, 1], [2, 1]],
    [[1, 0], [2, 0], [1, 1], [2, 1]],
  ],
  T: [
    [[1, 0], [0, 1], [1, 1], [2, 1]],
    [[1, 0], [1, 1], [2, 1], [1, 2]],
    [[0, 1], [1, 1], [2, 1], [1, 2]],
    [[1, 0], [0, 1], [1, 1], [1, 2]],
  ],
  S: [
    [[1, 0], [2, 0], [0, 1], [1, 1]],
    [[1, 0], [1, 1], [2, 1], [2, 2]],
    [[1, 1], [2, 1], [0, 2], [1, 2]],
    [[0, 0], [0, 1], [1, 1], [1, 2]],
  ],
  Z: [
    [[0, 0], [1, 0], [1, 1], [2, 1]],
    [[2, 0], [1, 1], [2, 1], [1, 2]],
    [[0, 1], [1, 1], [1, 2], [2, 2]],
    [[1, 0], [0, 1], [1, 1], [0, 2]],
  ],
  J: [
    [[0, 0], [0, 1], [1, 1], [2, 1]],
    [[1, 0], [2, 0], [1, 1], [1, 2]],
    [[0, 1], [1, 1], [2, 1], [2, 2]],
    [[1, 0], [1, 1], [0, 2], [1, 2]],
  ],
  L: [
    [[2, 0], [0, 1], [1, 1], [2, 1]],
    [[1, 0], [1, 1], [1, 2], [2, 2]],
    [[0, 1], [1, 1], [2, 1], [0, 2]],
    [[0, 0], [1, 0], [1, 1], [1, 2]],
  ],
};

const ROT_NAME = ["0", "R", "2", "L"] as const;

/** Tables are y-up. Apply as (dx, -dy) on a row-down grid. */
const JLSTZ_KICKS: Record<string, Array<[number, number]>> = {
  "0->R": [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
  "R->0": [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
  "R->2": [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
  "2->R": [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
  "2->L": [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
  "L->2": [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
  "L->0": [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
  "0->L": [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
};

const I_KICKS: Record<string, Array<[number, number]>> = {
  "0->R": [[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]],
  "R->0": [[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]],
  "R->2": [[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]],
  "2->R": [[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]],
  "2->L": [[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]],
  "L->2": [[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]],
  "L->0": [[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]],
  "0->L": [[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]],
};

export function kicksFor(type: PieceId, from: number, to: number): Array<[number, number]> {
  if (type === "O") return [[0, 0]];
  const key = `${ROT_NAME[from]}->${ROT_NAME[to]}`;
  const table = type === "I" ? I_KICKS : JLSTZ_KICKS;
  return table[key] ?? [[0, 0]];
}

export function cellsOf(type: PieceId, rot: number): number[][] {
  return SHAPES[type][rot] ?? SHAPES[type][0]!;
}

export function spawnPos(_type: PieceId, axis: Axis) {
  const origin = Math.floor((SIZE - 4) / 2);
  if (axis === "down") return { x: origin, y: 0 };
  return { x: 0, y: origin };
}

export function shuffleBag(rng: () => number = Math.random): PieceId[] {
  const bag = [...PIECE_IDS];
  for (let i = bag.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const a = bag[i]!;
    bag[i] = bag[j]!;
    bag[j] = a;
  }
  return bag;
}
