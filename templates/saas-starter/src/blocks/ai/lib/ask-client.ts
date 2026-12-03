import { CHAT_ENDPOINT } from "../constants.ts";
import type { ChatMessage } from "./chat.ts";
import { type ChatEvent, lines, parseEvent, type ReplyStats } from "./stream.ts";

export type Heard =
  | { text: string }
  | { thinking: string }
  | { stats: ReplyStats }
  | { failure: string };

const NO_ANSWER = "The model didn't answer.";

export const ask = async (
  messages: ReadonlyArray<ChatMessage>,
  hear: (heard: Heard) => void,
  signal: AbortSignal,
) => {
  const started = performance.now();
  const response = await fetch(CHAT_ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ messages }),
    signal,
  });
  if (!response.ok || !response.body) {
    const body = (await response.json().catch(() => ({}))) as { message?: string };
    return hear({ failure: body.message ?? NO_ANSWER });
  }
  const reader = response.body
    .pipeThrough(new TextDecoderStream() as TransformStream<Uint8Array, string>)
    .pipeThrough(lines())
    .getReader();
  let firstMs: number | undefined;
  let done: Extract<ChatEvent, { done: unknown }>["done"] | undefined;
  for (;;) {
    const { done: ended, value } = await reader.read();
    if (ended) break;
    const event = parseEvent(value);
    if (!event) continue;
    if ("done" in event) {
      done = event.done;
      continue;
    }
    if ("text" in event) firstMs ??= performance.now() - started;
    hear(event);
  }
  const totalMs = performance.now() - started;
  hear(
    done ? { stats: { ...done, firstMs: firstMs ?? totalMs, totalMs } } : { failure: NO_ANSWER },
  );
};
