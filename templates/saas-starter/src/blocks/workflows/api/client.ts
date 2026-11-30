import { Effect } from "effect";
import { outsideCall } from "#/blocks/shared/call.ts";
import { WorkflowError } from "../errors.ts";

export interface WorkflowBinding<P> {
  create(options: { id?: string; params: P }): Promise<{ id: string }>;
  get(id: string): Promise<{ status(): Promise<{ status: string }> }>;
}

export interface WorkflowClient<P> {
  readonly start: (params: P) => Effect.Effect<{ id: string }, WorkflowError>;
  readonly status: (id: string) => Effect.Effect<{ status: string }, WorkflowError>;
}

export const workflowClient = <P>(
  workflow: string,
  binding: WorkflowBinding<P>,
  idFor: (params: P) => string,
): WorkflowClient<P> => {
  const call = <A>(operation: string, run: () => Promise<A>) =>
    outsideCall(
      `workflow.${workflow}.${operation}`,
      run,
      (cause) => new WorkflowError({ operation, cause }),
    );
  return {
    start: (params) => {
      const id = idFor(params);
      return call("create", () => binding.create({ id, params })).pipe(
        Effect.catch((error) =>
          call("get", () => binding.get(id)).pipe(
            Effect.as({ id }),
            Effect.mapError(() => error),
          ),
        ),
      );
    },
    status: (id) => call("status", async () => (await binding.get(id)).status()),
  };
};
