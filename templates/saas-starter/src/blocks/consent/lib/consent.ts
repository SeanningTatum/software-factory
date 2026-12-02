import { CONSENT_COOKIE, optedOutFrom, readConsent } from "#/blocks/shared/consent.ts";
import type { ConsentChoice } from "../components/consent.machine.ts";

const ONE_YEAR = 60 * 60 * 24 * 365;

export const consentCookie = (choice: ConsentChoice) =>
  `${CONSENT_COOKIE}=${choice}; Path=/; Max-Age=${ONE_YEAR}; SameSite=Lax; Secure`;

export const consentFrom = (request: Request) => ({
  stored: readConsent(request.headers.get("cookie")),
  optedOut: optedOutFrom(request.headers),
});
