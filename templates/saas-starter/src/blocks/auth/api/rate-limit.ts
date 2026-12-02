// software-factory-lint allow comments
import { Context, Effect, Layer } from "effect";
import { CloudflareEnv } from "#/app/env.ts";
import type { RateLimited } from "#/app/errors.ts";
import { binding } from "#/blocks/shared/binding.ts";
import { checkLimit, clientAddress, type Limiter } from "#/blocks/shared/rate-limit.ts";
import { SIGN_IN, SIGN_UP } from "../constants.ts";

export class AuthRateLimiter extends Context.Service<
  AuthRateLimiter,
  { readonly check: (key: string) => Effect.Effect<void, RateLimited> }
>()("app/features/auth/AuthRateLimiter") {
  static readonly fromLimiter = (limiter: Limiter | undefined) =>
    AuthRateLimiter.of({ check: (key) => checkLimit(limiter, key) });

  static readonly layer = Layer.effect(
    AuthRateLimiter,
    Effect.gen(function* () {
      const env = yield* CloudflareEnv;
      return AuthRateLimiter.fromLimiter(binding<Limiter>(env, "AUTH_LIMITER"));
    }),
  );
}

export const LIMITED_PATHS = [
  SIGN_IN,
  SIGN_UP,
  "/api/auth/subscription/upgrade",
  "/api/auth/subscription/billing-portal",
  "/api/auth/subscription/cancel",
  "/api/auth/subscription/restore",
];

export const limitKey = (headers: Headers, path: string) => `${clientAddress(headers)}:${path}`;

// shortcut: an attacker can spend a victim's per-email allowance and lock them out of sign-in, verify and reset; change when that is seen in use (owner's call: key by email plus address, or challenge).
export const accountKey = (email: string) => `acct:${email.toLowerCase()}`;

/** Its own count, so requests for codes can't spend the account's password sign-in limit. */
export const codeKey = (email: string) => `code:${email.toLowerCase()}`;
