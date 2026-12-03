import { Schema } from "effect";
import { MAX_MESSAGE_CHARS, MAX_MESSAGES } from "../constants.ts";

export const ChatMessage = Schema.Struct({
  role: Schema.Literals(["user", "assistant"]),
  content: Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(MAX_MESSAGE_CHARS)),
});
export type ChatMessage = typeof ChatMessage.Type;

export const ChatRequest = Schema.Struct({
  messages: Schema.Array(ChatMessage).check(
    Schema.isMinLength(1),
    Schema.isMaxLength(MAX_MESSAGES),
  ),
});

const textOf = (value: unknown) =>
  typeof value === "string" && value.trim() !== "" ? value : undefined;

export const replyText = (output: unknown): string | undefined => {
  const shape = output as {
    response?: unknown;
    choices?: ReadonlyArray<{ message?: { content?: unknown } }>;
  } | null;
  return textOf(shape?.response) ?? textOf(shape?.choices?.[0]?.message?.content);
};
