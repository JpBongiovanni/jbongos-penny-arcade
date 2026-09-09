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

export type PlayAxis = "down" | "right";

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

const SHARED_KEYS: Record<string, ActionName> = {
  Space: "hardDrop",
  KeyD: "rotateCcw",
  KeyF: "rotateCw",
  KeyC: "hold",
  ShiftLeft: "hold",
  ShiftRight: "hold",
  Escape: "pause",
  KeyP: "pause",
  Enter: "confirm",
  KeyK: "confirm",
};

/** From the top: ←→ shift, D/F rotate, Space slam. */
const KEY_BINDINGS_DOWN: Record<string, ActionName> = {
  ...SHARED_KEYS,
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
};

/**
 * From the left: ↑↓ shift, D/F rotate, Space slam.
 * Arrows never drop.
 */
const KEY_BINDINGS_RIGHT: Record<string, ActionName> = {
  ...SHARED_KEYS,
  ArrowUp: "left",
  KeyW: "left",
  ArrowDown: "right",
  KeyS: "right",
};

const GAME_KEYS = new Set([...Object.keys(KEY_BINDINGS_DOWN), ...Object.keys(KEY_BINDINGS_RIGHT)]);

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
  private playAxis: PlayAxis = "down";
  private last: ActionState = {
    held: emptyFlags(),
    pressed: emptyFlags(),
    released: emptyFlags(),
  };
  private lastKeyEvent: KeyboardEvent | null = null;
  private padCount = 0;
  private padLabel = "";
  private padListeners = new Set<() => void>();
  private padWatchId = 0;

  readonly dasMs = INPUT_DEFAULTS.dasMs;
  readonly arrMs = INPUT_DEFAULTS.arrMs;
  readonly bufferMs = INPUT_DEFAULTS.bufferMs;

  getPadCount() {
    return this.padCount;
  }

  getPadLabel() {
    return this.padLabel;
  }

  onPadChange(cb: () => void) {
    this.ensurePadWatch();
    this.padListeners.add(cb);
    return () => {
      this.padListeners.delete(cb);
    };
  }

  private ensurePadWatch() {
    if (typeof window === "undefined" || this.padWatchId) return;
    window.addEventListener("gamepadconnected", this.onPadEvent);
    window.addEventListener("gamepaddisconnected", this.onPadEvent);
    this.refreshPadCount();
    this.padWatchId = window.setInterval(() => this.refreshPadCount(), 400);
  }

  private onPadEvent = () => {
    this.refreshPadCount();
  };

  private refreshPadCount() {
    if (typeof navigator === "undefined" || !navigator.getGamepads) return;
    const pads = [...navigator.getGamepads()].filter((p): p is Gamepad => Boolean(p));
    const n = pads.length;
    const raw = pads[0]?.id ?? "";
    const name = raw.replace(/\s+\(.*\)$/, "").trim();
    if (n === this.padCount && name === this.padLabel) return;
    this.padCount = n;
    this.padLabel = name;
    for (const cb of this.padListeners) cb();
  }

  attach(_target: HTMLElement) {
    if (this.attached) this.detach();
    this.attached = true;
    this.ensurePadWatch();
    window.addEventListener("keydown", this.onKeyDown, true);
    window.addEventListener("keyup", this.onKeyUp, true);
    document.addEventListener("keydown", this.onKeyDown, true);
    document.addEventListener("keyup", this.onKeyUp, true);
    window.addEventListener("blur", this.onBlur);
    document.addEventListener("visibilitychange", this.onVis);
  }

  detach() {
    window.removeEventListener("keydown", this.onKeyDown, true);
    window.removeEventListener("keyup", this.onKeyUp, true);
    document.removeEventListener("keydown", this.onKeyDown, true);
    document.removeEventListener("keyup", this.onKeyUp, true);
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

  /**
   * Remap arrows/WASD to the active gravity. Held keys that change meaning
   * must not fire a fresh `pressed` edge (avoids slamming a new left-entry
   * piece because Right was still held from the previous one).
   */
  setPlayAxis(axis: PlayAxis) {
    if (this.playAxis === axis) return;
    this.playAxis = axis;
    this.keyEdges.clear();
    this.prevHeld = this.heldFromDevices();
  }

  setVirtual(action: ActionName, down: boolean) {
    const n = (this.virtual.get(action) ?? 0) + (down ? 1 : -1);
    if (n <= 0) this.virtual.delete(action);
    else this.virtual.set(action, n);
    if (down) this.keyEdges.add(`virt:${action}`);
  }

  /** QA / controls probe: hold these key codes until the next call. */
  injectKeys(codes: string[]) {
    this.keys.clear();
    this.keyEdges.clear();
    for (const code of codes) {
      this.keys.add(code);
      this.keyEdges.add(code);
    }
  }

  poll(): ActionState {
    const held = this.heldFromDevices();
    const pressed = emptyFlags();
    const released = emptyFlags();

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

  private bindings() {
    return this.playAxis === "right" ? KEY_BINDINGS_RIGHT : KEY_BINDINGS_DOWN;
  }

  private heldFromDevices(): Record<ActionName, boolean> {
    const held = emptyFlags();
    if (!this.enabled) return held;
    const bind = this.bindings();
    for (const code of this.keys) {
      const action = bind[code];
      if (action) held[action] = true;
    }
    for (const code of this.keyEdges) {
      if (code.startsWith("virt:")) {
        held[code.slice(5) as ActionName] = true;
      } else {
        const action = bind[code];
        if (action) held[action] = true;
      }
    }
    for (const action of this.virtual.keys()) held[action] = true;
    this.readGamepad(held);
    this.refreshPadCount();
    return held;
  }

  private readGamepad(held: Record<ActionName, boolean>) {
    if (typeof navigator === "undefined" || !navigator.getGamepads) return;
    const pads = navigator.getGamepads();
    const fromLeft = this.playAxis === "right";
    for (const pad of pads) {
      if (!pad) continue;
      const buttons = pad.buttons;
      const axes = pad.axes;
      const stick = radialDeadzone(axes[0] ?? 0, axes[1] ?? 0, INPUT_DEFAULTS.stickDeadzone);
      if (fromLeft) {
        if (Boolean(buttons[12]?.pressed) || stick.y < -0.45) held.left = true;
        if (Boolean(buttons[13]?.pressed) || stick.y > 0.45) held.right = true;
      } else {
        if (Boolean(buttons[14]?.pressed) || stick.x < -0.45) held.left = true;
        if (Boolean(buttons[15]?.pressed) || stick.x > 0.45) held.right = true;
      }
      if (Boolean(buttons[7]?.pressed)) held.hardDrop = true;
      if (Boolean(buttons[0]?.pressed) || Boolean(buttons[5]?.pressed)) held.rotateCw = true;
      if (Boolean(buttons[1]?.pressed) || Boolean(buttons[4]?.pressed)) held.rotateCcw = true;
      if (Boolean(buttons[2]?.pressed) || Boolean(buttons[3]?.pressed)) held.hold = true;
      if (Boolean(buttons[9]?.pressed) || Boolean(buttons[8]?.pressed)) held.pause = true;
      if (Boolean(buttons[0]?.pressed) || Boolean(buttons[9]?.pressed)) held.confirm = true;
    }
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (this.lastKeyEvent === e) return;
    this.lastKeyEvent = e;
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
