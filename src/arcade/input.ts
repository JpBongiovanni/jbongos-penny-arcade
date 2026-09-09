import { INPUT_DEFAULTS } from "./config";

export type ActionName =
  | "left"
  | "right"
  | "softDrop"
  | "hardDrop"
  | "rotateCw"
  | "rotateCcw"
  | "hold"
  | "pause"
  | "confirm";

export type ActionState = {
  held: Record<ActionName, boolean>;
  pressed: Record<ActionName, boolean>;
  released: Record<ActionName, boolean>;
};

const ACTIONS: ActionName[] = [
  "left",
  "right",
  "softDrop",
  "hardDrop",
  "rotateCw",
  "rotateCcw",
  "hold",
  "pause",
  "confirm",
];

const KEY_BINDINGS: Record<string, ActionName> = {
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
  ArrowDown: "softDrop",
  KeyS: "softDrop",
  Space: "hardDrop",
  KeyW: "hardDrop",
  ArrowUp: "rotateCw",
  KeyX: "rotateCw",
  KeyZ: "rotateCcw",
  ControlLeft: "rotateCcw",
  ControlRight: "rotateCcw",
  KeyC: "hold",
  ShiftLeft: "hold",
  ShiftRight: "hold",
  Escape: "pause",
  KeyP: "pause",
  Enter: "confirm",
  KeyK: "confirm",
};

const GAME_KEYS = new Set(Object.keys(KEY_BINDINGS));

function emptyFlags(): Record<ActionName, boolean> {
  return {
    left: false,
    right: false,
    softDrop: false,
    hardDrop: false,
    rotateCw: false,
    rotateCcw: false,
    hold: false,
    pause: false,
    confirm: false,
  };
}

function radialDeadzone(x: number, y: number, dz: number) {
  const m = Math.hypot(x, y);
  if (m < dz) return { x: 0, y: 0 };
  const scale = (m - dz) / (1 - dz) / m;
  return { x: x * scale, y: y * scale };
}

/**
 * Keyboard + pointer + gamepad collapsed into named actions.
 * Gameplay must read only ActionState — never raw devices.
 */
export class InputService {
  private keys = new Set<string>();
  private keyEdges = new Set<string>();
  private virtual = new Map<ActionName, number>();
  private prevHeld = emptyFlags();
  private enabled = true;
  private attached = false;
  private last: ActionState = {
    held: emptyFlags(),
    pressed: emptyFlags(),
    released: emptyFlags(),
  };

  readonly dasMs = INPUT_DEFAULTS.dasMs;
  readonly arrMs = INPUT_DEFAULTS.arrMs;
  readonly bufferMs = INPUT_DEFAULTS.bufferMs;

  attach(_target: HTMLElement) {
    if (this.attached) this.detach();
    this.attached = true;
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);
    document.addEventListener("visibilitychange", this.onVis);
  }

  detach() {
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onBlur);
    document.removeEventListener("visibilitychange", this.onVis);
    this.keys.clear();
    this.keyEdges.clear();
    this.virtual.clear();
    this.attached = false;
  }

  setEnabled(on: boolean) {
    this.enabled = on;
    if (!on) {
      this.keys.clear();
      this.keyEdges.clear();
    }
  }

  setVirtual(action: ActionName, down: boolean) {
    const n = (this.virtual.get(action) ?? 0) + (down ? 1 : -1);
    if (n <= 0) this.virtual.delete(action);
    else this.virtual.set(action, n);
    if (down) this.keyEdges.add(`virt:${action}`);
  }

  poll(): ActionState {
    const held = emptyFlags();
    const pressed = emptyFlags();
    const released = emptyFlags();

    if (this.enabled) {
      for (const code of this.keys) {
        const action = KEY_BINDINGS[code];
        if (action) held[action] = true;
      }
      for (const code of this.keyEdges) {
        if (code.startsWith("virt:")) {
          held[code.slice(5) as ActionName] = true;
        } else {
          const action = KEY_BINDINGS[code];
          if (action) held[action] = true;
        }
      }
      for (const action of this.virtual.keys()) held[action] = true;
      this.readGamepad(held);
    }

    for (const action of ACTIONS) {
      pressed[action] = held[action] && !this.prevHeld[action];
      released[action] = !held[action] && this.prevHeld[action];
    }

    this.keyEdges.clear();
    this.prevHeld = { ...held };
    this.last = { held, pressed, released };
    return this.last;
  }

  snapshot(): ActionState {
    return this.last;
  }

  private readGamepad(held: Record<ActionName, boolean>) {
    if (typeof navigator === "undefined" || !navigator.getGamepads) return;
    const pads = navigator.getGamepads();
    for (const pad of pads) {
      if (!pad) continue;
      const buttons = pad.buttons;
      const axes = pad.axes;
      const stick = radialDeadzone(axes[0] ?? 0, axes[1] ?? 0, INPUT_DEFAULTS.stickDeadzone);
      if (Boolean(buttons[14]?.pressed) || stick.x < -0.45) held.left = true;
      if (Boolean(buttons[15]?.pressed) || stick.x > 0.45) held.right = true;
      if (Boolean(buttons[13]?.pressed) || stick.y > 0.55) held.softDrop = true;
      if (Boolean(buttons[12]?.pressed) || stick.y < -0.75) held.hardDrop = true;
      if (Boolean(buttons[0]?.pressed) || Boolean(buttons[5]?.pressed)) held.rotateCw = true;
      if (Boolean(buttons[1]?.pressed) || Boolean(buttons[4]?.pressed)) held.rotateCcw = true;
      if (Boolean(buttons[2]?.pressed) || Boolean(buttons[3]?.pressed)) held.hold = true;
      if (Boolean(buttons[9]?.pressed) || Boolean(buttons[8]?.pressed)) held.pause = true;
      if (Boolean(buttons[0]?.pressed) || Boolean(buttons[9]?.pressed)) held.confirm = true;
    }
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (!this.enabled) return;
    if (e.metaKey || e.altKey) return;
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) {
      return;
    }
    if (!GAME_KEYS.has(e.code)) return;
    if (e.repeat) {
      this.keys.add(e.code);
      e.preventDefault();
      return;
    }
    this.keys.add(e.code);
    this.keyEdges.add(e.code);
    e.preventDefault();
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onBlur = () => {
    this.keys.clear();
    this.keyEdges.clear();
    this.virtual.clear();
  };

  private onVis = () => {
    if (document.hidden) this.onBlur();
  };
}

let singleton: InputService | null = null;

export function getInput(): InputService {
  singleton ??= new InputService();
  return singleton;
}
