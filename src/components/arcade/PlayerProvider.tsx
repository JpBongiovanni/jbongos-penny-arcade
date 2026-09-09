import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  loadPlayer,
  toggleFavorite,
  updateDisplayName,
  type PlayerState,
} from "@/arcade/player";
import { useCurrentUserState, type AppUser } from "@/lib/auth/use-current-user";

type ArcadePlayerValue = {
  user: AppUser | null;
  userPending: boolean;
  player: PlayerState | null;
  playerPending: boolean;
  refresh: () => Promise<void>;
  setDisplayName: (name: string) => Promise<string>;
  toggleFav: (gameId: string) => Promise<void>;
};

const ArcadePlayerContext = createContext<ArcadePlayerValue | null>(null);

export function PlayerProvider({ children }: { children: ReactNode }) {
  const { user, isPending } = useCurrentUserState();
  const [player, setPlayer] = useState<PlayerState | null>(null);
  const [playerPending, setPlayerPending] = useState(false);

  const refresh = useCallback(async () => {
    if (!user) {
      setPlayer(null);
      setPlayerPending(false);
      return;
    }
    setPlayerPending(true);
    try {
      setPlayer(await loadPlayer());
    } catch {
      setPlayer(null);
    } finally {
      setPlayerPending(false);
    }
  }, [user]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const setDisplayName = useCallback(async (name: string) => {
    const next = await updateDisplayName({ data: name });
    setPlayer((current) => (current ? { ...current, displayName: next } : current));
    return next;
  }, []);

  const toggleFav = useCallback(
    async (gameId: string) => {
      setPlayer((current) => {
        if (!current) return current;
        const has = current.favorites.includes(gameId);
        return {
          ...current,
          favorites: has ? current.favorites.filter((id) => id !== gameId) : [...current.favorites, gameId],
        };
      });
      try {
        const favorites = await toggleFavorite({ data: gameId });
        setPlayer((current) => (current ? { ...current, favorites } : current));
      } catch {
        await refresh();
      }
    },
    [refresh],
  );

  const value = useMemo(
    () => ({
      user,
      userPending: isPending,
      player,
      playerPending,
      refresh,
      setDisplayName,
      toggleFav,
    }),
    [user, isPending, player, playerPending, refresh, setDisplayName, toggleFav],
  );

  return <ArcadePlayerContext.Provider value={value}>{children}</ArcadePlayerContext.Provider>;
}

export function useArcadePlayer() {
  const ctx = useContext(ArcadePlayerContext);
  if (!ctx) throw new Error("useArcadePlayer must be used within PlayerProvider");
  return ctx;
}
