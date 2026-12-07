import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { navFor } from "#/app/nav.ts";
import { getSiteKey } from "#/blocks/auth/api/guard.ts";
import type { Credentials } from "#/blocks/auth/components/credentials.machine.ts";
import { CredentialsForm } from "#/blocks/auth/components/credentials-form.tsx";
import { Unverified } from "#/blocks/auth/errors.ts";
import { signIn } from "#/blocks/auth/lib/credentials-client.ts";
import { afterSignIn, RedirectSearch, toVerify } from "#/blocks/auth/lib/redirect.ts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "#/blocks/ui/components/card.tsx";

export const Route = createFileRoute("/login")({
  validateSearch: RedirectSearch,
  loader: () => getSiteKey(),
  component: Login,
});

function Login() {
  const { redirect } = Route.useSearch();
  const siteKey = Route.useLoaderData();
  const router = useRouter();
  const done = () => void router.invalidate().then(() => router.navigate(afterSignIn(redirect)));
  const [verify] = navFor("verify-email");
  const submit = (credentials: Credentials) =>
    signIn(credentials).catch((error: unknown) => {
      if (error instanceof Unverified && verify)
        void router.navigate(toVerify(verify.to, error.email));
      return Promise.reject(error);
    });
  return (
    <main className="mx-auto flex max-w-sm flex-col px-4 py-16">
      <Card>
        <CardHeader>
          <CardTitle>Sign in</CardTitle>
          <CardDescription>
            No account?{" "}
            <Link to="/signup" className="underline">
              Sign up
            </Link>
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CredentialsForm
            mode="sign-in"
            siteKey={siteKey ?? undefined}
            submit={submit}
            onDone={done}
          />
          {navFor("sign-in-help").map((item) => (
            <a key={item.to} href={item.to} className="mt-4 block text-sm underline">
              {item.label}
            </a>
          ))}
        </CardContent>
      </Card>
    </main>
  );
}
