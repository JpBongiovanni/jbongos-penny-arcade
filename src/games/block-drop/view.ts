import { MIN_DIAG, SIZE, antiCells, cellValue, cellsOf, colorOf, mainCells, type PieceId } from "./pieces";
import type { BlockDropEngine } from "./engine";

function shade(hex: string, amt: number) {
  const n = hex.replace("#", "").slice(0, 6);
  const r = Math.max(0, Math.min(255, parseInt(n.slice(0, 2), 16) + amt));
  const g = Math.max(0, Math.min(255, parseInt(n.slice(2, 4), 16) + amt));
  const b = Math.max(0, Math.min(255, parseInt(n.slice(4, 6), 16) + amt));
  return `rgb(${r},${g},${b})`;
}

export class BlockDropView {
  private dpr = 1;
  private cell = 24;
  private ox = 0;
  private oy = 0;

  constructor(private canvas: HTMLCanvasElement) {}

  resize() {
    const parent = this.canvas.parentElement;
    const cssW = parent?.clientWidth ?? 320;
    const cssH = parent?.clientHeight ?? 320;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.max(1, Math.floor(cssW * this.dpr));
    this.canvas.height = Math.max(1, Math.floor(cssH * this.dpr));
    this.canvas.style.width = `${cssW}px`;
    this.canvas.style.height = `${cssH}px`;
    const pad = 14;
    this.cell = Math.max(8, Math.floor(Math.min((cssW - pad * 2) / SIZE, (cssH - pad * 2) / SIZE)));
    this.ox = Math.floor((cssW - this.cell * SIZE) / 2);
    this.oy = Math.floor((cssH - this.cell * SIZE) / 2);
  }

  draw(engine: BlockDropEngine, shakeOn: boolean) {
    const ctx = this.canvas.getContext("2d");
    if (!ctx) return;
    const { dpr, cell, ox, oy } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const w = this.canvas.width / dpr;
    const h = this.canvas.height / dpr;
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = "#070706";
    ctx.fillRect(0, 0, w, h);

    const snap = engine.snapshot();
    const shake = shakeOn ? snap.trauma * snap.trauma : 0;
    const sx = shake ? (Math.random() - 0.5) * 10 * shake : 0;
    const sy = shake ? (Math.random() - 0.5) * 8 * shake : 0;
    ctx.save();
    ctx.translate(sx, sy);

    const well = cell * SIZE;
    ctx.fillStyle = "#0b0b0a";
    ctx.fillRect(ox - 3, oy - 3, well + 6, well + 6);
    ctx.strokeStyle = "rgba(236,232,225,0.12)";
    ctx.lineWidth = 2;
    ctx.strokeRect(ox - 3.5, oy - 3.5, well + 7, well + 7);

    const incoming = snap.active?.axis ?? snap.incoming;
    ctx.strokeStyle = incoming === "down" ? "rgba(126,200,196,0.55)" : "rgba(196,150,110,0.55)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    if (incoming === "down") {
      ctx.moveTo(ox, oy - 1);
      ctx.lineTo(ox + well, oy - 1);
    } else {
      ctx.moveTo(ox - 1, oy);
      ctx.lineTo(ox - 1, oy + well);
    }
    ctx.stroke();

    ctx.save();
    ctx.beginPath();
    ctx.rect(ox, oy, well, well);
    ctx.clip();

    for (let y = 0; y < SIZE; y += 1) {
      for (let x = 0; x < SIZE; x += 1) {
        if ((x + y) % 2 === 0) {
          ctx.fillStyle = "rgba(255,255,255,0.015)";
          ctx.fillRect(ox + x * cell, oy + y * cell, cell, cell);
        }
      }
    }

    this.drawDiagGuides(ctx);

    ctx.strokeStyle = "rgba(196,92,74,0.55)";
    ctx.lineWidth = Math.max(1, cell * 0.08);
    ctx.strokeRect(ox + cell * 0.12, oy + cell * 0.12, cell * 0.76, cell * 0.76);

    const flashing = new Set((snap.clearingCells ?? []).map(([x, y]) => `${x},${y}`));
    for (let y = 0; y < SIZE; y += 1) {
      for (let x = 0; x < SIZE; x += 1) {
        const v = snap.board[y]![x] ?? 0;
        if (!v) continue;
        this.block(ctx, x, y, v, flashing.has(`${x},${y}`) ? 1 : 0);
      }
    }

    if (snap.active) {
      const p = snap.active;
      const colorIndex = cellValue(p.type as PieceId, p.axis ?? "down");
      const color = colorOf(colorIndex);
      if (snap.ghostX !== p.x || snap.ghostY !== p.y) {
        for (const [cx, cy] of cellsOf(p.type as PieceId, p.rot)) {
          this.ghost(ctx, snap.ghostX + cx, snap.ghostY + cy, color);
        }
      }
      for (const [cx, cy] of cellsOf(p.type as PieceId, p.rot)) {
        this.block(ctx, p.x + cx, p.y + cy, colorIndex, 0);
      }
    }

    for (const p of snap.particles) {
      const alpha = Math.max(0, p.life / p.max);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = colorOf(p.color);
      const s = cell * 0.28;
      ctx.fillRect(ox + p.x * cell - s / 2, oy + p.y * cell - s / 2, s, s);
      ctx.globalAlpha = 1;
    }

    ctx.restore();

    if (snap.flash > 0) {
      ctx.fillStyle = `rgba(236,232,225,${0.08 * snap.flash})`;
      ctx.fillRect(ox, oy, well, well);
    }

    if (snap.message && (snap.phase === "clearing" || snap.flash > 0)) {
      ctx.save();
      ctx.font = `600 ${Math.max(16, Math.floor(cell * 0.72))}px Oswald, ui-sans-serif, system-ui`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(12,11,10,0.72)";
      ctx.fillStyle = "#ece8e1";
      ctx.strokeText(snap.message, ox + well / 2, oy + well / 2);
      ctx.fillText(snap.message, ox + well / 2, oy + well / 2);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawDiagGuides(ctx: CanvasRenderingContext2D) {
    const { cell, ox, oy } = this;
    const stroke = (cells: Array<[number, number]>, color: string, strong: boolean) => {
      if (cells.length < MIN_DIAG) return;
      const a = cells[0]!;
      const b = cells[cells.length - 1]!;
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.globalAlpha = strong ? 0.22 : 0.06;
      ctx.lineWidth = strong ? 1.5 : 1;
      ctx.moveTo(ox + (a[0] + 0.5) * cell, oy + (a[1] + 0.5) * cell);
      ctx.lineTo(ox + (b[0] + 0.5) * cell, oy + (b[1] + 0.5) * cell);
      ctx.stroke();
      ctx.globalAlpha = 1;
    };
    for (let k = -(SIZE - 1); k <= SIZE - 1; k += 1) {
      const cells = mainCells(k);
      stroke(cells, "rgb(58,167,255)", cells.length === SIZE);
    }
    for (let s = 0; s <= 2 * (SIZE - 1); s += 1) {
      const cells = antiCells(s);
      stroke(cells, "rgb(255,122,46)", cells.length === SIZE);
    }
  }

  private block(ctx: CanvasRenderingContext2D, x: number, y: number, colorIndex: number, flash: number) {
    const { cell, ox, oy } = this;
    const inset = Math.max(1, Math.floor(cell * 0.08));
    const px = ox + x * cell;
    const py = oy + y * cell;
    const pastel = colorIndex > 7;
    let color = colorOf(colorIndex);
    if (flash) color = "#ece8e1";
    ctx.fillStyle = pastel ? shade(color, 22) : shade(color, -40);
    ctx.fillRect(px, py, cell, cell);
    ctx.fillStyle = color;
    ctx.fillRect(px + inset, py + inset, cell - inset * 2, cell - inset * 2);
    if (pastel) {
      ctx.fillStyle = "rgba(255,255,255,0.42)";
      ctx.fillRect(px + inset, py + inset, cell - inset * 2, Math.max(1, inset + 1));
      ctx.fillStyle = "rgba(255,255,255,0.12)";
      ctx.fillRect(px + inset, py + inset, Math.max(1, inset), cell - inset * 2);
    } else {
      ctx.fillStyle = "rgba(255,255,255,0.22)";
      ctx.fillRect(px + inset, py + inset, cell - inset * 2, Math.max(1, inset));
      ctx.fillStyle = "rgba(0,0,0,0.28)";
      ctx.fillRect(px + inset, py + cell - inset * 2, cell - inset * 2, Math.max(1, inset));
    }
  }

  private ghost(ctx: CanvasRenderingContext2D, x: number, y: number, color: string) {
    const { cell, ox, oy } = this;
    const inset = Math.max(1, Math.floor(cell * 0.12));
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.4;
    ctx.lineWidth = Math.max(1, cell * 0.08);
    ctx.strokeRect(ox + x * cell + inset, oy + y * cell + inset, cell - inset * 2, cell - inset * 2);
    ctx.globalAlpha = 1;
  }
}
