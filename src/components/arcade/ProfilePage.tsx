import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Heart } from "lucide-react";
import { GAMES, getGame } from "@/arcade/registry";
import { ArcadeBar } from "@/components/arcade/ArcadeBar";
import { useArcadePlayer } from "@/components/arcade/PlayerProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RedirectToSignIn } from "@/lib/auth/gates";

function formatTime(ms: number) {
  const t = Math.max(0, Math.floor(ms));
  const m = Math.floor(t / 60000);
  const s = Math.floor((t % 60000) / 1000);
  const c = Math.floor((t % 1000) / 10);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(c).padStart(2, "0")}`;
}

export function ProfilePage() {
  const { user, userPending, player, playerPending, setDisplayName } = useArcadePlayer();
  const [name, setName] = useState("");
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (player?.displayName) setName(player.displayName);
  }, [player?.displayName]);

  if (userPending || (user && playerPending && !player)) {
    return (
      <div className="min-h-dvh">
        <ArcadeBar compact />
        <main className="mx-auto max-w-xl px-4 py-10 text-sm text-muted">Loading profile…</main>
      </div>
    );
  }
  if (!user) return <RedirectToSignIn />;

  const favorites = (player?.favorites ?? []).map((id) => getGame(id)).filter(Boolean);

  return (
    <div className="min-h-dvh">
      <ArcadeBar compact />
      <main className="mx-auto w-full max-w-xl space-y-8 px-4 py-8 sm:px-6">
        <div>
          <p className="font-display text-xs uppercase tracking-widest text-accent">
            {player?.isOwner ? "Floor owner" : "Player"}
          </p>
          <h1 className="mt-2 font-display text-3xl uppercase tracking-wide">Profile</h1>
        </div>

        {error && <p className="text-sm text-danger">{error}</p>}

        <section className="space-y-3">
          <Label htmlFor="username">Username</Label>
          <div className="flex gap-2">
            <Input
              id="username"
              maxLength={18}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setSaved(false);
              }}
            />
            <Button
              variant="outline"
              onClick={async () => {
                try {
                  const next = await setDisplayName(name);
                  setName(next);
                  setSaved(true);
                  setError(null);
                } catch {
                  setError("Could not save username.");
                }
              }}
            >
              Save
            </Button>
          </div>
          {saved && <p className="text-xs text-muted">Saved on this cabinet network.</p>}
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-sm uppercase tracking-widest text-muted">Favorite cabinets</h2>
          {favorites.length === 0 ? (
            <p className="rounded-xl bg-surface px-4 py-6 text-sm text-muted shadow-[var(--shadow-border)]">
              Heart a cabinet on the floor to pin it here.
            </p>
          ) : (
            <ul className="space-y-2">
              {favorites.map((game) =>
                game ? (
                  <li key={game.id}>
                    <Link
                      to="/game/$id"
                      params={{ id: game.id }}
                      className="flex items-center gap-3 rounded-xl bg-surface px-4 py-3 shadow-[var(--shadow-border)] hover:shadow-[var(--shadow-border-hover)]"
                    >
                      <Heart className="size-4 fill-accent text-accent" />
                      <span className="font-display uppercase tracking-wide">{game.title}</span>
                    </Link>
                  </li>
                ) : null,
              )}
            </ul>
          )}
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-sm uppercase tracking-widest text-muted">High scores</h2>
          {!player?.scores.length ? (
            <p className="rounded-xl bg-surface px-4 py-6 text-sm text-muted shadow-[var(--shadow-border)]">
              Play a cabinet while signed in to land a score here.
            </p>
          ) : (
            <ol className="divide-y divide-border overflow-hidden rounded-xl bg-surface shadow-[var(--shadow-border)]">
              {player.scores.map((row) => {
                const game = GAMES.find((g) => g.id === row.gameId);
                return (
                  <li key={row.id} className="flex items-center gap-4 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm text-foreground">{game?.title ?? row.gameId}</p>
                      <p className="text-xs text-subtle">
                        {row.modeId} · {row.lines} lines
                      </p>
                    </div>
                    <p className="font-display text-sm tabular-nums text-accent">
                      {row.modeId === "sprint" && row.lines >= 40
                        ? formatTime(row.durationMs)
                        : row.score.toLocaleString()}
                    </p>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      </main>
    </div>
  );
}
