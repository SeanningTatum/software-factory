import { Effect } from "effect";
import { describe, expect, it, vi } from "vitest";
import { ECHO_MODEL, SYSTEM_PROMPT } from "../constants.ts";
import { encodeEvents } from "../lib/stream.ts";
import { Ai, type Model } from "./ai.ts";

const settings = { model: "@cf/test/model", gateway: "default" };
const hello = [{ role: "user" as const, content: "hello" }];
const answering = (output: unknown) => {
  const run = vi.fn<Model["run"]>(async () => output);
  return { run, ai: Ai.make({ run }, settings, undefined) };
};
const post = (body: unknown) =>
  new Request("http://x/api/ai/chat", { method: "POST", body: JSON.stringify(body) });
const failure = async (effect: Effect.Effect<unknown, unknown>) =>
  JSON.stringify(await Effect.runPromiseExit(effect));

describe("Ai", () => {
  it("sends the turns after the system prompt, through the gateway", async () => {
    const { run, ai } = answering({ response: "hi there" });
    expect(await Effect.runPromise(ai.chat(hello))).toEqual({
      reply: "hi there",
      model: settings.model,
    });
    expect(run).toHaveBeenCalledWith(
      settings.model,
      expect.objectContaining({
        messages: [{ role: "system", content: SYSTEM_PROMPT }, ...hello],
      }),
      { gateway: { id: "default" } },
    );
  });

  it("fails with AiError when the model throws or answers nothing", async () => {
    const broken = Ai.make({ run: () => Promise.reject(new Error("boom")) }, settings, undefined);
    expect(await failure(broken.chat(hello))).toContain("AiError");
    expect(await failure(answering({}).ai.chat(hello))).toContain("AiError");
  });

  it("answers without a model on echo, and says so when the binding is missing", async () => {
    const echo = Ai.make(undefined, { ...settings, model: ECHO_MODEL }, undefined);
    expect((await Effect.runPromise(echo.chat(hello))).reply).toBe("You said: hello");
    const unbound = Ai.make(undefined, settings, undefined);
    expect(await failure(unbound.chat(hello))).toContain("NotConfigured");
  });

  it("refuses a body that is not a chat, and a user over the limit", async () => {
    const { run, ai } = answering({ response: "ok" });
    expect(await failure(ai.receive("u1", post({ messages: "hi" })))).toContain("InvalidInput");
    const limited = Ai.make({ run }, settings, { limit: async () => ({ success: false }) });
    expect(await failure(limited.receive("u1", post({ messages: hello })))).toContain(
      "RateLimited",
    );
    expect(run).not.toHaveBeenCalled();
  });

  it("streams the model's words, then the model and its token counts", async () => {
    const sse = [
      'data: {"choices":[{"delta":{"content":"hi"}}]}\n\n',
      'data: {"response":"","usage":{"prompt_tokens":3,"completion_tokens":1}}\n\n',
    ];
    const { run, ai } = answering(new Blob(sse).stream());
    const body = await Effect.runPromise(ai.receive("u1", post({ messages: hello })));
    expect(await new Response(body).text()).toBe(
      encodeEvents([
        { text: "hi" },
        { done: { model: settings.model, inputTokens: 3, outputTokens: 1 } },
      ]),
    );
    expect(run.mock.calls[0]?.[1].stream).toBe(true);
    expect(await failure(answering({ response: "whole" }).ai.stream(hello))).toContain("AiError");
  });

  it("streams the echo with no model", async () => {
    const echo = Ai.make(undefined, { ...settings, model: ECHO_MODEL }, undefined);
    const body = await Effect.runPromise(echo.stream(hello));
    expect(await new Response(body).text()).toContain("You said: hello");
  });
});
