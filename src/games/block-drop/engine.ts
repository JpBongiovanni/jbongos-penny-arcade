import type { ActionState, InputService } from "@/arcade/input";
import type { GameHud, GamePhase, ScoreDraft } from "@/arcade/types";
import {
  SIZE,
  cellValue,
  cellsOf,
  filledDiags,
  isDownLocked,
  isRightLocked,
  kicksFor,
  shuffleBag,
  spawnPos,
  type Axis,
  type DiagHit,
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
const LOCK_DELAY = 0.28;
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
  clearingCells: Array<[number, number]> = [];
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
  private bufRotateCw = 0;
  private bufRotateCcw = 0;
  private bufHard = 0;
  private bufHold = 0;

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
    this.clearingCells = [];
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
    this.bufRotateCw = 0;
    this.bufRotateCcw = 0;
    this.bufHard = 0;
    this.bufHold = 0;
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
    this.phase = this.clearingCells.length ? "clearing" : "playing";
    this.emitHud();
  }

  isPaused() {
    return this.phase === "paused";
  }

  controlAxis(): Axis {
    return this.active?.axis ?? this.incoming;
  }

  debugState() {
    const p = this.active;
    return {
      size: SIZE,
      axis: this.controlAxis(),
      x: p?.x ?? null,
      y: p?.y ?? null,
      type: p?.type ?? null,
      rot: p?.rot ?? null,
      phase: this.phase,
      ghostX: this.ghostX,
      ghostY: this.ghostY,
    };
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
      clearingCells: this.clearingCells,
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
      if (actions.pressed.confirm || actions.pressed.hardDrop || actions.pressed.rotateCw || actions.pressed.rotateCcw) {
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

    const now = this.timeMs;
    if (actions.pressed.rotateCw) this.bufRotateCw = now + this.input.bufferMs;
    if (actions.pressed.rotateCcw) this.bufRotateCcw = now + this.input.bufferMs;
    if (actions.pressed.hardDrop) this.bufHard = now + this.input.bufferMs;
    if (actions.pressed.hold) this.bufHold = now + this.input.bufferMs;

    this.handleShift(actions, cap);
    if (this.bufRotateCw > now) {
      this.rotate(1);
      this.bufRotateCw = 0;
    }
    if (this.bufRotateCcw > now) {
      this.rotate(-1);
      this.bufRotateCcw = 0;
    }
    if (this.bufHold > now) {
      this.doHold();
      this.bufHold = 0;
    }
    if (this.bufHard > now) {
      this.hardDrop();
      this.bufHard = 0;
    }

    if (!this.active || this.phase !== "playing") {
      this.refreshGhost();
      this.emitHud();
      return;
    }

    const grounded = this.grounded();
    const interval = actions.held.softDrop ? STEP : fallInterval(this.level, this.modeId);
    const [gdx, gdy] = gravity(this.active.axis);
    const fallSfx = this.active.axis === "down" ? "fall-down" : "fall-right";

    if (!grounded) {
      this.fallAcc += cap;
      this.lockAcc = 0;
      while (this.fallAcc >= interval) {
        this.fallAcc -= interval;
        if (!this.tryMove(gdx, gdy)) break;
        this.sfx(fallSfx);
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
    const strafe = (d: number, quiet = false) => {
      const axis = this.active?.axis ?? "down";
      return axis === "down" ? this.tryMove(d, 0, quiet) : this.tryMove(0, d, quiet);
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
    if (this.input.arrMs <= 0) {
      while (strafe(dir, true)) {
        /* ARR 0: ride the wall in one tick */
      }
      return;
    }
    this.arrAcc += dt * 1000;
    while (this.arrAcc >= this.input.arrMs) {
      this.arrAcc -= this.input.arrMs;
      if (!strafe(dir, true)) break;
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
    this.sfx(this.active.axis === "down" ? "drop-down" : "drop-right");
    this.trauma = Math.min(1, this.trauma + 0.18);
    this.lock(true);
  }

  private tryMove(dx: number, dy: number, quiet = false) {
    const p = this.active;
    if (!p) return false;
    if (!this.fits(p.type, p.x + dx, p.y + dy, p.rot)) return false;
    p.x += dx;
    p.y += dy;
    const along = (dx !== 0 && p.axis === "right") || (dy !== 0 && p.axis === "down");
    if (!along && !quiet) this.sfx("move");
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
        this.board[y]![x] = cellValue(p.type, p.axis);
      }
    }
    this.active = null;
    this.holdLocked = false;
    this.lockAcc = 0;
    this.lockResets = 0;
    this.fallAcc = 0;
    if (!hard) this.sfx("lock");
    const hits = filledDiags(this.board);
    if (hits.length) this.beginClear(hits);
    else {
      this.combo = -1;
      if (this.cornerFilled()) this.cornerOut();
      else this.spawn();
    }
  }

  private beginClear(hits: DiagHit[]) {
    const seen = new Set<string>();
    const cells: Array<[number, number]> = [];
    for (const hit of hits) {
      for (const [x, y] of hit.cells) {
        const key = `${x},${y}`;
        if (seen.has(key)) continue;
        seen.add(key);
        cells.push([x, y]);
      }
    }
    this.clearingCells = cells;
    this.phase = "clearing";
    this.clearAcc = 0;
    const n = hits.length;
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
    this.burst(cells);
    const both = hits.some((h) => h.kind === "main") && hits.some((h) => h.kind === "anti");
    this.message = n >= 4
      ? (b2b ? "Back-to-back well" : "Well clear")
      : both
        ? "Cross"
        : n === 3
          ? "Triple"
          : n === 2
            ? "Double"
            : this.combo > 0
              ? `Combo ${this.combo}`
              : "Slash";
    this.emitHud();
  }

  private advanceClear(dt: number) {
    this.clearAcc += dt;
    if (this.clearAcc < CLEAR_TIME) return;
    this.finishClear();
    if (this.phase === "won" || this.phase === "over") return;
    const again = filledDiags(this.board);
    if (again.length) {
      this.beginClear(again);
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
    if (!this.clearingCells.length) return;
    for (const [x, y] of this.clearingCells) {
      if (this.board[y]) this.board[y]![x] = 0;
    }
    this.settle();
    this.clearingCells = [];
    this.clearAcc = 0;
  }

  private settle() {
    for (let i = 0; i < SIZE * 2; i += 1) {
      const down = this.compactDownPieces();
      const right = this.compactRightPieces();
      if (!down && !right) break;
    }
  }

  /** Top-entry (saturated) blocks fall down, sliding around left-entry pieces. */
  private compactDownPieces() {
    let moved = false;
    for (let x = 0; x < SIZE; x += 1) {
      let write = SIZE - 1;
      for (let y = SIZE - 1; y >= 0; y -= 1) {
        const v = this.board[y]![x]!;
        if (isRightLocked(v)) {
          write = y - 1;
          continue;
        }
        if (isDownLocked(v)) {
          if (write < 0) continue;
          if (y !== write) {
            this.board[write]![x] = v;
            this.board[y]![x] = 0;
            moved = true;
          }
          write -= 1;
        }
      }
    }
    return moved;
  }

  /** Left-entry (pastel) blocks slide right, sliding around top-entry pieces. */
  private compactRightPieces() {
    let moved = false;
    for (let y = 0; y < SIZE; y += 1) {
      let write = SIZE - 1;
      for (let x = SIZE - 1; x >= 0; x -= 1) {
        const v = this.board[y]![x]!;
        if (isDownLocked(v)) {
          write = x - 1;
          continue;
        }
        if (isRightLocked(v)) {
          if (write < 0) continue;
          if (x !== write) {
            this.board[y]![write] = v;
            this.board[y]![x] = 0;
            moved = true;
          }
          write -= 1;
        }
      }
    }
    return moved;
  }

  private burst(cells: Array<[number, number]>) {
    if (this.reducedMotion) return;
    for (const [x, y] of cells) {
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
    this.sfx(axis === "down" ? "spawn-down" : "spawn-right");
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
