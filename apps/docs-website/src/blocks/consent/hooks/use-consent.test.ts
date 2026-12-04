import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ConsentContext, useConsent } from "./use-consent.ts";

function Probe() {
  return createElement("span", null, String(useConsent().granted));
}

describe("useConsent", () => {
  it("is not granted outside a provider, so nothing is tracked by mistake", () => {
    expect(renderToString(createElement(Probe))).toBe("<span>false</span>");
  });

  it("reads the choice the provider holds", () => {
    const value = { granted: true, reopen: () => undefined };
    const html = renderToString(
      createElement(ConsentContext.Provider, { value }, createElement(Probe)),
    );
    expect(html).toBe("<span>true</span>");
  });
});
