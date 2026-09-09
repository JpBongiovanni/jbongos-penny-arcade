import { useSyncExternalStore } from "react";
import { Gamepad2 } from "lucide-react";
import { getInput } from "@/arcade/input";
import { cn } from "@/lib/utils";

function subscribe(cb: () => void) {
  return getInput().onPadChange(cb);
}

function getPadCount() {
  return getInput().getPadCount();
}

function getPadLabel() {
  return getInput().getPadLabel();
}

export function PadStatus({ compact }: { compact?: boolean }) {
  const count = useSyncExternalStore(subscribe, getPadCount, () => 0);
  const label = useSyncExternalStore(subscribe, getPadLabel, () => "");
  const on = count > 0;
  const text = on
    ? compact
      ? count > 1
        ? `${count} pads`
        : "Pad"
      : count > 1
        ? `${count} controllers`
        : "Controller connected"
    : compact
      ? "No pad"
      : "No controller";

  return (
    <span
      className={cn(
        "inline-flex h-11 max-w-[11rem] items-center gap-2 rounded-sm px-2.5 text-xs tracking-wide",
        on ? "text-accent" : "text-subtle",
      )}
      title={on ? (label || "Controller connected") : "Plug in a USB or Bluetooth controller"}
      aria-live="polite"
    >
      <Gamepad2 className="size-4 shrink-0" strokeWidth={1.75} />
      <span className="truncate">{text}</span>
      <span
        className={cn("size-1.5 shrink-0 rounded-full", on ? "bg-accent" : "bg-subtle/50")}
        aria-hidden
      />
    </span>
  );
}
