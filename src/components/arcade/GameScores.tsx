import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { listCloudScores, type PlayerScore } from "@/arcade/player";
import { getScores } from "@/arcade/scores";
import { getSession } from "@/arcade/session";
import type { GameDef, ScoreEntry } from "@/arcade/types";
import { useArcadePlayer } from "@/components/arcade/PlayerProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function formatTime(ms: number) {
  const t = Math.max(0, Math.floor(ms));
  const m = Math.floor(t / 60000);
  const s = Math.floor((t % 60000) / 1000);
  const c = Math.floor((t % 1000) / 10);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(c).padStart(2, "0")}`;
}

function toEntry(row: PlayerScore): ScoreEntry {
  return { ...row, local: false };
}

export function GameScores({ game }: { game: GameDef }) {
  const { user, userPending, player } = useArcadePlayer();
  const [modeId, setModeId] = useState(game.modes[0]?.id ?? "");
  const [cloud, setCloud] = useState<ScoreEntry[]>([]);
  const [local, setLocal] = useState<ScoreEntry[]>([]);
  const [name, setName] = useState("");

  useEffect(() => {
    setLocal(getScores().list(game.id, modeId));
    setName(getSession().get().displayName);
    let live = true;
    void listCloudScores({ data: { gameId: game.id, modeId } })
      .then((rows) => {
        if (live) setCloud(rows.map(toEntry));
      })
      .catch(() => {
        if (live) setCloud([]);
      });
    return () => {
      live = false;
    };
  }, [game.id, modeId]);

  return (
    <div className="mx-auto w-full max-w-xl space-y-6">
      {userPending ? (
        <div className="h-11 w-full animate-pulse rounded-sm bg-elevated" aria-hidden />
      ) : user ? (
        <p className="text-sm text-muted">
          Signed-in runs post as <span className="text-foreground">{player?.displayName ?? user.displayName}</span>.
          Change that name on your{" "}
          <Link to="/profile" className="text-accent hover:underline">
            profile
          </Link>
          .
        </p>
      ) : (
        <div className="space-y-2">
          <Label htmlFor="player-name">Playing as</Label>
          <div className="flex gap-2">
            <Input
              id="player-name"
              value={name}
              maxLength={18}
              onChange={(e) => setName(e.target.value)}
              onBlur={() => {
                getSession().setDisplayName(name);
                setLocal(getScores().list(game.id, modeId));
              }}
            />
            <Button
              variant="outline"
              onClick={() => {
                getSession().setDisplayName(name);
                setLocal(getScores().list(game.id, modeId));
              }}
            >
              Save
            </Button>
          </div>
          <p className="text-xs text-subtle">Guest name for this browser. Sign in to keep scores on your profile.</p>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {game.modes.map((mode) => (
          <Button
            key={mode.id}
            size="sm"
            variant={mode.id === modeId ? "default" : "outline"}
            onClick={() => setModeId(mode.id)}
          >
            {mode.title}
          </Button>
        ))}
      </div>

      <ScoreList title="Signed-in board" rows={cloud} modeId={modeId} empty="No signed-in scores for this mode yet." />
      <ScoreList title="This browser" rows={local} modeId={modeId} empty="No local scores for this mode yet." />
    </div>
  );
}

function ScoreList({
  title,
  rows,
  modeId,
  empty,
}: {
  title: string;
  rows: ScoreEntry[];
  modeId: string;
  empty: string;
}) {
  return (
    <section className="space-y-3">
      <h3 className="font-display text-sm uppercase tracking-widest text-muted">{title}</h3>
      {rows.length === 0 ? (
        <p className="rounded-xl bg-surface px-4 py-8 text-center text-sm text-muted shadow-[var(--shadow-border)]">
          {empty}
        </p>
      ) : (
        <ol className="divide-y divide-border overflow-hidden rounded-xl bg-surface shadow-[var(--shadow-border)]">
          {rows.map((row, i) => (
            <li key={row.id} className="flex items-center gap-4 px-4 py-3">
              <span className="w-6 font-display text-sm tabular-nums text-subtle">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-foreground">{row.name}</p>
                <p className="text-xs text-subtle">
                  {row.lines} lines · L{row.level}
                </p>
              </div>
              <p className="font-display text-sm tabular-nums text-accent">
                {modeId === "sprint" && row.lines >= 40
                  ? formatTime(row.durationMs)
                  : row.score.toLocaleString()}
              </p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
