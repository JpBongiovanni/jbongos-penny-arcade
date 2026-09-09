import type { GameDef } from "@/arcade/types";
import { cn } from "@/lib/utils";

export function GameModes({
  game,
  modeId,
  onSelect,
}: {
  game: GameDef;
  modeId: string;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="mx-auto w-full max-w-xl space-y-4">
      <p className="text-sm text-muted">Choose a rule set. It applies the next time you start.</p>
      <ul className="space-y-3">
        {game.modes.map((mode) => {
          const selected = mode.id === modeId;
          return (
            <li key={mode.id}>
              <button
                type="button"
                onClick={() => onSelect(mode.id)}
                className={cn(
                  "w-full rounded-xl bg-surface p-4 text-left shadow-[var(--shadow-border)] transition-[box-shadow] duration-150",
                  selected && "shadow-[var(--shadow-border-hover)] ring-1 ring-accent",
                )}
              >
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-display text-lg uppercase tracking-[0.12em]">{mode.title}</h3>
                  {selected && (
                    <span className="text-[10px] font-medium uppercase tracking-[0.16em] text-accent">Selected</span>
                  )}
                </div>
                <p className="mt-2 text-sm leading-6 text-muted">{mode.blurb}</p>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
