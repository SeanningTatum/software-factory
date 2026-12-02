// software-factory-lint allow comments
export const SIGN_IN = "/api/auth/sign-in/email";
export const SIGN_UP = "/api/auth/sign-up/email";
export const SIGN_OUT = "/api/auth/sign-out";

/** Served only with the auth-email feature; each sends a mail or tries a code. */
export const CODE_SIGN_IN = "/api/auth/sign-in/email-otp";
export const VERIFY_EMAIL = "/api/auth/email-otp/verify-email";
export const RESET_PASSWORD = "/api/auth/email-otp/reset-password";
export const CODE_PATHS = [
  CODE_SIGN_IN,
  VERIFY_EMAIL,
  RESET_PASSWORD,
  "/api/auth/email-otp/send-verification-otp",
  "/api/auth/email-otp/request-password-reset",
  "/api/auth/email-otp/check-verification-otp",
  "/api/auth/email-otp/request-email-change",
  "/api/auth/email-otp/change-email",
  "/api/auth/forget-password/email-otp",
];
/** A route the plugin adds later is limited too; a test lists the ones it serves. */
export const CODE_PREFIXES = ["/api/auth/email-otp/", "/api/auth/forget-password/"];
