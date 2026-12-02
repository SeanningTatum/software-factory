import { createFileRoute, useRouter } from "@tanstack/react-router";
import { ensureSignedIn } from "#/blocks/auth/api/guard.ts";
import { authClient } from "#/blocks/auth/lib/auth-client.ts";
import { Button } from "#/blocks/ui/components/button.tsx";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "#/blocks/ui/components/card.tsx";

export const Route = createFileRoute("/dashboard")({
  beforeLoad: ensureSignedIn,
  component: Dashboard,
});

function Dashboard() {
  const { user } = Route.useRouteContext();
  const router = useRouter();
  const signOut = async () => {
    await authClient.signOut();
    await router.invalidate();
    await router.navigate({ to: "/" });
  };
  return (
    <main className="mx-auto max-w-5xl px-4 py-12">
      <Card>
        <CardHeader>
          <CardTitle>Welcome, {user.name}</CardTitle>
          <CardDescription>Signed in as {user.email}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="outline" onClick={signOut}>
            Sign out
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}
