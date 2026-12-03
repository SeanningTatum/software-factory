import { assign, fromPromise, setup } from "xstate";
import { MAX_MESSAGE_CHARS, MAX_MESSAGES } from "../constants.ts";
import type { ChatMessage } from "../lib/chat.ts";

export const chatMachine = setup({
  types: {
    context: {} as { messages: ReadonlyArray<ChatMessage>; error: string | undefined },
    events: {} as { type: "SEND"; text: string } | { type: "RETRY" },
  },
  actors: {
    ask: fromPromise<string, ReadonlyArray<ChatMessage>>(() =>
      Promise.reject(new Error("ask was not provided")),
    ),
  },
  guards: {
    sendable: ({ event }) =>
      event.type === "SEND" &&
      event.text.trim() !== "" &&
      event.text.trim().length <= MAX_MESSAGE_CHARS,
  },
}).createMachine({
  id: "chat",
  context: { messages: [], error: undefined },
  initial: "idle",
  states: {
    idle: {
      on: {
        SEND: {
          guard: "sendable",
          target: "sending",
          actions: assign({
            messages: ({ context, event }) => [
              ...context.messages,
              { role: "user" as const, content: event.text.trim() },
            ],
          }),
        },
      },
    },
    sending: {
      invoke: {
        src: "ask",
        input: ({ context }) => context.messages.slice(-MAX_MESSAGES),
        onDone: {
          target: "idle",
          actions: assign({
            messages: ({ context, event }) => [
              ...context.messages,
              { role: "assistant" as const, content: event.output },
            ],
          }),
        },
        onError: {
          target: "failed",
          actions: assign({
            error: ({ event }) =>
              event.error instanceof Error ? event.error.message : "The model didn't answer.",
          }),
        },
      },
    },
    failed: {
      on: { RETRY: { target: "sending", actions: assign({ error: undefined }) } },
    },
  },
});
