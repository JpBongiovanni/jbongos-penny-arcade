import { readJson, writeJson } from "./storage";
import type { SessionIdentity } from "./types";

const KEY = "session";

/** Guest identity on this browser. Signed-in usernames live in profiles. */
function fallbackName() {
  const n = Math.floor(1000 + Math.random() * 9000);
  return `Player ${n}`;
}

function defaultIdentity(): SessionIdentity {
  return {
    displayName: fallbackName(),
    createdAt: Date.now(),
    kind: "local",
  };
}

export class SessionService {
  private identity: SessionIdentity;

  constructor() {
    const stored = readJson<SessionIdentity | null>(KEY, null);
    if (stored && stored.kind === "local" && stored.displayName) {
      this.identity = stored;
    } else {
      this.identity = defaultIdentity();
      writeJson(KEY, this.identity);
    }
  }

  get(): SessionIdentity {
    return this.identity;
  }

  setDisplayName(name: string) {
    const next = name.trim().slice(0, 18) || fallbackName();
    this.identity = { ...this.identity, displayName: next };
    writeJson(KEY, this.identity);
    return this.identity;
  }
}

let singleton: SessionService | null = null;

export function getSession(): SessionService {
  singleton ??= new SessionService();
  return singleton;
}
