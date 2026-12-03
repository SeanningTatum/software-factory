import { afterEach, describe, expect, it, vi } from "vitest";
import { ask, type Heard } from "./ask-client.ts";
import { encodeEvents } from "./stream.ts";

const hello = [{ role: "user" as const, content: "hello" }];
const done = { model: "m", inputTokens: 3, outputTokens: 2 };

const heardFrom = async (response: Response) => {
  vi.stubGlobal("fetch", async () => response);
  const heard: Array<Heard> = [];
  await ask(hello, (item) => heard.push(item), new AbortController().signal);
  return heard;
};

afterEach(() => vi.unstubAllGlobals());

describe("ask", () => {
  it("hears each piece, then the model's counts with the two times", async () => {
    const heard = await heardFrom(
      new Response(encodeEvents([{ thinking: "hm" }, { text: "he" }, { text: "y" }, { done }])),
    );
    expect(heard.slice(0, 3)).toEqual([{ thinking: "hm" }, { text: "he" }, { text: "y" }]);
    expect(heard[3]).toMatchObject({ stats: done });
    const { firstMs, totalMs } = (heard[3] as Extract<Heard, { stats: unknown }>).stats;
    expect(firstMs).toBeLessThanOrEqual(totalMs);
  });

  it("hears the server's message when the call is refused", async () => {
    const refused = Response.json({ message: "Too many requests." }, { status: 429 });
    expect(await heardFrom(refused)).toEqual([{ failure: "Too many requests." }]);
    expect(await heardFrom(new Response("oops", { status: 502 }))).toEqual([
      { failure: "The model didn't answer." },
    ]);
  });

  it("fails a stream that stops before the counts arrive", async () => {
    const heard = await heardFrom(new Response(encodeEvents([{ text: "he" }])));
    expect(heard.at(-1)).toEqual({ failure: "The model didn't answer." });
  });
});
