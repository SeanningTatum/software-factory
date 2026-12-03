import { describe, expect, it } from "vitest";
import { describeStats, encodeEvents, normalize, parseEvent } from "./stream.ts";

const bytes = (parts: ReadonlyArray<string>) =>
  new Blob([...parts]).stream() as ReadableStream<Uint8Array>;

const events = async (parts: ReadonlyArray<string>) => {
  const text = await new Response(normalize(bytes(parts), "@cf/test/model")).text();
  return text.trim().split("\n").map(parseEvent);
};

describe("normalize", () => {
  it("turns a model's stream into text events and one done event with the totals", async () => {
    const out = await events([
      'data: {"choices":[{"delta":{"role":"assistant","content":""}}],"usage":{"prompt_tokens":9,"completion_tokens":0}}\n\n',
      'data: {"choices":[{"delta":{"reasoning":"hmm"}}]}\n\ndata: {"choices":[{"delta":{"con',
      'tent":"Hel"}}],"response":"Hel"}\n\ndata: {"choices":[{"delta":{"content":"lo"}}]}\n\n',
      'data: {"choices":[],"usage":{"prompt_tokens":0,"completion_tokens":0}}\n\n',
      'data: {"response":"","usage":{"prompt_tokens":9,"completion_tokens":4}}\n\ndata: [DONE]\n\n',
    ]);
    expect(out).toEqual([
      { thinking: "hmm" },
      { text: "Hel" },
      { text: "lo" },
      { done: { model: "@cf/test/model", inputTokens: 9, outputTokens: 4 } },
    ]);
  });

  it("reads the older shape, where each chunk is a response", async () => {
    const out = await events(['data: {"response":"Hi"}\n\n', "data: [DONE]\n\n"]);
    expect(out[0]).toEqual({ text: "Hi" });
  });
});

describe("events and stats", () => {
  it("round-trips an event and refuses a line that is not one", () => {
    expect(parseEvent(encodeEvents([{ text: "a" }]).trim())).toEqual({ text: "a" });
    expect(parseEvent("{oops")).toBeUndefined();
    expect(parseEvent('{"other":1}')).toBeUndefined();
  });

  it("says the model, the tokens and the two times in one line", () => {
    expect(
      describeStats({ model: "m", inputTokens: 12, outputTokens: 34, firstMs: 480, totalMs: 2140 }),
    ).toBe("m · 12 tokens in · 34 tokens out · first word 0.5 s · total 2.1 s");
  });
});
