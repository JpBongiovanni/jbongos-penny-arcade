import { getSettings } from "./settings";

type Tone = OscillatorType;

type Beep = {
  freq: number;
  dur: number;
  type?: Tone;
  gain?: number;
  delay?: number;
  slide?: number;
};

/**
 * Web Audio mixer. Defaults are procedural beeps so a cabinet never ships silent.
 * Admin may replace named slots (lock, line, bgm) with uploaded buffers.
 */
export class AudioService {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfx: GainNode | null = null;
  private music: GainNode | null = null;
  private muted = false;
  private overrides = new Map<string, AudioBuffer>();
  private bgm: AudioBufferSourceNode | null = null;
  private arpId = 0;
  private unlocked = false;

  constructor() {
    this.muted = getSettings().muted;
  }

  unlock() {
    this.ensure();
    if (this.ctx && this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    this.unlocked = true;
  }

  isMuted() {
    return this.muted;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.master) {
      this.ramp(this.master.gain, muted ? 0 : 0.72);
    }
  }

  async setOverride(slotId: string, blob: Blob | null) {
    if (!blob) {
      this.overrides.delete(slotId);
      if (slotId === "bgm") this.stopBgm();
      return;
    }
    this.ensure();
    if (!this.ctx) return;
    const buf = await blob.arrayBuffer();
    const decoded = await this.ctx.decodeAudioData(buf.slice(0));
    this.overrides.set(slotId, decoded);
  }

  play(name: string) {
    if (this.muted) return;
    this.ensure();
    const override = this.overrides.get(name);
    if (override) {
      this.fireBuffer(override, false);
      return;
    }
    const seq = DEFAULT_SFX[name];
    if (seq) {
      for (const beep of seq) this.tone(beep);
    }
  }

  startBgm() {
    if (this.muted) return;
    this.ensure();
    this.stopBgm();
    const override = this.overrides.get("bgm");
    if (override) {
      this.fireBuffer(override, true);
      return;
    }
    this.loopArpeggio();
  }

  stopBgm() {
    if (this.arpId) {
      window.clearInterval(this.arpId);
      this.arpId = 0;
    }
    try {
      this.bgm?.stop();
    } catch {
      /* already stopped */
    }
    this.bgm?.disconnect();
    this.bgm = null;
  }

  destroy() {
    this.stopBgm();
    this.overrides.clear();
  }

  private ensure() {
    if (typeof window === "undefined") return;
    if (this.ctx) return;
    const Ctx =
      window.AudioContext ||
      (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx({ latencyHint: "interactive" });
    this.master = this.ctx.createGain();
    this.sfx = this.ctx.createGain();
    this.music = this.ctx.createGain();
    this.sfx.gain.value = 0.9;
    this.music.gain.value = 0.22;
    this.master.gain.value = this.muted ? 0 : 0.72;
    this.sfx.connect(this.master);
    this.music.connect(this.master);
    this.master.connect(this.ctx.destination);
    document.addEventListener("visibilitychange", () => {
      if (!this.ctx) return;
      if (document.hidden) void this.ctx.suspend();
      else if (this.unlocked) void this.ctx.resume();
    });
  }

  private fireBuffer(buffer: AudioBuffer, loop: boolean) {
    if (!this.ctx || !this.sfx || !this.music) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = loop;
    src.connect(loop ? this.music : this.sfx);
    src.start();
    if (loop) this.bgm = src;
    else src.onended = () => src.disconnect();
  }

  private tone(beep: Beep) {
    if (!this.ctx || !this.sfx) return;
    const t0 = this.ctx.currentTime + (beep.delay ?? 0);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = beep.type ?? "square";
    osc.frequency.setValueAtTime(beep.freq, t0);
    if (beep.slide) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, beep.slide), t0 + beep.dur);
    }
    const peak = beep.gain ?? 0.06;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + beep.dur);
    osc.connect(g);
    g.connect(this.sfx);
    osc.start(t0);
    osc.stop(t0 + beep.dur + 0.02);
    osc.onended = () => {
      osc.disconnect();
      g.disconnect();
    };
  }

  private ramp(param: AudioParam, value: number) {
    if (!this.ctx) return;
    param.setTargetAtTime(value, this.ctx.currentTime, 0.04);
  }

  private loopArpeggio() {
    const notes = [196, 247, 294, 392, 294, 247];
    let i = 0;
    const tick = () => {
      if (this.muted) return;
      this.tone({
        freq: notes[i % notes.length] ?? 196,
        dur: 0.16,
        type: "triangle",
        gain: 0.025,
      });
      i += 1;
    };
    tick();
    this.arpId = window.setInterval(tick, 280);
  }
}

const DEFAULT_SFX: Record<string, Beep[]> = {
  move: [{ freq: 420, dur: 0.04, type: "square", gain: 0.03 }],
  rotate: [{ freq: 660, dur: 0.05, type: "square", gain: 0.04 }],
  hold: [{ freq: 300, dur: 0.08, type: "triangle", gain: 0.05, slide: 180 }],
  lock: [{ freq: 140, dur: 0.09, type: "square", gain: 0.07, slide: 70 }],
  line: [
    { freq: 520, dur: 0.08, type: "square", gain: 0.06 },
    { freq: 780, dur: 0.1, type: "square", gain: 0.05, delay: 0.05 },
  ],
  tetris: [
    { freq: 392, dur: 0.1, type: "square", gain: 0.07 },
    { freq: 523, dur: 0.1, type: "square", gain: 0.07, delay: 0.08 },
    { freq: 659, dur: 0.12, type: "square", gain: 0.07, delay: 0.16 },
    { freq: 784, dur: 0.18, type: "square", gain: 0.08, delay: 0.26 },
  ],
  drop: [{ freq: 220, dur: 0.06, type: "square", gain: 0.05, slide: 90 }],
  "fall-down": [
    { freq: 196, dur: 0.07, type: "square", gain: 0.034, slide: 98 },
    { freq: 110, dur: 0.05, type: "square", gain: 0.022, delay: 0.03 },
  ],
  "fall-right": [
    { freq: 660, dur: 0.05, type: "sine", gain: 0.032, slide: 990 },
    { freq: 880, dur: 0.06, type: "triangle", gain: 0.024, delay: 0.028 },
  ],
  "spawn-down": [
    { freq: 164, dur: 0.08, type: "square", gain: 0.042 },
    { freq: 123, dur: 0.09, type: "square", gain: 0.03, delay: 0.055 },
  ],
  "spawn-right": [
    { freq: 494, dur: 0.06, type: "sine", gain: 0.042 },
    { freq: 740, dur: 0.08, type: "triangle", gain: 0.034, delay: 0.05 },
  ],
  "drop-down": [
    { freq: 150, dur: 0.09, type: "square", gain: 0.062, slide: 55 },
    { freq: 80, dur: 0.07, type: "square", gain: 0.04, delay: 0.04 },
  ],
  "drop-right": [
    { freq: 720, dur: 0.07, type: "sine", gain: 0.05, slide: 1240 },
    { freq: 1080, dur: 0.08, type: "triangle", gain: 0.032, delay: 0.035 },
  ],
  over: [
    { freq: 220, dur: 0.18, type: "sawtooth", gain: 0.06, slide: 90 },
    { freq: 110, dur: 0.28, type: "square", gain: 0.05, delay: 0.12 },
  ],
  win: [
    { freq: 523, dur: 0.12, type: "triangle", gain: 0.06 },
    { freq: 659, dur: 0.12, type: "triangle", gain: 0.06, delay: 0.1 },
    { freq: 784, dur: 0.2, type: "triangle", gain: 0.07, delay: 0.2 },
  ],
  pause: [{ freq: 480, dur: 0.07, type: "triangle", gain: 0.04 }],
};

let singleton: AudioService | null = null;

export function getAudio(): AudioService {
  singleton ??= new AudioService();
  return singleton;
}
