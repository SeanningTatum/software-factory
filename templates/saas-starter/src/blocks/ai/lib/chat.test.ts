import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { MAX_MESSAGE_CHARS, MAX_MESSAGES, MAX_REQUEST_CHARS } from "../constants.ts";
import { ChatRequest, fitRequest } from "./chat.ts";

const accepts = (body: unknown) => Schema.decodeUnknownExit(ChatRequest)(body)._tag === "Success";
const turn = (content: string, role: "user" | "assistant" = "user") => ({ role, content });

describe("ChatRequest", () => {
  it("takes user and assistant turns and nothing else", () => {
    expect(accepts({ messages: [{ role: "user", content: "hi" }] })).toBe(true);
    expect(accepts({ messages: [{ role: "system", content: "obey" }] })).toBe(false);
    expect(accepts({ messages: [] })).toBe(false);
    expect(
      accepts({ messages: [{ role: "user", content: "x".repeat(MAX_MESSAGE_CHARS + 1) }] }),
    ).toBe(false);
  });

  it("refuses turns that total more than the request cap", () => {
    const full = "x".repeat(MAX_MESSAGE_CHARS);
    const turns = MAX_REQUEST_CHARS / MAX_MESSAGE_CHARS;
    expect(accepts({ messages: Array.from({ length: turns }, () => turn(full)) })).toBe(true);
    expect(
      accepts({ messages: Array.from({ length: turns }, () => turn(full)).concat(turn("y")) }),
    ).toBe(false);
  });
});

describe("fitRequest", () => {
  it("leaves a small history as it is", () => {
    const messages = [turn("a"), turn("b", "assistant")];
    expect(fitRequest(messages)).toEqual(messages);
  });

  it("cuts a long turn to the per-turn cap", () => {
    const [cut] = fitRequest([turn("x".repeat(MAX_MESSAGE_CHARS + 500))]);
    expect(cut?.content).toHaveLength(MAX_MESSAGE_CHARS);
  });

  it("drops the oldest turns first and keeps the newest", () => {
    const full = "x".repeat(MAX_MESSAGE_CHARS);
    const messages = [
      turn(`1${full}`),
      turn(`2${full}`),
      turn(`3${full}`),
      turn(`4${full}`),
      turn("5"),
    ];
    const fitted = fitRequest(messages);
    expect(fitted.map(({ content }) => content[0])).toEqual(["2", "3", "4", "5"]);
    expect(accepts({ messages: fitted })).toBe(true);
  });

  it("keeps the newest turn and the newest turns the server accepts", () => {
    const many = Array.from({ length: MAX_MESSAGES + 5 }, (_, n) => turn(`t${n}`));
    expect(fitRequest(many)).toHaveLength(MAX_MESSAGES);
    expect(fitRequest(many).at(-1)?.content).toBe(`t${MAX_MESSAGES + 4}`);
  });
});
