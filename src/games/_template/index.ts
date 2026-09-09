import type { GameHandle, GameMount } from "@/arcade/types";

/**
 * Copy this folder to src/games/<id>, implement mount, then add one row
 * to GAMES in src/arcade/registry.ts. That is the whole install.
 */
export const mount: GameMount = (root, ctx) => {
  const note = document.createElement("p");
  note.textContent = `${ctx.gameId} is a cabinet template. Replace this mount().`;
  note.className = "p-6 text-sm text-muted";
  root.append(note);

  const handle: GameHandle = {
    start: () => {},
    pause: () => {},
    resume: () => {},
    destroy: () => note.remove(),
    isPaused: () => false,
    getHud: () => ({
      score: 0,
      lines: 0,
      level: 1,
      phase: "ready",
      hold: null,
      holdLocked: false,
      next: [],
      timeMs: 0,
    }),
  };
  return handle;
};
