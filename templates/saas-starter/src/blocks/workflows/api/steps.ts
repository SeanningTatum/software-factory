// software-factory-lint allow comments
import { Effect, ErrorReporter } from "effect";

/** What a workflow does between steps. Cloudflare's `WorkflowStep` in production, a fake in tests. */
export interface Steps {
  readonly run: (name: string, work: () => Promise<void>) => Promise<void>;
  readonly sleep: (
    name: string,
    duration: `${number} ${"second" | "minute" | "hour" | "day"}s`,
  ) => Promise<void>;
}

export type RunEffect<R> = (effect: Effect.Effect<void, unknown, R>) => Promise<void>;

// Cloudflare retries a failed step itself; without this the failure leaves no log or report.
export const traced = <E, R>(workflow: string, step: string, effect: Effect.Effect<void, E, R>) =>
  effect.pipe(
    Effect.tapCause((cause) =>
      Effect.logError(`${workflow} step failed`, cause).pipe(
        Effect.andThen(ErrorReporter.report(cause)),
      ),
    ),
    Effect.withSpan(`workflow.${workflow}.${step}`),
    Effect.annotateLogs({ step }),
  );
