import { Schema } from "effect";
import { MAX_MESSAGE_CHARS, MAX_MESSAGES, MAX_REQUEST_CHARS } from "../constants.ts";

export const ChatMessage = Schema.Struct({
  role: Schema.Literals(["user", "assistant"]),
  content: Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(MAX_MESSAGE_CHARS)),
});
export type ChatMessage = typeof ChatMessage.Type;

const totalChars = (messages: ReadonlyArray<ChatMessage>) =>
  messages.reduce((sum, { content }) => sum + content.length, 0);

export const ChatRequest = Schema.Struct({
  messages: Schema.Array(ChatMessage).check(
    Schema.isMinLength(1),
    Schema.isMaxLength(MAX_MESSAGES),
    Schema.makeFilter((messages) =>
      totalChars(messages) <= MAX_REQUEST_CHARS
        ? undefined
        : `turns total more than ${MAX_REQUEST_CHARS} characters`,
    ),
  ),
});

export const fitRequest = (messages: ReadonlyArray<ChatMessage>): ReadonlyArray<ChatMessage> => {
  const cut = messages.slice(-MAX_MESSAGES).map(({ role, content }) => ({
    role,
    content: content.slice(0, MAX_MESSAGE_CHARS),
  }));
  let first = 0;
  while (first < cut.length - 1 && totalChars(cut.slice(first)) > MAX_REQUEST_CHARS) first++;
  return cut.slice(first);
};
