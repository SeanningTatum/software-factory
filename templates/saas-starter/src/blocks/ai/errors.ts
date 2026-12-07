import { Schema } from "effect";
import type { ErrorInfo } from "#/app/errors.ts";

export class AiError extends Schema.TaggedError<AiError>()("AiError", {
  model: Schema.String,
  cause: Schema.Defect(),
}) {}

export type Errors = AiError;

export const errorStatus = {
  AiError: { status: 502, message: "The model didn't answer. Try again." },
} as const satisfies Record<Errors["_tag"], ErrorInfo>;
