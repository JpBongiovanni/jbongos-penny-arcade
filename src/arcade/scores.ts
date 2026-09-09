import { SCORE_LIMIT } from "./config";
import { readJson, writeJson } from "./storage";
import { getSession } from "./session";
import type { ScoreDraft, ScoreEntry } from "./types";

const KEY = "scores";

/** Guest high scores on this browser. Signed-in scores also go to the server. */
export class ScoreService {
  list(gameId?: string, modeId?: string): ScoreEntry[] {
    const all = readJson<ScoreEntry[]>(KEY, []);
    return all
      .filter((s) => (gameId ? s.gameId === gameId : true))
      .filter((s) => (modeId ? s.modeId === modeId : true))
      .sort(compare)
      .slice(0, SCORE_LIMIT);
  }

  submit(draft: ScoreDraft): ScoreEntry {
    const entry: ScoreEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      at: Date.now(),
      local: true,
      name: draft.name?.trim() || getSession().get().displayName,
      gameId: draft.gameId,
      modeId: draft.modeId,
      score: draft.score,
      lines: draft.lines,
      level: draft.level,
      durationMs: draft.durationMs,
    };
    const all = readJson<ScoreEntry[]>(KEY, []);
    all.push(entry);
    writeJson(KEY, all);
    return entry;
  }

  clear(gameId?: string) {
    if (!gameId) {
      writeJson(KEY, []);
      return;
    }
    const all = readJson<ScoreEntry[]>(KEY, []).filter((s) => s.gameId !== gameId);
    writeJson(KEY, all);
  }
}

function compare(a: ScoreEntry, b: ScoreEntry) {
  if (a.modeId === "sprint" && b.modeId === "sprint") {
    if (a.lines >= 40 && b.lines >= 40) return a.durationMs - b.durationMs;
    if (a.lines !== b.lines) return b.lines - a.lines;
  }
  if (b.score !== a.score) return b.score - a.score;
  return a.at - b.at;
}

let singleton: ScoreService | null = null;

export function getScores(): ScoreService {
  singleton ??= new ScoreService();
  return singleton;
}
