import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArcadeAuth } from "@/components/arcade/ArcadeAuth";
import { PadStatus } from "@/components/arcade/PadStatus";
import { APP } from "@/arcade/config";
import { cn } from "@/lib/utils";

export function ArcadeBar({
  compact,
  leading,
  children,
}: {
  compact?: boolean;
  leading?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="arcade-banner">
      <div
        className={cn(
          "arcade-banner-inner mx-auto flex max-w-6xl flex-col gap-4 px-4 sm:px-6",
          compact ? "py-3" : "py-6 sm:py-8",
        )}
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            {leading}
            <Link to="/" className="min-w-0" aria-label={APP.name}>
              {compact ? (
                <p className="font-display truncate text-lg uppercase tracking-[0.12em] sm:text-xl">
                  <span className="arcade-banner-mark">J Bongo's</span>{" "}
                  <span className="arcade-banner-name">Penny Arcade</span>
                </p>
              ) : (
                <h1 className="font-display text-3xl uppercase leading-[0.92] tracking-[0.08em] sm:text-5xl lg:text-6xl">
                  <span className="arcade-banner-mark">J Bongo's</span>
                  <br />
                  <span className="arcade-banner-name">Penny Arcade</span>
                </h1>
              )}
            </Link>
          </div>
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <PadStatus compact={compact} />
            <ArcadeAuth compact={compact} />
          </div>
        </div>
        {children}
      </div>
    </header>
  );
}
