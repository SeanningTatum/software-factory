// software-factory-lint allow comments
import { emailOTPClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import type { Confirmation } from "../components/code.machine.ts";

const codeClient = createAuthClient({ plugins: [emailOTPClient()] });

/** Better Auth answers `{ error }` instead of rejecting; the code machine wants a rejection. */
const orReject = async (call: Promise<{ error: { message?: string } | null }>) => {
  const { error } = await call;
  if (error) return Promise.reject(new Error(error.message ?? "Something went wrong"));
};

export const passwordReset = {
  request: (email: string) => orReject(codeClient.emailOtp.requestPasswordReset({ email })),
  confirm: ({ email, code, password }: Confirmation) =>
    orReject(codeClient.emailOtp.resetPassword({ email, otp: code, password: password ?? "" })),
};

export const codeSignIn = {
  request: (email: string) =>
    orReject(codeClient.emailOtp.sendVerificationOtp({ email, type: "sign-in" })),
  confirm: ({ email, code }: Confirmation) =>
    orReject(codeClient.signIn.emailOtp({ email, otp: code })),
};

export const emailVerification = {
  request: (email: string) =>
    orReject(codeClient.emailOtp.sendVerificationOtp({ email, type: "email-verification" })),
  confirm: ({ email, code }: Confirmation) =>
    orReject(codeClient.emailOtp.verifyEmail({ email, otp: code })),
};
