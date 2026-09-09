import { createFileRoute } from "@tanstack/react-router";
import { ProfilePage } from "@/components/arcade/ProfilePage";

export const Route = createFileRoute("/profile")({ component: ProfilePage });
