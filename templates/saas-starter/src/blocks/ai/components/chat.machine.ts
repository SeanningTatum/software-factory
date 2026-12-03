import { assign, fromCallback, setup } from "xstate";
import { MAX_MESSAGE_CHARS, MAX_MESSAGES } from "../constants.ts";
import type { ChatMessage } from "../lib/chat.ts";
import type { ReplyStats } from "../lib/stream.ts";

export interface Turn extends ChatMessage {
  readonly stats?: ReplyStats;
  readonly thinking?: string;
}

export type AskEvent =
  | { type: "DELTA"; text: string }
  | { type: "THINK"; text: string }
  | { type: "DONE"; stats: ReplyStats }
  | { type: "FAIL"; message: string };

const NO_ANSWER = "The model didn't answer.";

export const chatMachine = setup({
  types: {
    context: {} as {
      messages: ReadonlyArray<Turn>;
      partial: string;
      thinking: string;
      error: string | undefined;
    },
    events: {} as { type: "SEND"; text: string } | { type: "RETRY" } | AskEvent,
  },
  actors: {
    ask: fromCallback<AskEvent, ReadonlyArray<ChatMessage>>(({ sendBack }) =>
      sendBack({ type: "FAIL", message: "ask was not provided" }),
    ),
  },
  guards: {
    sendable: ({ event }) =>
      event.type === "SEND" &&
      event.text.trim() !== "" &&
      event.text.trim().length <= MAX_MESSAGE_CHARS,
    answered: ({ context }) => context.partial.trim() !== "",
  },
}).createMachine({
  id: "chat",
  context: { messages: [], partial: "", thinking: "", error: undefined },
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
        input: ({ context }) =>
          context.messages.slice(-MAX_MESSAGES).map(({ role, content }) => ({ role, content })),
      },
      on: {
        DELTA: {
          actions: assign({ partial: ({ context, event }) => context.partial + event.text }),
        },
        THINK: {
          actions: assign({ thinking: ({ context, event }) => context.thinking + event.text }),
        },
        DONE: [
          {
            guard: "answered",
            target: "idle",
            actions: assign({
              messages: ({ context, event }) => [
                ...context.messages,
                {
                  role: "assistant" as const,
                  content: context.partial,
                  stats: event.stats,
                  ...(context.thinking ? { thinking: context.thinking } : {}),
                },
              ],
              partial: "",
              thinking: "",
            }),
          },
          { target: "failed", actions: assign({ error: NO_ANSWER, partial: "", thinking: "" }) },
        ],
        FAIL: {
          target: "failed",
          actions: assign({ error: ({ event }) => event.message, partial: "", thinking: "" }),
        },
      },
    },
    failed: {
      on: { RETRY: { target: "sending", actions: assign({ error: undefined }) } },
    },
  },
});
