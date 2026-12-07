import { stripeClient } from "@better-auth/stripe/client";
import { createAuthClient } from "better-auth/react";
import type { CheckoutAction } from "../components/checkout.machine.ts";

const billingClient = createAuthClient({ plugins: [stripeClient({ subscription: true })] });

export const redirectToStripe = async (action: CheckoutAction) => {
  const base = window.location.origin;
  const result =
    action.kind === "upgrade"
      ? await billingClient.subscription.upgrade({
          plan: action.plan,
          successUrl: `${base}/billing?checkout=success`,
          cancelUrl: `${base}/billing`,
        })
      : await billingClient.subscription.billingPortal({ returnUrl: `${base}/billing` });
  if (result.error)
    return Promise.reject(new Error(result.error.message ?? "Stripe is unavailable"));
};
