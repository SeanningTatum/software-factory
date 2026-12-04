import { describe, expect, it } from "vitest";
import { FAQ_DATA, FAQS } from "./faqs.ts";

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

  it("gives search engines every question with its answer", () => {
    expect(FAQ_DATA.mainEntity).toHaveLength(FAQS.length);
    expect(FAQ_DATA.mainEntity[0]).toEqual({
      "@type": "Question",
      name: FAQS[0]?.[0],
      acceptedAnswer: { "@type": "Answer", text: FAQS[0]?.[1] },
    });
  });
});
