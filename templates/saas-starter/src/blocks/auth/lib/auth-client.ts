// software-factory-lint allow comments
import { createAuthClient } from "better-auth/react";
import type { Credentials } from "../components/credentials.machine.ts";
import { ChallengeRequired, Unverified } from "../errors.ts";

export const authClient = createAuthClient();

const NO_CAPTCHA = "MISSING_RESPONSE";

/** With auth-email on: the address isn't verified yet, and the server has just mailed it a code. */
const UNVERIFIED = "EMAIL_NOT_VERIFIED";

export const signIn = async ({ email, password, captcha }: Credentials) => {
  const { error } = await authClient.signIn.email(
    { email, password },
    captcha ? { headers: { "x-captcha-response": captcha } } : undefined,
  );
  if (error?.code === NO_CAPTCHA)
    return Promise.reject(
      new ChallengeRequired("Too many attempts on this account. Complete the check to sign in."),
    );
  if (error?.code === UNVERIFIED) return Promise.reject(new Unverified(email));
  if (error) return Promise.reject(new Error(error.message ?? "Sign-in failed"));
};

export const signUp = async ({ email, password, name, captcha }: Credentials) => {
  const { data, error } = await authClient.signUp.email(
    { email, password, name: name ?? "" },
    captcha ? { headers: { "x-captcha-response": captcha } } : undefined,
  );
  if (error) return Promise.reject(new Error(error.message ?? "Sign-up failed"));
  // No session yet: with auth-email on, the address must be verified by code first.
  return data.token ? undefined : email;
};
