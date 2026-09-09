import { Link } from "@tanstack/react-router";
import { User } from "lucide-react";
import { SignedIn, SignedOut, UserButton } from "@/lib/auth/gates";
import { useArcadePlayer } from "@/components/arcade/PlayerProvider";
import { cn } from "@/lib/utils";

export function ArcadeAuth({ compact }: { compact?: boolean }) {
  const { userPending, player } = useArcadePlayer();

  if (userPending) {
    return <div className="h-11 w-28 animate-pulse rounded-sm bg-elevated" aria-hidden />;
  }

  return (
    <div className={cn("arcade-auth flex items-center gap-2 text-sm sm:gap-3")}>
      <SignedOut>
        <Link
          to="/login"
          className="inline-flex h-11 items-center rounded-sm bg-accent px-4 font-medium text-accent-foreground"
        >
          Sign in
        </Link>
      </SignedOut>
      <SignedIn>
        {player?.isOwner && (
          <span className="hidden rounded-full bg-elevated px-2 py-0.5 text-[10px] font-medium uppercase tracking-widest text-accent sm:inline">
            Owner
          </span>
        )}
        <Link
          to="/profile"
          className={cn(
            "inline-flex h-11 items-center text-muted hover:text-foreground",
            compact ? "size-11 justify-center" : "px-1",
          )}
          aria-label="Profile"
        >
          {compact ? <User className="size-4" /> : "Profile"}
        </Link>
        <UserButton />
      </SignedIn>
    </div>
  );
}
