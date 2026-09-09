import type { GameHandle, GameMount } from "@/arcade/types";
import { getSettings } from "@/arcade/settings";
import { BlockDropEngine } from "./engine";
import { BlockDropView } from "./view";

type BlockDropProbe = {
  getPos: () => ReturnType<BlockDropEngine["debugState"]>;
  setKeys: (codes: string[]) => void;
  getAxis: () => "down" | "right";
};

declare global {
  interface Window {
    __blockDropTest?: BlockDropProbe;
    __controlsTest?: { setKeys: (codes: string[]) => void };
  }
}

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
  let running = true;

  const probe: BlockDropProbe = {
    getPos: () => engine.debugState(),
    setKeys: (codes) => ctx.input.injectKeys(codes),
    getAxis: () => engine.controlAxis(),
  };
  window.__blockDropTest = probe;
  window.__controlsTest = { setKeys: probe.setKeys };

  const loop = (now: number) => {
    if (!running) return;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    ctx.input.setPlayAxis(engine.controlAxis());
    const actions = ctx.input.poll();
    engine.step(dt, actions);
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
      if (window.__blockDropTest === probe) delete window.__blockDropTest;
      if (window.__controlsTest?.setKeys === probe.setKeys) delete window.__controlsTest;
    },
    isPaused: () => engine.isPaused(),
    getHud: () => engine.getHud(),
  };

  return handle;
};
