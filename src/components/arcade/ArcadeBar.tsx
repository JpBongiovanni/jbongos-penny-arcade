import { Link } from "@tanstack/react-router";
import { ArcadeAuth } from "@/components/arcade/ArcadeAuth";
import { APP } from "@/arcade/config";
import { cn } from "@/lib/utils";

export function ArcadeBar({ compact }: { compact?: boolean }) {
  return (
    <header className="border-b border-border">
      <div
        className={cn(
          "mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 sm:px-6",
          compact ? "py-3" : "py-4",
        )}
      >
        <Link to="/" className="min-w-0">
          <p className="font-display text-[10px] uppercase tracking-widest text-accent">{APP.owner}</p>
          <p className="font-display truncate text-lg uppercase tracking-wide text-foreground">Penny Arcade</p>
        </Link>
        <ArcadeAuth />
      </div>
    </header>
  );
}
