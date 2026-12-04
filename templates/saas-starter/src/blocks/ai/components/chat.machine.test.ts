import { describe, expect, it } from "vitest";
import { createActor, fromCallback } from "xstate";
import { MAX_MESSAGE_CHARS, MAX_MESSAGES } from "../constants.ts";
import type { ChatMessage } from "../lib/chat.ts";
import { type AskEvent, chatMachine } from "./chat.machine.ts";

const stats = { model: "m", inputTokens: 3, outputTokens: 2, firstMs: 10, totalMs: 20 };

const start = (script: (messages: ReadonlyArray<ChatMessage>) => ReadonlyArray<AskEvent>) =>
  createActor(
    chatMachine.provide({
      actors: {
        ask: fromCallback<AskEvent, ReadonlyArray<ChatMessage>>(({ sendBack, input }) => {
          for (const event of script(input)) sendBack(event);
        }),
      },
    }),
  ).start();

const answer = (text: string): ReadonlyArray<AskEvent> => [
  { type: "DELTA", text: text.slice(0, 1) },
  { type: "DELTA", text: text.slice(1) },
  { type: "DONE", stats },
];

describe("chat machine", () => {
  it("adds the user's turn, then joins the streamed pieces into the model's", () => {
    const actor = start((messages) => answer(`re: ${messages.at(-1)?.content}`));
    actor.send({ type: "SEND", text: "  hello  " });
    expect(actor.getSnapshot().value).toBe("idle");
    expect(actor.getSnapshot().context.messages).toEqual([
      { role: "user", content: "hello" },
      { role: "assistant", content: "re: hello", stats },
    ]);
  });

  it("shows the words so far while the model is still answering", () => {
    const actor = start(() => [{ type: "DELTA", text: "so far" }]);
    actor.send({ type: "SEND", text: "hi" });
    expect(actor.getSnapshot().value).toBe("sending");
    expect(actor.getSnapshot().context.partial).toBe("so far");
  });

  it("keeps the model's reasoning apart from its answer", () => {
    const actor = start(() => [{ type: "THINK", text: "let me see" }, ...answer("ok")]);
    actor.send({ type: "SEND", text: "hi" });
    expect(actor.getSnapshot().context.messages.at(-1)).toMatchObject({
      content: "ok",
      thinking: "let me see",
    });
    expect(actor.getSnapshot().context.thinking).toBe("");
  });

  it("ignores an empty or oversized message", () => {
    const actor = start(() => answer("never"));
    actor.send({ type: "SEND", text: "   " });
    actor.send({ type: "SEND", text: "x".repeat(MAX_MESSAGE_CHARS + 1) });
    expect(actor.getSnapshot().value).toBe("idle");
    expect(actor.getSnapshot().context.messages).toEqual([]);
  });

  it("keeps the turn after a failure and retries it", () => {
    let calls = 0;
    const actor = start(() => {
      calls += 1;
      return calls === 1 ? [{ type: "FAIL", message: "Too many requests." }] : answer("ok");
    });
    actor.send({ type: "SEND", text: "hi" });
    expect(actor.getSnapshot().value).toBe("failed");
    expect(actor.getSnapshot().context.error).toBe("Too many requests.");
    actor.send({ type: "RETRY" });
    expect(actor.getSnapshot().context.messages.map((m) => m.content)).toEqual(["hi", "ok"]);
  });

  it("fails when the stream ends with no words", () => {
    const actor = start(() => [{ type: "DONE", stats }]);
    actor.send({ type: "SEND", text: "hi" });
    expect(actor.getSnapshot().value).toBe("failed");
  });

  it("sends only the newest turns the server accepts, without their stats", () => {
    let sent: ReadonlyArray<ChatMessage> = [];
    const actor = start((messages) => {
      sent = messages;
      return answer("ok");
    });
    for (let turn = 0; turn < MAX_MESSAGES; turn++)
      actor.send({ type: "SEND", text: `turn ${turn}` });
    expect(sent).toHaveLength(MAX_MESSAGES);
    expect(sent.every((message) => !("stats" in message))).toBe(true);
  });

  it("cuts a long answer to the cap before it resends it", () => {
    let sent: ReadonlyArray<ChatMessage> = [];
    const actor = start((messages) => {
      sent = messages;
      return answer("y".repeat(MAX_MESSAGE_CHARS + 100));
    });
    actor.send({ type: "SEND", text: "first" });
    actor.send({ type: "SEND", text: "second" });
    expect(sent[1]?.content).toHaveLength(MAX_MESSAGE_CHARS);
  });
});
