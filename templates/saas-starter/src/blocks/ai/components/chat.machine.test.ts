import { describe, expect, it } from "vitest";
import { createActor, fromPromise, waitFor } from "xstate";
import { MAX_MESSAGE_CHARS, MAX_MESSAGES } from "../constants.ts";
import type { ChatMessage } from "../lib/chat.ts";
import { chatMachine } from "./chat.machine.ts";

const start = (ask: (messages: ReadonlyArray<ChatMessage>) => Promise<string>) =>
  createActor(
    chatMachine.provide({
      actors: {
        ask: fromPromise<string, ReadonlyArray<ChatMessage>>(({ input }) => ask(input)),
      },
    }),
  ).start();

describe("chat machine", () => {
  it("adds the user's turn, then the model's", async () => {
    const actor = start(async (messages) => `re: ${messages.at(-1)?.content}`);
    actor.send({ type: "SEND", text: "  hello  " });
    await waitFor(actor, (s) => s.matches("idle") && s.context.messages.length === 2);
    expect(actor.getSnapshot().context.messages).toEqual([
      { role: "user", content: "hello" },
      { role: "assistant", content: "re: hello" },
    ]);
  });

  it("ignores an empty or oversized message", () => {
    const actor = start(async () => "never");
    actor.send({ type: "SEND", text: "   " });
    actor.send({ type: "SEND", text: "x".repeat(MAX_MESSAGE_CHARS + 1) });
    expect(actor.getSnapshot().value).toBe("idle");
    expect(actor.getSnapshot().context.messages).toEqual([]);
  });

  it("keeps the turn after a failure and retries it", async () => {
    let calls = 0;
    const actor = start(async () => {
      calls += 1;
      return calls === 1 ? Promise.reject(new Error("Too many requests.")) : "ok";
    });
    actor.send({ type: "SEND", text: "hi" });
    await waitFor(actor, (s) => s.matches("failed"));
    expect(actor.getSnapshot().context.error).toBe("Too many requests.");
    actor.send({ type: "RETRY" });
    await waitFor(actor, (s) => s.matches("idle"));
    expect(actor.getSnapshot().context.messages.map((m) => m.content)).toEqual(["hi", "ok"]);
  });

  it("sends only the newest turns the server accepts", async () => {
    let sent = 0;
    const actor = start(async (messages) => {
      sent = messages.length;
      return "ok";
    });
    for (let turn = 0; turn < MAX_MESSAGES; turn++) {
      actor.send({ type: "SEND", text: `turn ${turn}` });
      await waitFor(actor, (s) => s.matches("idle"));
    }
    expect(sent).toBe(MAX_MESSAGES);
  });
});
