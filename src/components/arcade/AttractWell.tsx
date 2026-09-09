import { useEffect, useRef } from "react";
import {
  SHAPES,
  SIZE,
  cellValue,
  colorOf,
  filledDiags,
  isDownLocked,
  isRightLocked,
  shuffleBag,
  spawnPos,
  type Axis,
  type PieceId,
} from "@/games/block-drop/pieces";

export function AttractWell({ live }: { live: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let last = performance.now();
    const reduced =
      typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const board = Array.from({ length: SIZE }, () => Array<number>(SIZE).fill(0));
    let bag = shuffleBag();
    let axis: Axis = "down";
    let piece: { type: PieceId; x: number; y: number; rot: number; axis: Axis } | null = null;
    let drop = 0;

    const cells = (type: PieceId) => SHAPES[type][0]!;

    const fits = (x: number, y: number, type: PieceId) => {
      for (const [cx, cy] of cells(type)) {
        const px = x + cx;
        const py = y + cy;
        if (px < 0 || px >= SIZE || py < 0 || py >= SIZE) return false;
        if (board[py]![px]) return false;
      }
      return true;
    };

    const spawn = () => {
      if (!bag.length) bag = shuffleBag();
      const type = bag.shift()!;
      const pos = spawnPos(type, axis);
      piece = { type, ...pos, rot: 0, axis };
      axis = axis === "down" ? "right" : "down";
      if (!fits(pos.x, pos.y, type)) {
        for (let y = 0; y < SIZE; y += 1) board[y] = Array<number>(SIZE).fill(0);
      }
    };
    spawn();

    const compactDown = () => {
      for (let x = 0; x < SIZE; x += 1) {
        let write = SIZE - 1;
        for (let y = SIZE - 1; y >= 0; y -= 1) {
          const v = board[y]![x]!;
          if (isRightLocked(v)) {
            write = y - 1;
            continue;
          }
          if (isDownLocked(v)) {
            if (write < 0) continue;
            if (y !== write) {
              board[write]![x] = v;
              board[y]![x] = 0;
            }
            write -= 1;
          }
        }
      }
    };

    const compactRight = () => {
      for (let y = 0; y < SIZE; y += 1) {
        let write = SIZE - 1;
        for (let x = SIZE - 1; x >= 0; x -= 1) {
          const v = board[y]![x]!;
          if (isDownLocked(v)) {
            write = x - 1;
            continue;
          }
          if (isRightLocked(v)) {
            if (write < 0) continue;
            if (x !== write) {
              board[y]![write] = v;
              board[y]![x] = 0;
            }
            write -= 1;
          }
        }
      }
    };

    const resolve = () => {
      for (let n = 0; n < SIZE; n += 1) {
        const hits = filledDiags(board);
        if (!hits.length) break;
        for (const hit of hits) {
          for (const [x, y] of hit.cells) board[y]![x] = 0;
        }
        compactDown();
        compactRight();
      }
    };

    const draw = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = "#070706";
      ctx.fillRect(0, 0, w, h);
      const cell = Math.min(w / SIZE, h / SIZE);
      const ox = (w - cell * SIZE) / 2;
      const oy = (h - cell * SIZE) / 2;

      const paint = (x: number, y: number, color: string) => {
        const px = ox + x * cell;
        const py = oy + y * cell;
        ctx.fillStyle = color;
        ctx.fillRect(px + 1, py + 1, cell - 2, cell - 2);
      };

      for (let y = 0; y < SIZE; y += 1) {
        for (let x = 0; x < SIZE; x += 1) {
          const v = board[y]![x]!;
          if (v) paint(x, y, colorOf(v));
        }
      }
      ctx.strokeStyle = "rgba(196,92,74,0.7)";
      ctx.lineWidth = Math.max(1, cell * 0.08);
      ctx.strokeRect(ox + cell * 0.12, oy + cell * 0.12, cell * 0.76, cell * 0.76);
      if (piece && live) {
        const color = colorOf(cellValue(piece.type, piece.axis));
        for (const [cx, cy] of cells(piece.type)) {
          paint(piece.x + cx, piece.y + cy, color);
        }
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (live && !reduced && piece) {
        drop += dt;
        if (drop > 0.38) {
          drop = 0;
          const dx = piece.axis === "down" ? 0 : 1;
          const dy = piece.axis === "down" ? 1 : 0;
          if (fits(piece.x + dx, piece.y + dy, piece.type)) {
            piece.x += dx;
            piece.y += dy;
          } else {
            for (const [cx, cy] of cells(piece.type)) {
              const y = piece.y + cy;
              const x = piece.x + cx;
              if (y >= 0 && y < SIZE && x >= 0 && x < SIZE) board[y]![x] = cellValue(piece.type, piece.axis);
            }
            resolve();
            if (board[0]![0]) {
              for (let y = 0; y < SIZE; y += 1) board[y] = Array<number>(SIZE).fill(0);
            }
            spawn();
          }
        }
      }
      draw();
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [live]);

  return <canvas ref={ref} className="h-full w-full" aria-hidden />;
}
