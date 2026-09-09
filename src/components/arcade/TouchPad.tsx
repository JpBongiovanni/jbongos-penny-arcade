import type { PointerEvent, ReactNode } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronsDown,
  ChevronsRight,
  RotateCcw,
  RotateCw,
  Square,
} from "lucide-react";
import type { ActionName, InputService } from "@/arcade/input";
import { cn } from "@/lib/utils";

function bind(input: InputService, action: ActionName) {
  return {
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      input.setVirtual(action, true);
    },
    onPointerUp: (e: PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      input.setVirtual(action, false);
    },
    onPointerCancel: () => {
      input.setVirtual(action, false);
    },
  };
}

function PadBtn({
  input,
  action,
  label,
  children,
  className,
}: {
  input: InputService;
  action: ActionName;
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      className={cn(
        "flex h-12 min-w-12 items-center justify-center rounded-md bg-elevated text-foreground shadow-[var(--shadow-border)] select-none touch-none",
        "active:bg-cabinet",
        className,
      )}
      {...bind(input, action)}
    >
      {children}
    </button>
  );
}

export function TouchPad({
  input,
  incoming = "down",
}: {
  input: InputService;
  incoming?: "down" | "right";
}) {
  const fromLeft = incoming === "right";
  return (
    <div className="mt-2 grid grid-cols-3 gap-2 p-1 sm:hidden">
      <PadBtn input={input} action="hold" label="Hold">
        <Square className="size-4" />
      </PadBtn>
      <PadBtn input={input} action="rotateCcw" label="Rotate left">
        <RotateCcw className="size-4" />
      </PadBtn>
      <PadBtn input={input} action="rotateCw" label="Rotate right">
        <RotateCw className="size-4" />
      </PadBtn>
      {fromLeft ? (
        <>
          <PadBtn input={input} action="left" label="Move up">
            <ArrowUp className="size-4" />
          </PadBtn>
          <PadBtn input={input} action="rotateCw" label="Rotate">
            <RotateCw className="size-4" />
          </PadBtn>
          <PadBtn input={input} action="right" label="Move down">
            <ArrowDown className="size-4" />
          </PadBtn>
        </>
      ) : (
        <>
          <PadBtn input={input} action="left" label="Left">
            <ArrowLeft className="size-4" />
          </PadBtn>
          <PadBtn input={input} action="rotateCw" label="Rotate">
            <RotateCw className="size-4" />
          </PadBtn>
          <PadBtn input={input} action="right" label="Right">
            <ArrowRight className="size-4" />
          </PadBtn>
        </>
      )}
      <PadBtn input={input} action="hardDrop" label="Hard drop" className="col-span-3">
        {fromLeft ? <ChevronsRight className="size-4" /> : <ChevronsDown className="size-4" />}
      </PadBtn>
    </div>
  );
}
