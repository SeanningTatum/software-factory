import { createFileRoute, useRouter } from "@tanstack/react-router";
import { CodeForm } from "#/blocks/auth-email/components/code-form.tsx";
import { passwordReset } from "#/blocks/auth-email/lib/code-client.ts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "#/blocks/ui/components/card.tsx";

export const Route = createFileRoute("/forgot-password")({ component: ForgotPassword });

function ForgotPassword() {
  const router = useRouter();
  const done = () => void router.navigate({ to: "/login" });
  return (
    <main className="mx-auto flex max-w-sm flex-col px-4 py-16">
      <Card>
        <CardHeader>
          <CardTitle>Reset your password</CardTitle>
          <CardDescription>We'll email you a code to set a new one.</CardDescription>
        </CardHeader>
        <CardContent>
          <CodeForm
            withPassword
            confirmLabel="Set new password"
            request={passwordReset.request}
            confirm={passwordReset.confirm}
            onDone={done}
          />
        </CardContent>
      </Card>
    </main>
  );
}
