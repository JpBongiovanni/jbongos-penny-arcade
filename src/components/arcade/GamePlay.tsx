import { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, Volume2, VolumeX } from "lucide-react";
import { getAssets } from "@/arcade/assets";
import { getAudio } from "@/arcade/audio";
import { getInput } from "@/arcade/input";
import { submitCloudScore } from "@/arcade/player";
import { getScores } from "@/arcade/scores";
import { getSession } from "@/arcade/session";
import { getSettings, patchSettings } from "@/arcade/settings";
import type { GameDef, GameHandle, GameHud, ScoreDraft } from "@/arcade/types";
import { useArcadePlayer } from "@/components/arcade/PlayerProvider";
import { Button } from "@/components/ui/button";
import { MiniPiece } from "@/components/arcade/MiniPiece";
import { PadStatus } from "@/components/arcade/PadStatus";
import { TouchPad } from "@/components/arcade/TouchPad";
import { cn } from "@/lib/utils";

const EMPTY_HUD: GameHud = {
  score: 0,
  lines: 0,
  level: 1,
  phase: "ready",
  hold: null,
  holdLocked: false,
  next: [],
  timeMs: 0,
  incoming: "down",
};

function formatTime(ms: number) {
  const t = Math.max(0, Math.floor(ms));
  const m = Math.floor(t / 60000);
  const s = Math.floor((t % 60000) / 1000);
  const c = Math.floor((t % 1000) / 10);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(c).padStart(2, "0")}`;
}

export function GamePlay({
  game,
  modeId,
  active,
}: {
  game: GameDef;
  modeId: string;
  active: boolean;
}) {
  const shellRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handleRef = useRef<GameHandle | null>(null);
  const hudRef = useRef<GameHud>(EMPTY_HUD);
  const { user, player, refresh } = useArcadePlayer();
  const signedInRef = useRef(Boolean(user));
  const nameRef = useRef(player?.displayName ?? getSession().get().displayName);
  const refreshRef = useRef(refresh);
  const [hud, setHud] = useState<GameHud>(EMPTY_HUD);
  const [muted, setMuted] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useMemo(() => getInput(), []);
  const audio = useMemo(() => getAudio(), []);
  const mode = game.modes.find((m) => m.id === modeId) ?? game.modes[0];

  signedInRef.current = Boolean(user);
  nameRef.current = player?.displayName ?? getSession().get().displayName;
  refreshRef.current = refresh;

  useEffect(() => {
    setMuted(getSettings().muted);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const root = shellRef.current;
    if (!canvas || !root || !game.load) return;

    let dead = false;
    let handle: GameHandle | null = null;
    input.attach(root);
    audio.unlock();
    root.focus({ preventScroll: true });

    const onHud = (next: GameHud) => {
      const prev = hudRef.current;
      if (
        prev.score === next.score &&
        prev.lines === next.lines &&
        prev.level === next.level &&
        prev.phase === next.phase &&
        prev.hold === next.hold &&
        prev.message === next.message &&
        prev.next.join() === next.next.join() &&
        prev.incoming === next.incoming &&
        Math.floor(prev.timeMs / 120) === Math.floor(next.timeMs / 120)
      ) {
        return;
      }
      hudRef.current = next;
      setHud(next);
    };

    const onGameOver = (draft: ScoreDraft) => {
      getScores().submit({ ...draft, name: nameRef.current });
      if (!signedInRef.current) return;
      void submitCloudScore({
        data: {
          gameId: draft.gameId,
          modeId: draft.modeId,
          score: draft.score,
          lines: draft.lines,
          level: draft.level,
          durationMs: draft.durationMs,
        },
      })
        .then(() => refreshRef.current())
        .catch(() => {});
    };

    void (async () => {
      try {
        const assets = getAssets();
        for (const slot of game.assetSlots) {
          if (slot.kind !== "audio") continue;
          const stored = await assets.get(game.id, slot.id);
          if (stored) await audio.setOverride(slot.id, stored.blob);
        }
        const mod = await game.load!();
        if (dead) return;
        handle = mod.mount(root, {
          gameId: game.id,
          modeId,
          canvas,
          input,
          scores: getScores(),
          session: getSession(),
          assets,
          audio,
          onHud,
          onGameOver,
        });
        handleRef.current = handle;
        setReady(true);
        onHud(handle.getHud());
      } catch (err) {
        setError(err instanceof Error ? err.message : "Cabinet failed to boot.");
      }
    })();

    return () => {
      dead = true;
      handle?.destroy();
      handleRef.current = null;
      input.detach();
      audio.stopBgm();
    };
  }, [audio, game, input, modeId]);

  useEffect(() => {
    input.setEnabled(active);
    const handle = handleRef.current;
    if (!handle) return;
    if (!active && hud.phase === "playing") handle.pause();
  }, [active, hud.phase, input]);

  const start = () => {
    audio.unlock();
    handleRef.current?.start(modeId);
    shellRef.current?.focus();
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    audio.setMuted(next);
    patchSettings({ muted: next });
    if (next) audio.stopBgm();
    else if (hud.phase === "playing") audio.startBgm();
  };

  const overlay =
    hud.phase === "ready" || hud.phase === "paused" || hud.phase === "over" || hud.phase === "won";

  return (
    <div
      ref={shellRef}
      tabIndex={-1}
      className="flex min-h-0 flex-1 flex-col outline-none"
      onPointerDown={() => shellRef.current?.focus()}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-3 lg:flex-row lg:items-stretch">
        <aside className="hidden w-32 shrink-0 flex-col gap-3 lg:flex">
          <Stat label="Hold">
            <MiniPiece type={hud.hold} dim={hud.holdLocked} pastel={hud.incoming === "right"} />
          </Stat>
          <Stat label="Mode">
            <p className="text-sm text-foreground">{mode?.title ?? modeId}</p>
          </Stat>
          <Stat label="Entry">
            <p className="text-sm text-foreground">{hud.incoming === "right" ? "From left · pastel" : "From top"}</p>
          </Stat>
        </aside>

        <div className="flex min-h-0 min-w-0 flex-1 items-center justify-center">
          <div className="relative aspect-square h-[min(58dvh,560px)] max-h-full w-auto max-w-full overflow-hidden rounded-xl crt-glass touch-none sm:h-[min(68dvh,640px)]">
            <canvas ref={canvasRef} className="h-full w-full touch-none" />
            {error && (
              <div className="absolute inset-0 flex items-center justify-center bg-background/80 p-6 text-center text-sm text-muted">
                {error}
              </div>
            )}
            {overlay && !error && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-background/72 px-5 text-center">
                <p className="font-display text-xs uppercase tracking-widest text-accent">
                  {hud.phase === "ready"
                    ? "Ready"
                    : hud.phase === "paused"
                      ? "Paused"
                      : hud.phase === "won"
                        ? "Clear"
                        : "Cornered"}
                </p>
                <h2 className="font-display text-3xl uppercase tracking-wide">
                  {hud.phase === "ready"
                    ? game.title
                    : hud.phase === "won"
                      ? formatTime(hud.timeMs)
                      : hud.phase === "over"
                        ? hud.score.toLocaleString()
                        : "Hold"}
                </h2>
                <p className="max-w-xs text-sm text-muted">
                  {hud.phase === "ready"
                    ? `${mode?.title ?? "Marathon"}. ${mode?.blurb ?? ""} Pieces alternate from the top and the left. Fill a diagonal all the way — no gaps — to clear it. After a clear, top-entry blocks fall down, then left-entry blocks slide right. Don't fill the marked corner.`
                    : hud.message || (hud.phase === "paused" ? "Cabinet paused." : "")}
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  {hud.phase === "paused" ? (
                    <Button onClick={() => handleRef.current?.resume()}>
                      <Play className="size-4" />
                      Resume
                    </Button>
                  ) : (
                    <Button onClick={start} disabled={!ready}>
                      <Play className="size-4 ml-0.5" />
                      {hud.phase === "ready" ? "Start" : "Again"}
                    </Button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        <aside className="flex shrink-0 flex-row gap-3 overflow-x-auto lg:w-36 lg:flex-col">
          <Stat label="Entry" className="lg:hidden">
            <p className="text-sm text-foreground">{hud.incoming === "right" ? "From left · pastel" : "From top"}</p>
          </Stat>
          <Stat label="Score">
            <p className="font-display text-2xl tabular-nums tracking-wide">{hud.score.toLocaleString()}</p>
          </Stat>
          <Stat label="Lines">
            <p className="font-display text-2xl tabular-nums">{hud.lines}</p>
          </Stat>
          <Stat label={modeId === "sprint" ? "Time" : "Level"}>
            <p className="font-display text-2xl tabular-nums">
              {modeId === "sprint" ? formatTime(hud.timeMs) : hud.level}
            </p>
          </Stat>
          <Stat label="Next" className="hidden sm:flex">
            <div className="flex flex-row gap-2 lg:flex-col">
              {hud.next.slice(0, 3).map((id, i) => (
                <MiniPiece
                  key={`${id}-${i}`}
                  type={id}
                  pastel={hud.incoming === "down" ? i % 2 === 0 : i % 2 === 1}
                />
              ))}
            </div>
          </Stat>
        </aside>
      </div>

      <div className="mt-3 flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <PadStatus compact />
          <p className="hidden text-xs text-subtle sm:block">
            {hud.incoming === "right"
              ? "↑↓ move · Space slam · D rotate left · F rotate right · C hold · Esc pause"
              : "←→ move · Space slam · D rotate left · F rotate right · C hold · Esc pause"}
          </p>
        </div>
        <div className="ml-auto flex gap-2">
          <Button variant="ghost" size="icon" onClick={toggleMute} aria-label={muted ? "Unmute" : "Mute"} onMouseDown={(e) => e.preventDefault()}>
            {muted ? <VolumeX /> : <Volume2 />}
          </Button>
          {hud.phase === "playing" || hud.phase === "paused" ? (
            <Button
              variant="outline"
              size="icon"
              onClick={() => (hud.phase === "paused" ? handleRef.current?.resume() : handleRef.current?.pause())}
              onMouseDown={(e) => e.preventDefault()}
              aria-label={hud.phase === "paused" ? "Resume" : "Pause"}
            >
              {hud.phase === "paused" ? <Play /> : <Pause />}
            </Button>
          ) : null}
        </div>
      </div>
      <TouchPad input={input} incoming={hud.incoming} />
    </div>
  );
}

function Stat({
  label,
  children,
  className,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-24 flex-col gap-2 rounded-lg bg-surface p-3 shadow-[var(--shadow-border)]", className)}>
      <p className="font-display text-xs uppercase tracking-widest text-subtle">{label}</p>
      {children}
    </div>
  );
}
