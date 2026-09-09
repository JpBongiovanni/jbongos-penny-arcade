import { createFileRoute } from "@tanstack/react-router";
import { ArcadeFloor } from "@/components/arcade/ArcadeFloor";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  return <ArcadeFloor />;
}
