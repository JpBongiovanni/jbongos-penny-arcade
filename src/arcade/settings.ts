import { readJson, writeJson } from "./storage";

export type ArcadeSettings = {
  muted: boolean;
  shake: boolean;
  lastModes: Record<string, string>;
};

const KEY = "settings";

const DEFAULTS: ArcadeSettings = {
  muted: false,
  shake: true,
  lastModes: {},
};

export function getSettings(): ArcadeSettings {
  const stored = readJson<Partial<ArcadeSettings>>(KEY, {});
  return {
    muted: Boolean(stored.muted),
    shake: stored.shake !== false,
    lastModes: stored.lastModes ?? {},
  };
}

export function patchSettings(patch: Partial<ArcadeSettings>): ArcadeSettings {
  const next = { ...getSettings(), ...patch };
  writeJson(KEY, next);
  return next;
}

export function setLastMode(gameId: string, modeId: string) {
  const settings = getSettings();
  patchSettings({ lastModes: { ...settings.lastModes, [gameId]: modeId } });
}
