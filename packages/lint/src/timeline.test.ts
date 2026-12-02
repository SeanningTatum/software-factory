import { describe, expect, test } from "bun:test";
import { defaultFeatureLayout as layout } from "./config.ts";
import { newEntries, timelineProblems, touchedFeatures } from "./timeline.ts";

const doc = (generated: string, hand: string) =>
  `<!-- generated:start -->\n${generated}\n<!-- generated:end -->\n\n## Decisions\n${hand}\n\n## History\n`;

describe("newEntries", () => {
  test("finds dated lines added by hand", () => {
    const before = doc("# KV", "- 2026-11-24 — Old. Why: x.");
    const after = doc("# KV", "- 2026-11-25 — New. Why: y.\n- 2026-11-24 — Old. Why: x.");
    expect(newEntries(before, after)).toEqual(["- 2026-11-25 — New. Why: y."]);
  });

  test("ignores the generated and machines blocks and undated lines", () => {
    const before = doc("# KV", "");
    const after = `${doc("# KV\n- 2026-11-25 — in the generated part", "- not dated")}\n<!-- machines:start -->\n- 2026-11-25 — x\n<!-- machines:end -->\n`;
    expect(newEntries(before, after)).toEqual([]);
  });

  test("counts every line of a new timeline", () => {
    expect(newEntries(undefined, doc("# KV", "- 2026-11-24 — First."))).toEqual([
      "- 2026-11-24 — First.",
    ]);
  });
});

describe("touchedFeatures", () => {
  test("groups changes by feature and leaves out TIMELINE.md", () => {
    const changed = [
      "src/features/kv/api/key-value.ts",
      "src/features/kv/TIMELINE.md",
      "src/features/db/TIMELINE.md",
      "src/app/env.ts",
      "src/features/kv/layer.ts",
      "src/features/README.md",
    ];
    expect([...touchedFeatures(layout, changed)]).toEqual([
      ["src/features/kv", ["api/key-value.ts", "layer.ts"]],
    ]);
  });

  test("keys each feature by its folder and leaves out blocks/shared", () => {
    const changed = [
      "src/blocks/kv/api/key-value.ts",
      "src/blocks/kv/TIMELINE.md",
      "src/blocks/shared/call.ts",
      "src/blocks/README.md",
      "src/features/auth/api/auth.ts",
    ];
    expect([...touchedFeatures(layout, changed)]).toEqual([
      ["src/blocks/kv", ["api/key-value.ts"]],
      ["src/features/auth", ["api/auth.ts"]],
    ]);
  });
});

describe("timelineProblems", () => {
  const changed = ["src/features/kv/api/key-value.ts", "src/features/db/api/database.ts"];

  test("passes when each changed feature has a new line", () => {
    const timelines = new Map([
      [
        "src/features/kv",
        { before: doc("", ""), after: doc("", "- 2026-11-25 — Cache misses. Why: x.") },
      ],
      ["src/features/db", { before: undefined, after: doc("", "- 2026-11-25 — First.") }],
    ]);
    expect(timelineProblems(layout, changed, timelines)).toEqual([]);
  });

  test("fails a feature whose timeline only changed in the generated part", () => {
    const timelines = new Map([
      ["src/features/kv", { before: doc("# KV", ""), after: doc("# KV v2", "") }],
      ["src/features/db", { before: doc("", ""), after: doc("", "- 2026-11-25 — x") }],
    ]);
    expect(timelineProblems(layout, changed, timelines)).toEqual([
      {
        feature: "src/features/kv",
        message:
          'src/features/kv changed (api/key-value.ts) with no new line in src/features/kv/TIMELINE.md. Add "- YYYY-MM-DD — what and why" under ## Decisions or ## History.',
      },
    ]);
  });

  test("skips a removed feature and a change only to TIMELINE.md", () => {
    const timelines = new Map([["src/features/kv", { before: doc("", ""), after: undefined }]]);
    const onlyTimeline = ["src/features/db/TIMELINE.md", ...changed.slice(0, 1)];
    expect(timelineProblems(layout, onlyTimeline, timelines)).toEqual([]);
  });
});
