import { STORAGE_PREFIX, STORAGE_VERSION } from "./config";

type Envelope<T> = {
  version: number;
  data: T;
};

function key(name: string) {
  return `${STORAGE_PREFIX}:${name}`;
}

export function readJson<T>(name: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key(name));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Envelope<T> | T;
    if (parsed && typeof parsed === "object" && "version" in parsed && "data" in parsed) {
      const env = parsed as Envelope<T>;
      if (env.version !== STORAGE_VERSION) return fallback;
      return env.data ?? fallback;
    }
    return (parsed as T) ?? fallback;
  } catch {
    return fallback;
  }
}

export function writeJson<T>(name: string, data: T): boolean {
  if (typeof window === "undefined") return false;
  try {
    const envelope: Envelope<T> = { version: STORAGE_VERSION, data };
    window.localStorage.setItem(key(name), JSON.stringify(envelope));
    return true;
  } catch {
    return false;
  }
}

export function removeItem(name: string) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(key(name));
  } catch {
    /* ignore quota / private mode */
  }
}
