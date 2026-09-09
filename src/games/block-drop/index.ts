import type { GameHandle, GameMount } from "@/arcade/types";
import { getSettings } from "@/arcade/settings";
import { BlockDropEngine, TICK } from "./engine";
import { BlockDropView } from "./view";

const NO_EDGE = {
  left: false,
  right: false,
  softDrop: false,
  hardDrop: false,
  rotateCw: false,
  rotateCcw: false,
  hold: false,
  pause: false,
  confirm: false,
};

export const mount: GameMount = (_root, ctx) => {
  const view = new BlockDropView(ctx.canvas);
  const engine = new BlockDropEngine(
    ctx.input,
    ctx.onHud,
    ctx.onGameOver,
    (name) => ctx.audio.play(name),
  );
  engine.modeId = ctx.modeId;

  let raf = 0;
  let last = performance.now();
  let acc = 0;
  let running = true;

  const loop = (now: number) => {
    if (!running) return;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const actions = ctx.input.poll();
    acc += dt;
    let first = true;
    while (acc >= TICK) {
      engine.step(TICK, first ? actions : { held: actions.held, pressed: NO_EDGE, released: NO_EDGE });
      first = false;
      acc -= TICK;
    }
    view.draw(engine, getSettings().shake);
    raf = requestAnimationFrame(loop);
  };

  const ro = new ResizeObserver(() => view.resize());
  ro.observe(ctx.canvas.parentElement ?? ctx.canvas);
  view.resize();
  raf = requestAnimationFrame(loop);

  const handle: GameHandle = {
    start: (modeId) => {
      ctx.audio.unlock();
      ctx.audio.startBgm();
      engine.start(modeId);
    },
    pause: () => engine.pause(),
    resume: () => engine.resume(),
    destroy: () => {
      running = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      ctx.audio.stopBgm();
    },
    isPaused: () => engine.isPaused(),
    getHud: () => engine.getHud(),
  };

  return handle;
};
