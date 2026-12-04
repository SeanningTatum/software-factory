import { useMachine } from "@xstate/react";
import { fromPromise } from "xstate";
import { Button } from "#/blocks/ui/components/button.tsx";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "#/blocks/ui/components/card.tsx";
import type { BillingState } from "../api/billing-service.ts";
import { redirectToStripe } from "../lib/billing-client.ts";
import { planSummary } from "../lib/plan-summary.ts";
import { checkoutMachine } from "./checkout.machine.ts";
import { PlanActions } from "./plan-actions.tsx";

export function PlanCard({ state }: { state: BillingState }) {
  const [snapshot, send] = useMachine(
    checkoutMachine.provide({
      actors: { redirect: fromPromise(({ input }) => redirectToStripe(input)) },
    }),
  );
  const busy = snapshot.matches("redirecting") || snapshot.status === "done";
  const retry = () => send({ type: "RETRY" });
  const dismiss = () => send({ type: "DISMISS" });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Your plan: {state.entitled ? state.plan : "Free"}</CardTitle>
        <CardDescription>{planSummary(state)}</CardDescription>
      </CardHeader>
      {!state.configured && (
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Billing isn't set up yet. Run <code>bun run setup</code> to add your Stripe keys.
          </p>
        </CardContent>
      )}
      {snapshot.context.error && (
        <CardContent>
          <p role="alert" className="text-sm text-destructive">
            {snapshot.context.error}
          </p>
        </CardContent>
      )}
      <CardFooter className="gap-2">
        {snapshot.matches("failed") ? (
          <>
            <Button onClick={retry}>Try again</Button>
            <Button variant="ghost" onClick={dismiss}>
              Cancel
            </Button>
          </>
        ) : (
          <PlanActions state={state} busy={busy} send={send} />
        )}
      </CardFooter>
    </Card>
  );
}
