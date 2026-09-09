export const SIZE = 16;
export const COLS = SIZE;
export const ROWS = SIZE;
export const HIDDEN = 0;
export const VISIBLE = SIZE;
/** Short corner diagonals do not clear — a line must be at least this long. */
export const MIN_DIAG = 8;

export type PieceId = "I" | "O" | "T" | "S" | "Z" | "J" | "L";
export type Axis = "down" | "right";
export type DiagKind = "main" | "anti";

export type DiagHit = {
  kind: DiagKind;
  key: number;
  cells: Array<[number, number]>;
};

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

/** Saturated CRT colors for pieces falling from the top. */
export const PIECE_COLORS = [
  "#00000000",
  "#00e8e8",
  "#ffc107",
  "#d946ef",
  "#22c55e",
  "#f43f5e",
  "#3b82f6",
  "#f97316",
];

/** Pastel shades for pieces traveling left → right. */
export const PIECE_PASTEL = [
  "#00000000",
  "#d4f6f4",
  "#fff0c2",
  "#f0d9fb",
  "#d8f3d4",
  "#fbd6db",
  "#d7e4fb",
  "#ffe2cc",
];

export function cellValue(type: PieceId, axis: Axis) {
  const i = PIECE_INDEX[type];
  return axis === "right" ? i + 7 : i;
}

export function colorOf(cell: number, axis?: Axis) {
  if (axis === "right" || cell > 7) {
    const i = cell > 7 ? cell - 7 : cell;
    return PIECE_PASTEL[i] ?? PIECE_PASTEL[1]!;
  }
  return PIECE_COLORS[cell] ?? PIECE_COLORS[1]!;
}

export function isDownLocked(cell: number) {
  return cell > 0 && cell <= 7;
}

export function isRightLocked(cell: number) {
  return cell > 7;
}

/** ↘  y − x = k */
export function mainCells(k: number): Array<[number, number]> {
  const cells: Array<[number, number]> = [];
  for (let x = 0; x < SIZE; x += 1) {
    const y = x + k;
    if (y >= 0 && y < SIZE) cells.push([x, y]);
  }
  return cells;
}

/** ↙  x + y = s */
export function antiCells(s: number): Array<[number, number]> {
  const cells: Array<[number, number]> = [];
  for (let x = 0; x < SIZE; x += 1) {
    const y = s - x;
    if (y >= 0 && y < SIZE) cells.push([x, y]);
  }
  return cells;
}

export function filledDiags(board: number[][]): DiagHit[] {
  const hits: DiagHit[] = [];
  for (let k = -(SIZE - 1); k <= SIZE - 1; k += 1) {
    const cells = mainCells(k);
    if (cells.length < MIN_DIAG) continue;
    if (cells.every(([x, y]) => (board[y]?.[x] ?? 0) > 0)) hits.push({ kind: "main", key: k, cells });
  }
  for (let s = 0; s <= 2 * (SIZE - 1); s += 1) {
    const cells = antiCells(s);
    if (cells.length < MIN_DIAG) continue;
    if (cells.every(([x, y]) => (board[y]?.[x] ?? 0) > 0)) hits.push({ kind: "anti", key: s, cells });
  }
  return hits;
}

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
