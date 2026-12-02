import { describe, expect, it } from "vitest";
import { consentCookie, consentFrom } from "./consent.ts";

describe("consent cookie", () => {
  it("writes a year-long first-party cookie", () => {
    expect(consentCookie("granted")).toContain("Max-Age=31536000");
  });
  it("reads the stored choice and the opt-out signal from a request", () => {
    const request = new Request("https://x.dev", {
      headers: { cookie: "consent=granted", dnt: "1" },
    });
    expect(consentFrom(request)).toEqual({ stored: "granted", optedOut: true });
  });
});
