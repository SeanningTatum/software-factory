export const CONSENT_COOKIE = "consent";

export const readConsent = (
  cookieHeader: string | null | undefined,
): "granted" | "denied" | undefined => {
  const match = cookieHeader?.split(/;\s*/).find((part) => part.startsWith(`${CONSENT_COOKIE}=`));
  const value = match?.slice(CONSENT_COOKIE.length + 1);
  return value === "granted" || value === "denied" ? value : undefined;
};

export const optedOutFrom = (headers: Headers) =>
  headers.get("sec-gpc") === "1" || headers.get("dnt") === "1";
