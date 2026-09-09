import { Gamepad2 } from "lucide-react";
import { AdService, type AdRenderModel } from "@/arcade/ads";
import { APP } from "@/arcade/config";
import { GAMES } from "@/arcade/registry";
import { AdSlot } from "@/components/arcade/AdSlot";
import { ArcadeAuth } from "@/components/arcade/ArcadeAuth";
import { CabinetCard } from "@/components/arcade/CabinetCard";
import { useArcadePlayer } from "@/components/arcade/PlayerProvider";
import type { GameDef } from "@/arcade/types";

type FloorItem =
  | { kind: "game"; game: GameDef }
  | { kind: "ad"; slot: AdRenderModel };

function buildFloor(): FloorItem[] {
  const items: FloorItem[] = [];
  const native = AdService.slots("home-grid");
  GAMES.forEach((game, index) => {
    items.push({ kind: "game", game });
    if (index === 0 && native[0]) items.push({ kind: "ad", slot: native[0] });
  });
  return items;
}

export function ArcadeFloor() {
  const { user, userPending, player, toggleFav } = useArcadePlayer();
  const top = AdService.slots("home-top");
  const rail = AdService.slots("home-rail");
  const items = buildFloor();
  const playingAs = player?.displayName ?? (userPending || user ? "…" : "Guest");

  return (
    <div className="min-h-dvh">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="font-display text-[11px] uppercase tracking-[0.32em] text-accent">{APP.owner}</p>
              <h1 className="mt-2 font-display text-4xl uppercase leading-[0.9] tracking-[0.06em] text-foreground sm:text-6xl">
                Penny
                <br />
                Arcade
              </h1>
            </div>
            <ArcadeAuth />
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <p className="max-w-md text-sm leading-6 text-muted">
              Local cabinets. Keyboard, touch, or a pad. Sign in to keep a username, favorite machines, and high scores.
            </p>
            <p className="flex items-center gap-2 text-sm text-muted">
              <Gamepad2 className="size-4 text-accent" strokeWidth={1.75} />
              <span>
                Playing as <span className="text-foreground">{playingAs}</span>
              </span>
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        {top.map((slot) => (
          <AdSlot key={slot.id} slot={slot} className="mb-6" />
        ))}

        <div className="flex gap-6">
          <div className="min-w-0 flex-1">
            <div className="mb-4 flex items-baseline justify-between gap-3">
              <h2 className="font-display text-sm uppercase tracking-[0.2em] text-muted">Floor</h2>
              <p className="text-xs text-subtle">{GAMES.length} cabinets</p>
            </div>
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {items.map((item) => (
                <li key={item.kind === "game" ? item.game.id : item.slot.id} className="flex">
                  {item.kind === "game" ? (
                    <CabinetCard
                      game={item.game}
                      favorited={player?.favorites.includes(item.game.id)}
                      onToggleFavorite={user ? () => void toggleFav(item.game.id) : undefined}
                    />
                  ) : (
                    <AdSlot slot={item.slot} className="w-full" />
                  )}
                </li>
              ))}
            </ul>
          </div>
          <div className="hidden w-40 shrink-0 lg:block">
            {rail.map((slot) => (
              <AdSlot key={slot.id} slot={slot} className="sticky top-6" />
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
