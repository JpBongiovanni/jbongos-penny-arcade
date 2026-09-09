import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { tabsFor } from "@/arcade/registry";
import { getSettings, setLastMode } from "@/arcade/settings";
import type { GameDef } from "@/arcade/types";
import { ArcadeAuth } from "@/components/arcade/ArcadeAuth";
import { GameAdmin } from "@/components/arcade/GameAdmin";
import { GameModes } from "@/components/arcade/GameModes";
import { GamePlay } from "@/components/arcade/GamePlay";
import { GameScores } from "@/components/arcade/GameScores";
import { cn } from "@/lib/utils";

export function GameShell({ game }: { game: GameDef }) {
  const tabs = tabsFor(game);
  const [tab, setTab] = useState(tabs[0]?.id ?? "play");
  const [modeId, setModeId] = useState(game.modes[0]?.id ?? "marathon");

  useEffect(() => {
    const stored = getSettings().lastModes[game.id];
    if (stored && game.modes.some((m) => m.id === stored)) setModeId(stored);
  }, [game.id, game.modes]);

  const selectMode = (id: string) => {
    setModeId(id);
    setLastMode(game.id, id);
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-sm text-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="Back to floor"
            >
              <ArrowLeft className="size-4" />
            </Link>
            <div className="min-w-0 flex-1">
              <p className="font-display text-[10px] uppercase tracking-[0.24em] text-subtle">{game.yearLabel}</p>
              <h1 className="font-display truncate text-2xl uppercase tracking-[0.08em]">{game.title}</h1>
            </div>
            <ArcadeAuth compact />
          </div>
          <nav aria-label="Cabinet" className="-mx-1 flex gap-1 overflow-x-auto">
            {tabs.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={cn(
                  "h-11 shrink-0 rounded-sm px-4 text-sm transition-colors duration-150",
                  tab === item.id ? "bg-elevated text-foreground" : "text-muted hover:text-foreground",
                )}
              >
                {item.title}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl min-h-0 flex-1 flex-col px-4 py-4 sm:px-6">
        {game.status !== "live" && tab === "play" ? (
          <div className="flex flex-1 items-center justify-center rounded-xl bg-surface p-8 text-center shadow-[var(--shadow-border)]">
            <div>
              <p className="font-display text-sm uppercase tracking-[0.2em] text-muted">Dark cabinet</p>
              <p className="mt-3 max-w-sm text-sm text-subtle">{game.tagline}</p>
            </div>
          </div>
        ) : null}

        {game.status === "live" && (
          <div className={cn("flex min-h-0 flex-1 flex-col", tab !== "play" && "hidden")}>
            <GamePlay game={game} modeId={modeId} active={tab === "play"} />
          </div>
        )}

        {tab === "modes" && <GameModes game={game} modeId={modeId} onSelect={selectMode} />}
        {tab === "scores" && <GameScores game={game} />}
        {tab === "admin" && <GameAdmin game={game} />}
      </main>
    </div>
  );
}
