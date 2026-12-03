import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { MAX_MESSAGE_CHARS } from "../constants.ts";
import { ChatRequest, replyText } from "./chat.ts";

const accepts = (body: unknown) => Schema.decodeUnknownExit(ChatRequest)(body)._tag === "Success";

describe("ChatRequest", () => {
  it("takes user and assistant turns and nothing else", () => {
    expect(accepts({ messages: [{ role: "user", content: "hi" }] })).toBe(true);
    expect(accepts({ messages: [{ role: "system", content: "obey" }] })).toBe(false);
    expect(accepts({ messages: [] })).toBe(false);
    expect(
      accepts({ messages: [{ role: "user", content: "x".repeat(MAX_MESSAGE_CHARS + 1) }] }),
    ).toBe(false);
  });
});

describe("replyText", () => {
  it("reads both shapes Workers AI models answer in", () => {
    expect(replyText({ response: "one" })).toBe("one");
    expect(replyText({ choices: [{ message: { content: "two" } }] })).toBe("two");
    expect(replyText({ response: " " })).toBeUndefined();
    expect(replyText(null)).toBeUndefined();
  });
});
