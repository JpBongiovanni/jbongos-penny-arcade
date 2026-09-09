import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { getAssets, type StoredAsset } from "@/arcade/assets";
import { getScores } from "@/arcade/scores";
import { getSettings, patchSettings } from "@/arcade/settings";
import type { GameDef } from "@/arcade/types";
import { useArcadePlayer } from "@/components/arcade/PlayerProvider";
import { Button } from "@/components/ui/button";
import { SignInGate } from "@/lib/auth/gates";

export function GameAdmin({ game }: { game: GameDef }) {
  const { userPending, player, playerPending } = useArcadePlayer();
  const [meta, setMeta] = useState<Array<Omit<StoredAsset, "blob">>>([]);
  const [shake, setShake] = useState(true);
  const isOwner = Boolean(player?.isOwner);

  useEffect(() => {
    setShake(getSettings().shake);
  }, []);

  useEffect(() => {
    if (!isOwner) return;
    void getAssets()
      .listMeta(game.id)
      .then(setMeta);
  }, [game.id, isOwner]);

  if (userPending) {
    return <p className="mx-auto max-w-sm py-10 text-center text-sm text-muted">Checking owner…</p>;
  }

  return (
    <SignInGate
      fallback={
        <div className="mx-auto w-full max-w-sm space-y-4 text-center">
          <p className="text-sm text-muted">
            Owner tools belong to the first X account that signs in. No PIN on this floor.
          </p>
          <Button asChild className="w-full">
            <Link to="/login">Sign in with X</Link>
          </Button>
        </div>
      }
    >
      {playerPending && !player ? (
        <p className="mx-auto max-w-sm py-10 text-center text-sm text-muted">Checking owner…</p>
      ) : isOwner ? (
        <OwnerTools game={game} meta={meta} setMeta={setMeta} shake={shake} setShake={setShake} />
      ) : (
        <div className="mx-auto w-full max-w-sm space-y-3 text-center">
          <p className="font-display text-sm uppercase tracking-widest text-muted">Locked cabinet</p>
          <p className="text-sm text-subtle">
            {player?.ownerClaimed
              ? "This floor already has an owner. Player accounts cannot open admin."
              : "The first X sign-in claims this floor. This account is not eligible to claim."}
          </p>
        </div>
      )}
    </SignInGate>
  );
}

function OwnerTools({
  game,
  meta,
  setMeta,
  shake,
  setShake,
}: {
  game: GameDef;
  meta: Array<Omit<StoredAsset, "blob">>;
  setMeta: (next: Array<Omit<StoredAsset, "blob">>) => void;
  shake: boolean;
  setShake: (next: boolean) => void;
}) {
  return (
    <div className="mx-auto w-full max-w-xl space-y-8">
      <p className="text-sm text-muted">You own this floor. Replace art and sound on this machine without a rebuild.</p>

      <section className="space-y-3">
        <h3 className="font-display text-sm uppercase tracking-widest text-muted">Assets</h3>
        <ul className="space-y-3">
          {game.assetSlots.map((slot) => {
            const current = meta.find((m) => m.slotId === slot.id);
            return (
              <li
                key={slot.id}
                className="flex flex-col gap-3 rounded-xl bg-surface p-4 shadow-[var(--shadow-border)] sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-foreground">{slot.label}</p>
                  <p className="text-xs text-subtle">{current ? current.name : slot.hint ?? "Default procedural"}</p>
                </div>
                <div className="flex gap-2">
                  <label className="inline-flex h-11 cursor-pointer items-center rounded-sm bg-elevated px-3 text-sm shadow-[var(--shadow-border)]">
                    Replace
                    <input
                      type="file"
                      hidden
                      accept={slot.kind === "image" ? "image/*" : "audio/*"}
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (!file) return;
                        if (file.size > 2_000_000) return;
                        await getAssets().put({
                          gameId: game.id,
                          slotId: slot.id,
                          kind: slot.kind,
                          mime: file.type,
                          name: file.name,
                          blob: file,
                        });
                        setMeta(await getAssets().listMeta(game.id));
                      }}
                    />
                  </label>
                  {current && (
                    <Button
                      variant="outline"
                      onClick={async () => {
                        await getAssets().remove(game.id, slot.id);
                        setMeta(await getAssets().listMeta(game.id));
                      }}
                    >
                      Reset
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="space-y-3">
        <h3 className="font-display text-sm uppercase tracking-widest text-muted">Cabinet</h3>
        <label className="flex items-center justify-between gap-3 rounded-xl bg-surface px-4 py-3 text-sm shadow-[var(--shadow-border)]">
          Screen shake
          <input
            type="checkbox"
            checked={shake}
            onChange={(e) => {
              setShake(e.target.checked);
              patchSettings({ shake: e.target.checked });
            }}
            className="size-4 accent-accent"
          />
        </label>
        <Button variant="outline" onClick={() => getScores().clear(game.id)}>
          Clear local scores on this browser
        </Button>
      </section>
    </div>
  );
}
