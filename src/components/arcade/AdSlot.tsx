import { Megaphone } from "lucide-react";
import type { AdRenderModel } from "@/arcade/ads";
import { cn } from "@/lib/utils";

const SIZE: Record<AdRenderModel["format"], string> = {
  leaderboard: "min-h-20 w-full",
  skyscraper: "min-h-[420px] w-full",
  native: "min-h-70 w-full flex-1",
};

export function AdSlot({ slot, className }: { slot: AdRenderModel; className?: string }) {
  return (
    <aside
      aria-label={slot.placeholder}
      className={cn(
        "relative flex flex-col items-center justify-center gap-2 overflow-hidden rounded-xl bg-surface px-4 py-5 text-center",
        "shadow-[var(--shadow-border)]",
        SIZE[slot.format],
        className,
      )}
    >
      <div
        className="pointer-events-none absolute inset-2 rounded-lg border border-dashed border-border"
        aria-hidden
      />
      <Megaphone className="size-4 text-subtle" strokeWidth={1.75} />
      <p className="font-display text-xs uppercase tracking-widest text-muted">{slot.placeholder}</p>
      <p className="max-w-[18ch] text-xs leading-5 text-subtle">
        {slot.enabled ? "Network slot" : "Ad network off. This rail stays reserved."}
      </p>
    </aside>
  );
}
