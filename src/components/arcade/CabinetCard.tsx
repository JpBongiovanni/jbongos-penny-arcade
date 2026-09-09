import { Link } from "@tanstack/react-router";
import { Heart } from "lucide-react";
import { AttractWell } from "@/components/arcade/AttractWell";
import type { GameDef } from "@/arcade/types";
import { cn } from "@/lib/utils";

export function CabinetCard({
  game,
  favorited,
  onToggleFavorite,
}: {
  game: GameDef;
  favorited?: boolean;
  onToggleFavorite?: () => void;
}) {
  const live = game.status === "live";
  const inner = (
    <article
      className={cn(
        "group flex h-full flex-col rounded-xl bg-cabinet p-2 shadow-[var(--shadow-border)] transition-[box-shadow,transform] duration-200 ease-out",
        live && "hover:shadow-[var(--shadow-border-hover)] hover:-translate-y-0.5",
        !live && "opacity-80",
      )}
      style={{ ["--cab" as string]: game.cabinetAccent }}
    >
      <div className="rounded-lg bg-elevated px-3 py-2 text-center">
        <p className="font-display text-[10px] uppercase tracking-[0.28em] text-subtle">{game.yearLabel}</p>
        <h2 className="font-display text-lg uppercase tracking-[0.12em] text-foreground sm:text-xl">{game.title}</h2>
      </div>

      <div className="relative mt-2 aspect-[4/5] overflow-hidden rounded-md crt-glass">
        <AttractWell live={live} />
        {!live && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/55">
            <p className="font-display text-xs uppercase tracking-[0.22em] text-muted">Coming soon</p>
          </div>
        )}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-1/3 bg-gradient-to-b from-scan to-transparent" />
      </div>

      <div className="mt-2 flex items-center justify-between gap-3 px-2 py-2">
        <div className="flex gap-1.5" aria-hidden>
          <span className="size-2.5 rounded-full bg-well shadow-[inset_0_1px_1px_rgb(255_255_255_/_0.12)]" />
          <span className="size-2.5 rounded-full bg-well" />
          <span className="size-2.5 rounded-full" style={{ background: "var(--cab)" }} />
        </div>
        <span
          className={cn(
            "rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.16em]",
            live ? "bg-accent text-accent-foreground" : "bg-elevated text-muted",
          )}
        >
          {live ? "Open" : "Dark"}
        </span>
      </div>
      <p className="px-2 pb-2 text-sm leading-5 text-muted">{game.tagline}</p>
    </article>
  );

  return (
    <div className="relative h-full w-full">
      {live ? (
        <Link
          to="/game/$id"
          params={{ id: game.id }}
          className="block h-full w-full rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {inner}
        </Link>
      ) : (
        <div className="h-full w-full" aria-disabled>
          {inner}
        </div>
      )}
      {onToggleFavorite && (
        <button
          type="button"
          aria-label={favorited ? `Unfavorite ${game.title}` : `Favorite ${game.title}`}
          aria-pressed={favorited}
          className="absolute top-3 right-3 z-10 inline-flex size-11 items-center justify-center rounded-sm bg-background/80 text-muted hover:text-accent"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onToggleFavorite();
          }}
        >
          <Heart className={cn("size-4", favorited && "fill-accent text-accent")} strokeWidth={1.75} />
        </button>
      )}
    </div>
  );
}
