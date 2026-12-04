import { describe, expect, it } from "vitest";
import type { BillingState } from "../api/billing-service.ts";
import { planSummary } from "./plan-summary.ts";

const state = (over: Partial<BillingState>): BillingState => ({
  configured: true,
  entitled: false,
  plan: "free",
  status: undefined,
  cancelAtPeriodEnd: false,
  plans: [],
  ...over,
});

describe("planSummary", () => {
  it("puts a failed payment ahead of everything else", () => {
    expect(planSummary(state({ status: "past_due", entitled: true }))).toContain("payment failed");
    expect(planSummary(state({ status: "unpaid", cancelAtPeriodEnd: true }))).toContain(
      "payment failed",
    );
  });

  it("says when a subscription is ending, then whether there is one", () => {
    expect(planSummary(state({ entitled: true, cancelAtPeriodEnd: true }))).toContain("ends");
    expect(planSummary(state({ entitled: true }))).toBe("Thanks for subscribing.");
    expect(planSummary(state({}))).toBe("Upgrade when you're ready.");
  });
});
