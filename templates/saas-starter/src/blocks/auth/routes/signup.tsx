import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useRef } from "react";
import { navFor } from "#/app/nav.ts";
import { getSiteKey } from "#/blocks/auth/api/guard.ts";
import type { Credentials } from "#/blocks/auth/components/credentials.machine.ts";
import { CredentialsForm } from "#/blocks/auth/components/credentials-form.tsx";
import { signUp } from "#/blocks/auth/lib/credentials-client.ts";
import { toVerify } from "#/blocks/auth/lib/redirect.ts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "#/blocks/ui/components/card.tsx";

export const Route = createFileRoute("/signup")({
  loader: () => getSiteKey(),
  component: SignUp,
});

function SignUp() {
  const router = useRouter();
  const siteKey = Route.useLoaderData();
  const [verify] = navFor("verify-email");
  const unverified = useRef<string | undefined>(undefined);
  const submit = async (credentials: Credentials) => {
    unverified.current = await signUp(credentials);
  };
  const done = () =>
    void router
      .invalidate()
      .then(() =>
        router.navigate(
          verify && unverified.current
            ? toVerify(verify.to, unverified.current)
            : { href: "/dashboard" },
        ),
      );
  return (
    <main className="mx-auto flex max-w-sm flex-col px-4 py-16">
      <Card>
        <CardHeader>
          <CardTitle>Create your account</CardTitle>
          <CardDescription>
            Have one already?{" "}
            <Link to="/login" className="underline">
              Sign in
            </Link>
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CredentialsForm
            mode="sign-up"
            siteKey={siteKey ?? undefined}
            submit={submit}
            onDone={done}
          />
        </CardContent>
      </Card>
    </main>
  );
}
