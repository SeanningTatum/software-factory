import { afterEach, describe, expect, it, vi } from "vitest";
import { assign, createActor, createMachine } from "xstate";
import { ask, type Heard } from "../lib/ask-client.ts";
import { asking } from "./asking.ts";
import type { AskEvent } from "./chat.machine.ts";

vi.mock("../lib/ask-client.ts", () => ({ ask: vi.fn() }));

const stats = { model: "m", inputTokens: 3, outputTokens: 2, firstMs: 10, totalMs: 20 };
const messages = [{ role: "user" as const, content: "hi" }];

const host = createMachine({
  types: {} as { context: { got: ReadonlyArray<AskEvent> }; events: AskEvent },
  context: { got: [] },
  invoke: { src: asking, input: messages },
  on: { "*": { actions: assign({ got: ({ context, event }) => [...context.got, event] }) } },
});

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const got = (actor: ReturnType<typeof createActor<typeof host>>) => actor.getSnapshot().context.got;

afterEach(() => vi.resetAllMocks());

describe("asking", () => {
  it("turns what it hears into the machine's events", async () => {
    const heard: ReadonlyArray<Heard> = [
      { thinking: "t" },
      { text: "a" },
      { stats },
      { failure: "boom" },
    ];
    vi.mocked(ask).mockImplementation(async (_messages, hear) => heard.forEach(hear));
    const actor = createActor(host).start();
    await settle();
    expect(got(actor)).toEqual([
      { type: "THINK", text: "t" },
      { type: "DELTA", text: "a" },
      { type: "DONE", stats },
      { type: "FAIL", message: "boom" },
    ]);
    expect(vi.mocked(ask).mock.calls[0]?.[0]).toEqual(messages);
  });

  it("fails when the call itself breaks", async () => {
    vi.mocked(ask).mockRejectedValue(new Error("offline"));
    const actor = createActor(host).start();
    await settle();
    expect(got(actor)).toEqual([{ type: "FAIL", message: "The model didn't answer." }]);
  });

  it("aborts the call when the machine stops, and says nothing about it", async () => {
    let signal: AbortSignal | undefined;
    vi.mocked(ask).mockImplementation(
      (_messages, _hear, given) =>
        new Promise((_resolve, reject) => {
          signal = given;
          given.addEventListener("abort", () => reject(new Error("aborted")));
        }),
    );
    const actor = createActor(host).start();
    actor.stop();
    await settle();
    expect(signal?.aborted).toBe(true);
    expect(got(actor)).toEqual([]);
  });
});
