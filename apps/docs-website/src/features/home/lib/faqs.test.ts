import { describe, expect, it } from "vitest";
import { FAQS } from "./faqs.ts";

const words = (text: string) => text.split(/\s+/).filter(Boolean).length;

describe("FAQS", () => {
  it("keeps every answer quotable on its own", () => {
    for (const [, answer] of FAQS) {
      expect(words(answer)).toBeLessThanOrEqual(60);
      expect(answer.split(". ")[0]).toContain("Software Factory");
    }
  });

  it("asks each question once", () => {
    const questions = FAQS.map(([question]) => question);
    expect(new Set(questions).size).toBe(questions.length);
  });
});
