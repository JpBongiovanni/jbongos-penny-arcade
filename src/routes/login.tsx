import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { GROK_PROVIDERS, authEnabled, signIn } from "@/lib/auth/client";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { Button } from "@/components/ui/button";
import { APP } from "@/arcade/config";

export const Route = createFileRoute("/login")({ component: Login });

function Login() {
  const { user, isPending } = useCurrentUserState();
  if (isPending) {
    return <main className="grid min-h-dvh place-items-center p-6 text-sm text-muted">Loading…</main>;
  }
  if (user) return <Navigate to="/" />;

  const providers = [...GROK_PROVIDERS].sort((a, b) => Number(b.idp === "twitter") - Number(a.idp === "twitter"));

  return (
    <main className="grid min-h-dvh place-items-center px-6">
      <div className="w-full max-w-sm space-y-6">
        <div>
          <p className="font-display text-xs uppercase tracking-widest text-accent">{APP.owner}</p>
          <h1 className="mt-2 font-display text-3xl uppercase tracking-wide">Sign in</h1>
          <p className="mt-3 text-sm leading-6 text-muted">
            Sign in with X to play under your name. The first X account to sign in claims this floor as owner.
          </p>
        </div>
        {authEnabled ? (
          <div className="flex flex-col gap-2">
            {providers.map((p) => (
              <Button
                key={p.providerId}
                variant={p.idp === "twitter" ? "default" : "outline"}
                className="w-full"
                onClick={() => signIn(p.providerId, { callbackURL: "/" })}
              >
                Continue with {p.label}
              </Button>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted">Sign-in is disabled.</p>
        )}
        <Link to="/" className="inline-block text-sm text-subtle hover:text-foreground">
          Back to the floor
        </Link>
      </div>
    </main>
  );
}
