// software-factory-lint allow comments
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { CodeForm } from "#/blocks/auth-email/components/code-form.tsx";
import { emailVerification } from "#/blocks/auth-email/lib/code-client.ts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "#/blocks/ui/components/card.tsx";

export const Route = createFileRoute("/verify-email")({
  // Set by auth's sign-up and sign-in pages; absent after a reload, and the form then asks.
  loader: ({ location }) => location.state.unverifiedEmail ?? null,
  // No cache: a second sign-up would open on the first one's address.
  gcTime: 0,
  component: VerifyEmail,
});

function VerifyEmail() {
  const email = Route.useLoaderData();
  const router = useRouter();
  const done = () => void router.invalidate().then(() => router.navigate({ to: "/dashboard" }));
  return (
    <main className="mx-auto flex max-w-sm flex-col px-4 py-16">
      <Card>
        <CardHeader>
          <CardTitle>Verify your email</CardTitle>
          <CardDescription>Enter the code we emailed you to finish signing in.</CardDescription>
        </CardHeader>
        <CardContent>
          <CodeForm
            {...(email ? { email } : {})}
            confirmLabel="Verify"
            request={emailVerification.request}
            confirm={emailVerification.confirm}
            onDone={done}
          />
        </CardContent>
      </Card>
    </main>
  );
}
