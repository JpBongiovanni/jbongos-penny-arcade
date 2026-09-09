import { createFileRoute, Link } from "@tanstack/react-router";
import { getGame } from "@/arcade/registry";
import { GameShell } from "@/components/arcade/GameShell";

export const Route = createFileRoute("/game/$id")({
  component: GamePage,
});

function GamePage() {
  const { id } = Route.useParams();
  const game = getGame(id);
  if (!game) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="font-display text-sm uppercase tracking-[0.2em] text-muted">Empty bay</p>
        <h1 className="font-display text-3xl uppercase tracking-[0.08em]">No cabinet here</h1>
        <Link to="/" className="text-sm text-accent hover:underline">
          Back to the floor
        </Link>
      </main>
    );
  }
  return <GameShell game={game} />;
}
