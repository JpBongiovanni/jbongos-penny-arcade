import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { GAMES } from "@/arcade/registry";
import { SCORE_LIMIT } from "@/arcade/config";

const CLAIM_PROVIDERS = new Set(["grok-x", "twitter", "grok-gate"]);
const KNOWN_GAMES = new Set(GAMES.map((g) => g.id));

export type PlayerScore = {
  id: string;
  gameId: string;
  modeId: string;
  name: string;
  score: number;
  lines: number;
  level: number;
  durationMs: number;
  at: number;
};

export type PlayerState = {
  userId: string;
  displayName: string;
  isOwner: boolean;
  canClaim: boolean;
  ownerClaimed: boolean;
  favorites: string[];
  scores: PlayerScore[];
};

type ScoreRow = {
  id: string;
  game_id: string;
  mode_id: string;
  score: number;
  lines: number;
  level: number;
  duration_ms: number;
  created_at: string;
  display_name: string;
};

function fallbackName(seed: string) {
  return `Player ${seed.slice(-4).toUpperCase()}`;
}

function normalizeName(raw: string, seed: string) {
  const next = raw.trim().slice(0, 18);
  return next || fallbackName(seed);
}

function mapScores(rows: ScoreRow[]): PlayerScore[] {
  return rows.map((r) => ({
    id: r.id,
    gameId: r.game_id,
    modeId: r.mode_id,
    name: r.display_name,
    score: r.score,
    lines: r.lines,
    level: r.level,
    durationMs: r.duration_ms,
    at: Date.parse(r.created_at) || Date.now(),
  }));
}

function knownMode(gameId: string, modeId: string) {
  const game = GAMES.find((g) => g.id === gameId);
  return Boolean(game?.modes.some((m) => m.id === modeId));
}

export const loadPlayer = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<PlayerState> => {
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const accounts = await sql<{ providerId: string }>`
      select "providerId" as "providerId" from account where "userId" = ${context.userId}
    `;
    const providers = new Set(accounts.map((a) => a.providerId));
    const canClaim = [...providers].some((p) => CLAIM_PROVIDERS.has(p));
    const authUser = await sql<{ name: string }>`
      select name from "user" where id = ${context.userId}
    `;
    const seeded = normalizeName(authUser[0]?.name ?? "", context.userId);

    const existing = await sql<{ display_name: string }>`
      select display_name from profiles where user_id = ${context.userId}
    `;
    if (!existing[0]) {
      await sql`
        insert into profiles (user_id, display_name)
        values (${context.userId}, ${seeded})
        on conflict (user_id) do nothing
      `;
    }

    if (canClaim) {
      await sql`
        insert into arcade_meta (id, owner_user_id, claimed_at)
        values ('floor', ${context.userId}, now())
        on conflict (id) do update
        set owner_user_id = excluded.owner_user_id,
            claimed_at = excluded.claimed_at
        where arcade_meta.owner_user_id is null
      `;
    }

    const profile = await sql<{ display_name: string }>`
      select display_name from profiles where user_id = ${context.userId}
    `;
    const meta = await sql<{ owner_user_id: string | null }>`
      select owner_user_id from arcade_meta where id = 'floor'
    `;
    const favs = await sql<{ game_id: string }>`
      select game_id from favorites where user_id = ${context.userId} order by created_at
    `;
    const rows = await sql<ScoreRow>`
      select s.id, s.game_id, s.mode_id, s.score, s.lines, s.level, s.duration_ms, s.created_at, p.display_name
      from scores s
      join profiles p on p.user_id = s.user_id
      where s.user_id = ${context.userId}
      order by s.created_at desc
      limit 50
    `;

    const ownerId = meta[0]?.owner_user_id ?? null;
    return {
      userId: context.userId,
      displayName: profile[0]?.display_name ?? seeded,
      isOwner: ownerId === context.userId,
      canClaim: canClaim && !ownerId,
      ownerClaimed: Boolean(ownerId),
      favorites: favs.map((f) => f.game_id),
      scores: mapScores(rows),
    };
  });

export const updateDisplayName = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((name: string) => name)
  .handler(async ({ context, data: name }) => {
    const next = normalizeName(name, context.userId);
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    await sql`
      insert into profiles (user_id, display_name)
      values (${context.userId}, ${next})
      on conflict (user_id) do update set display_name = ${next}, updated_at = now()
    `;
    return next;
  });

export const toggleFavorite = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((gameId: string) => gameId)
  .handler(async ({ context, data: gameId }) => {
    if (!KNOWN_GAMES.has(gameId)) return [] as string[];
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const hit = await sql<{ game_id: string }>`
      select game_id from favorites where user_id = ${context.userId} and game_id = ${gameId}
    `;
    if (hit[0]) {
      await sql`delete from favorites where user_id = ${context.userId} and game_id = ${gameId}`;
    } else {
      await sql`insert into favorites (user_id, game_id) values (${context.userId}, ${gameId})`;
    }
    const favs = await sql<{ game_id: string }>`
      select game_id from favorites where user_id = ${context.userId} order by created_at
    `;
    return favs.map((f) => f.game_id);
  });

export const submitCloudScore = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((draft: { gameId: string; modeId: string; score: number; lines: number; level: number; durationMs: number }) => draft)
  .handler(async ({ context, data: draft }) => {
    if (!knownMode(draft.gameId, draft.modeId)) return;
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    await sql`
      insert into profiles (user_id, display_name)
      values (${context.userId}, ${fallbackName(context.userId)})
      on conflict (user_id) do nothing
    `;
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    await sql`
      insert into scores (id, user_id, game_id, mode_id, score, lines, level, duration_ms)
      values (
        ${id},
        ${context.userId},
        ${draft.gameId},
        ${draft.modeId},
        ${Math.floor(draft.score)},
        ${Math.floor(draft.lines)},
        ${Math.floor(draft.level)},
        ${Math.floor(draft.durationMs)}
      )
    `;
  });

export const listCloudScores = createServerFn({ method: "GET" })
  .validator((input: { gameId: string; modeId?: string }) => input)
  .handler(async ({ data }): Promise<PlayerScore[]> => {
    if (!KNOWN_GAMES.has(data.gameId)) return [];
    if (data.modeId && !knownMode(data.gameId, data.modeId)) return [];
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const sprint = data.modeId === "sprint";
    const rows = data.modeId
      ? sprint
        ? await sql<ScoreRow>`
            select s.id, s.game_id, s.mode_id, s.score, s.lines, s.level, s.duration_ms, s.created_at, p.display_name
            from scores s
            join profiles p on p.user_id = s.user_id
            where s.game_id = ${data.gameId} and s.mode_id = ${data.modeId}
            order by (s.lines >= 40) desc, s.duration_ms asc, s.lines desc, s.score desc, s.created_at asc
            limit ${SCORE_LIMIT}
          `
        : await sql<ScoreRow>`
            select s.id, s.game_id, s.mode_id, s.score, s.lines, s.level, s.duration_ms, s.created_at, p.display_name
            from scores s
            join profiles p on p.user_id = s.user_id
            where s.game_id = ${data.gameId} and s.mode_id = ${data.modeId}
            order by s.score desc, s.created_at asc
            limit ${SCORE_LIMIT}
          `
      : await sql<ScoreRow>`
          select s.id, s.game_id, s.mode_id, s.score, s.lines, s.level, s.duration_ms, s.created_at, p.display_name
          from scores s
          join profiles p on p.user_id = s.user_id
          where s.game_id = ${data.gameId}
          order by s.score desc, s.created_at asc
          limit ${SCORE_LIMIT}
        `;
    return mapScores(rows);
  });
