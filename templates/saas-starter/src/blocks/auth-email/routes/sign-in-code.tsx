import { createFileRoute, useRouter } from "@tanstack/react-router";
import { CodeForm } from "#/blocks/auth-email/components/code-form.tsx";
import { codeSignIn } from "#/blocks/auth-email/lib/code-client.ts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "#/blocks/ui/components/card.tsx";

export const Route = createFileRoute("/sign-in-code")({ component: SignInCode });

function SignInCode() {
  const router = useRouter();
  const done = () => void router.invalidate().then(() => router.navigate({ to: "/dashboard" }));
  return (
    <main className="mx-auto flex max-w-sm flex-col px-4 py-16">
      <Card>
        <CardHeader>
          <CardTitle>Sign in with a code</CardTitle>
          <CardDescription>We'll email you a code; no password needed.</CardDescription>
        </CardHeader>
        <CardContent>
          <CodeForm
            confirmLabel="Sign in"
            request={codeSignIn.request}
            confirm={codeSignIn.confirm}
            onDone={done}
          />
        </CardContent>
      </Card>
    </main>
  );
}
