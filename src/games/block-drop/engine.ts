import type { ActionState, InputService } from "@/arcade/input";
import type { GameHud, GamePhase, ScoreDraft } from "@/arcade/types";
import {
  PIECE_INDEX,
  SIZE,
  cellsOf,
  kicksFor,
  shuffleBag,
  spawnPos,
  type Axis,
  type PieceId,
} from "./pieces";

export type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: number;
};

type Active = {
  type: PieceId;
  x: number;
  y: number;
  rot: number;
  axis: Axis;
};

const LINE_SCORE = [0, 100, 300, 500, 800];
const LOCK_DELAY = 0.5;
const LOCK_RESETS = 15;
const CLEAR_TIME = 0.22;
const STEP = 1 / 60;

function fallInterval(level: number, mode: string) {
  if (mode === "zen") return 0.85;
  const lv = Math.max(1, level);
  const t = Math.pow(0.8 - (lv - 1) * 0.007, lv - 1);
  return Math.max(0.0167, t);
}

function emptyBoard(): number[][] {
  return Array.from({ length: SIZE }, () => Array<number>(SIZE).fill(0));
}

function gravity(axis: Axis): [number, number] {
  return axis === "down" ? [0, 1] : [1, 0];
}

export class BlockDropEngine {
  board = emptyBoard();
  active: Active | null = null;
  hold: PieceId | null = null;
  holdLocked = false;
  bag: PieceId[] = [];
  next: PieceId[] = [];
  score = 0;
  lines = 0;
  level = 1;
  combo = -1;
  b2b = false;
  phase: GamePhase = "ready";
  message = "";
  timeMs = 0;
  modeId = "marathon";
  clearingRows: number[] = [];
  clearingCols: number[] = [];
  particles: Particle[] = [];
  trauma = 0;
  flash = 0;
  ghostX = 0;
  ghostY = 0;
  incoming: Axis = "down";

  private nextAxis: Axis = "down";
  private fallAcc = 0;
  private lockAcc = 0;
  private lockResets = 0;
  private clearAcc = 0;
  private dasDir = 0;
  private dasAcc = 0;
  private arrAcc = 0;
  private freeze = 0;
  private ended = false;
  private reducedMotion = false;

  constructor(
    private input: InputService,
    private onHud: (hud: GameHud) => void,
    private onOver: (draft: ScoreDraft) => void,
    private sfx: (name: string) => void,
  ) {
    if (typeof window !== "undefined") {
      this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    }
  }

  start(modeId: string) {
    this.modeId = modeId;
    this.board = emptyBoard();
    this.active = null;
    this.hold = null;
    this.holdLocked = false;
    this.bag = [];
    this.next = [];
    this.fillQueue();
    this.score = 0;
    this.lines = 0;
    this.level = 1;
    this.combo = -1;
    this.b2b = false;
    this.phase = "playing";
    this.message = "";
    this.timeMs = 0;
    this.clearingRows = [];
    this.clearingCols = [];
    this.particles = [];
    this.trauma = 0;
    this.flash = 0;
    this.nextAxis = "down";
    this.incoming = "down";
    this.fallAcc = 0;
    this.lockAcc = 0;
    this.lockResets = 0;
    this.clearAcc = 0;
    this.dasDir = 0;
    this.dasAcc = 0;
    this.arrAcc = 0;
    this.freeze = 0;
    this.ended = false;
    this.spawn();
    this.emitHud();
  }

  pause() {
    if (this.phase !== "playing" && this.phase !== "clearing") return;
    this.phase = "paused";
    this.sfx("pause");
    this.emitHud();
  }

  resume() {
    if (this.phase !== "paused") return;
    this.phase = this.clearingRows.length || this.clearingCols.length ? "clearing" : "playing";
    this.emitHud();
  }

  isPaused() {
    return this.phase === "paused";
  }

  getHud(): GameHud {
    return {
      score: this.score,
      lines: this.lines,
      level: this.level,
      phase: this.phase,
      hold: this.hold,
      holdLocked: this.holdLocked,
      next: this.next.slice(0, 5),
      timeMs: this.timeMs,
      message: this.message,
      incoming: this.active?.axis ?? this.incoming,
    };
  }

  snapshot() {
    return {
      ...this.getHud(),
      board: this.board,
      active: this.active,
      ghostX: this.ghostX,
      ghostY: this.ghostY,
      clearingRows: this.clearingRows,
      clearingCols: this.clearingCols,
      particles: this.particles,
      trauma: this.trauma,
      flash: this.flash,
    };
  }

  step(dt: number, actions: ActionState) {
    const cap = Math.min(dt, 0.1);
    this.trauma = Math.max(0, this.trauma - cap * 2.4);
    this.flash = Math.max(0, this.flash - cap * 4);
    this.updateParticles(cap);

    if (this.phase === "ready") {
      if (actions.pressed.confirm || actions.pressed.hardDrop || actions.pressed.rotateCw) {
        this.start(this.modeId);
      }
      return;
    }
    if (this.phase === "over" || this.phase === "won") {
      if (actions.pressed.confirm || actions.pressed.hardDrop) this.start(this.modeId);
      return;
    }
    if (actions.pressed.pause && (this.phase === "playing" || this.phase === "clearing" || this.phase === "paused")) {
      if (this.phase === "paused") this.resume();
      else this.pause();
      return;
    }
    if (this.phase === "paused") return;

    if (this.phase === "playing" || this.phase === "clearing") {
      this.timeMs += cap * 1000;
    }

    if (this.freeze > 0) {
      this.freeze -= cap;
      if (this.phase === "clearing") this.advanceClear(cap);
      return;
    }

    if (this.phase === "clearing") {
      this.advanceClear(cap);
      return;
    }

    if (this.phase !== "playing" || !this.active) return;

    this.handleShift(actions, cap);
    if (actions.pressed.rotateCw) this.rotate(1);
    if (actions.pressed.rotateCcw) this.rotate(-1);
    if (actions.pressed.hold) this.doHold();
    if (actions.pressed.hardDrop) this.hardDrop();

    const grounded = this.grounded();
    const interval = actions.held.softDrop
      ? Math.min(0.05, fallInterval(this.level, this.modeId) / 18)
      : fallInterval(this.level, this.modeId);
    const [gdx, gdy] = gravity(this.active.axis);

    if (!grounded) {
      this.fallAcc += cap;
      this.lockAcc = 0;
      while (this.fallAcc >= interval) {
        this.fallAcc -= interval;
        if (!this.tryMove(gdx, gdy)) break;
        if (actions.held.softDrop) this.score += 1;
      }
    } else {
      this.fallAcc = 0;
      this.lockAcc += cap;
      if (this.lockAcc >= LOCK_DELAY) this.lock();
    }

    this.refreshGhost();
    this.emitHud();
  }

  private handleShift(actions: ActionState, dt: number) {
    const dir = actions.held.left && !actions.held.right ? -1 : actions.held.right && !actions.held.left ? 1 : 0;
    if (dir === 0) {
      this.dasDir = 0;
      this.dasAcc = 0;
      this.arrAcc = 0;
      return;
    }
    const strafe = (d: number) => {
      const axis = this.active?.axis ?? "down";
      return axis === "down" ? this.tryMove(d, 0) : this.tryMove(0, d);
    };
    if (actions.pressed.left || actions.pressed.right) {
      strafe(dir);
      this.dasDir = dir;
      this.dasAcc = 0;
      this.arrAcc = 0;
      return;
    }
    if (this.dasDir !== dir) {
      this.dasDir = dir;
      this.dasAcc = 0;
      this.arrAcc = 0;
      return;
    }
    this.dasAcc += dt * 1000;
    if (this.dasAcc < this.input.dasMs) return;
    this.arrAcc += dt * 1000;
    while (this.arrAcc >= this.input.arrMs) {
      this.arrAcc -= this.input.arrMs;
      if (!strafe(dir)) break;
    }
  }

  private rotate(dir: 1 | -1) {
    const p = this.active;
    if (!p) return;
    const to = (p.rot + dir + 4) % 4;
    const kicks = kicksFor(p.type, p.rot, to);
    for (const [dx, tableY] of kicks) {
      const dy = -tableY;
      if (this.fits(p.type, p.x + dx, p.y + dy, to)) {
        p.x += dx;
        p.y += dy;
        p.rot = to;
        this.onMoved(true);
        this.sfx("rotate");
        return;
      }
    }
  }

  private doHold() {
    if (this.holdLocked || !this.active) return;
    const current = this.active.type;
    const axis = this.active.axis;
    this.holdLocked = true;
    this.sfx("hold");
    if (this.hold) {
      const swap = this.hold;
      this.hold = current;
      this.active = this.makePiece(swap, axis);
      if (!this.fits(swap, this.active.x, this.active.y, this.active.rot)) {
        this.cornerOut();
        return;
      }
    } else {
      this.hold = current;
      this.spawn();
    }
    this.lockAcc = 0;
    this.lockResets = 0;
    this.fallAcc = 0;
  }

  private hardDrop() {
    if (!this.active) return;
    const [gdx, gdy] = gravity(this.active.axis);
    let dist = 0;
    while (this.tryMove(gdx, gdy)) dist += 1;
    this.score += dist * 2;
    this.sfx("drop");
    this.trauma = Math.min(1, this.trauma + 0.18);
    this.lock(true);
  }

  private tryMove(dx: number, dy: number) {
    const p = this.active;
    if (!p) return false;
    if (!this.fits(p.type, p.x + dx, p.y + dy, p.rot)) return false;
    p.x += dx;
    p.y += dy;
    const along = (dx !== 0 && p.axis === "right") || (dy !== 0 && p.axis === "down");
    if (!along) this.sfx("move");
    this.onMoved(along);
    return true;
  }

  private onMoved(resetFall: boolean) {
    if (this.grounded()) {
      if (this.lockResets < LOCK_RESETS) {
        this.lockAcc = 0;
        this.lockResets += 1;
      }
    } else if (resetFall) {
      this.lockAcc = 0;
    }
  }

  private grounded() {
    const p = this.active;
    if (!p) return false;
    const [gdx, gdy] = gravity(p.axis);
    return !this.fits(p.type, p.x + gdx, p.y + gdy, p.rot);
  }

  private lock(hard = false) {
    const p = this.active;
    if (!p) return;
    const cells = cellsOf(p.type, p.rot);
    for (const [cx, cy] of cells) {
      const x = p.x + cx;
      const y = p.y + cy;
      if (y >= 0 && y < SIZE && x >= 0 && x < SIZE) {
        this.board[y]![x] = PIECE_INDEX[p.type];
      }
    }
    this.active = null;
    this.holdLocked = false;
    this.lockAcc = 0;
    this.lockResets = 0;
    this.fallAcc = 0;
    if (!hard) this.sfx("lock");
    const { rows, cols } = this.fullLines();
    if (rows.length || cols.length) this.beginClear(rows, cols);
    else {
      this.combo = -1;
      if (this.cornerFilled()) this.cornerOut();
      else this.spawn();
    }
  }

  private fullLines() {
    const rows: number[] = [];
    const cols: number[] = [];
    for (let y = 0; y < SIZE; y += 1) {
      if (this.board[y]!.every((c) => c > 0)) rows.push(y);
    }
    for (let x = 0; x < SIZE; x += 1) {
      let full = true;
      for (let y = 0; y < SIZE; y += 1) {
        if (!this.board[y]![x]) {
          full = false;
          break;
        }
      }
      if (full) cols.push(x);
    }
    return { rows, cols };
  }

  private beginClear(rows: number[], cols: number[]) {
    this.clearingRows = rows;
    this.clearingCols = cols;
    this.phase = "clearing";
    this.clearAcc = 0;
    const n = rows.length + cols.length;
    this.freeze = this.reducedMotion ? 0 : 0.05 * n;
    const base = (LINE_SCORE[Math.min(n, 4)] ?? 800) * this.level;
    const b2b = n >= 4 && this.b2b;
    this.score += b2b ? Math.floor(base * 1.5) : base;
    this.combo += 1;
    if (this.combo > 0) this.score += 50 * this.combo * this.level;
    this.b2b = n >= 4;
    this.lines += n;
    if (this.modeId === "marathon") this.level = Math.min(20, 1 + Math.floor(this.lines / 10));
    this.sfx(n >= 4 ? "tetris" : "line");
    this.trauma = Math.min(1, this.trauma + (n >= 4 ? 0.55 : 0.22 + n * 0.08));
    this.flash = n >= 4 ? 0.5 : 0.22;
    this.burst(rows, cols);
    const cross = rows.length > 0 && cols.length > 0;
    this.message = n >= 4
      ? (b2b ? "Back-to-back well" : "Well clear")
      : cross
        ? "Cross"
        : n === 3
          ? "Triple"
          : n === 2
            ? "Double"
            : this.combo > 0
              ? `Combo ${this.combo}`
              : "Line";
    this.emitHud();
  }

  private advanceClear(dt: number) {
    this.clearAcc += dt;
    if (this.clearAcc < CLEAR_TIME) return;
    this.finishClear();
    if (this.phase === "won" || this.phase === "over") return;
    const again = this.fullLines();
    if (again.rows.length || again.cols.length) {
      this.beginClear(again.rows, again.cols);
      return;
    }
    if (this.modeId === "sprint" && this.lines >= 40) {
      this.win();
      return;
    }
    if (this.cornerFilled()) {
      this.cornerOut();
      return;
    }
    this.phase = "playing";
    this.spawn();
  }

  private finishClear() {
    if (!this.clearingRows.length && !this.clearingCols.length) return;
    const dropR = new Set(this.clearingRows);
    const dropC = new Set(this.clearingCols);
    for (let y = 0; y < SIZE; y += 1) {
      for (let x = 0; x < SIZE; x += 1) {
        if (dropR.has(y) || dropC.has(x)) this.board[y]![x] = 0;
      }
    }
    this.settle();
    this.clearingRows = [];
    this.clearingCols = [];
    this.clearAcc = 0;
  }

  private settle() {
    for (let i = 0; i < SIZE * 2; i += 1) {
      const down = this.compactDown();
      const right = this.compactRight();
      if (!down && !right) break;
    }
  }

  private compactDown() {
    let moved = false;
    for (let x = 0; x < SIZE; x += 1) {
      const packed: number[] = [];
      for (let y = 0; y < SIZE; y += 1) {
        const v = this.board[y]![x]!;
        if (v) packed.push(v);
      }
      const pad = SIZE - packed.length;
      for (let y = 0; y < SIZE; y += 1) {
        const v = y < pad ? 0 : packed[y - pad]!;
        if (this.board[y]![x] !== v) moved = true;
        this.board[y]![x] = v;
      }
    }
    return moved;
  }

  private compactRight() {
    let moved = false;
    for (let y = 0; y < SIZE; y += 1) {
      const packed: number[] = [];
      for (let x = 0; x < SIZE; x += 1) {
        const v = this.board[y]![x]!;
        if (v) packed.push(v);
      }
      const pad = SIZE - packed.length;
      for (let x = 0; x < SIZE; x += 1) {
        const v = x < pad ? 0 : packed[x - pad]!;
        if (this.board[y]![x] !== v) moved = true;
        this.board[y]![x] = v;
      }
    }
    return moved;
  }

  private burst(rows: number[], cols: number[]) {
    if (this.reducedMotion) return;
    const seen = new Set<string>();
    const add = (x: number, y: number) => {
      const key = `${x},${y}`;
      if (seen.has(key)) return;
      seen.add(key);
      const color = this.board[y]![x] ?? 1;
      this.particles.push({
        x: x + 0.5,
        y: y + 0.5,
        vx: (Math.random() - 0.5) * 8,
        vy: -2 - Math.random() * 4,
        life: 0.45 + Math.random() * 0.25,
        max: 0.7,
        color,
      });
    };
    for (const y of rows) {
      for (let x = 0; x < SIZE; x += 1) add(x, y);
    }
    for (const x of cols) {
      for (let y = 0; y < SIZE; y += 1) add(x, y);
    }
  }

  private updateParticles(dt: number) {
    const next: Particle[] = [];
    for (const p of this.particles) {
      p.life -= dt;
      if (p.life <= 0) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 14 * dt;
      next.push(p);
    }
    this.particles = next;
  }

  private spawn() {
    this.fillQueue();
    const type = this.next.shift();
    if (!type) return;
    const axis = this.nextAxis;
    this.nextAxis = axis === "down" ? "right" : "down";
    const piece = this.makePiece(type, axis);
    this.active = piece;
    this.incoming = axis;
    this.lockAcc = 0;
    this.lockResets = 0;
    this.fallAcc = 0;
    if (!this.fits(type, piece.x, piece.y, piece.rot)) {
      this.cornerOut();
      return;
    }
    this.refreshGhost();
    this.emitHud();
  }

  private makePiece(type: PieceId, axis: Axis): Active {
    const pos = spawnPos(type, axis);
    return { type, x: pos.x, y: pos.y, rot: 0, axis };
  }

  private fillQueue() {
    while (this.next.length < 7) {
      if (!this.bag.length) this.bag = shuffleBag();
      const next = this.bag.shift();
      if (next) this.next.push(next);
    }
  }

  private fits(type: PieceId, x: number, y: number, rot: number) {
    for (const [cx, cy] of cellsOf(type, rot)) {
      const px = x + cx;
      const py = y + cy;
      if (px < 0 || px >= SIZE || py < 0 || py >= SIZE) return false;
      if (this.board[py]![px] !== 0) return false;
    }
    return true;
  }

  private refreshGhost() {
    const p = this.active;
    if (!p) {
      this.ghostX = 0;
      this.ghostY = 0;
      return;
    }
    const [gdx, gdy] = gravity(p.axis);
    let gx = p.x;
    let gy = p.y;
    while (this.fits(p.type, gx + gdx, gy + gdy, p.rot)) {
      gx += gdx;
      gy += gdy;
    }
    this.ghostX = gx;
    this.ghostY = gy;
  }

  private cornerFilled() {
    return (this.board[0]?.[0] ?? 0) > 0;
  }

  private cornerOut() {
    if (this.ended) return;
    this.ended = true;
    this.phase = "over";
    this.message = "Cornered";
    this.sfx("over");
    this.trauma = 0.7;
    this.emitHud();
    this.finish();
  }

  private win() {
    if (this.ended) return;
    this.ended = true;
    this.phase = "won";
    this.message = "Forty lines";
    this.sfx("win");
    this.emitHud();
    this.finish();
  }

  private finish() {
    this.onOver({
      gameId: "block-drop",
      modeId: this.modeId,
      score: this.score,
      lines: this.lines,
      level: this.level,
      durationMs: this.timeMs,
    });
  }

  private emitHud() {
    this.onHud(this.getHud());
  }
}

export const TICK = STEP;
export { SIZE };
