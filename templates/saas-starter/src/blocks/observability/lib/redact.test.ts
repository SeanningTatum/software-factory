// software-factory-lint allow comments
import { describe, expect, it } from "vitest";
import { redact, redactText } from "./redact.ts";

describe("redactText", () => {
  it.each([
    ["Authorization: Bearer abc.def.ghi", "[redacted]"],
    ["token=supersecret123", "token=[redacted]"],
    [
      "/cb?access_token=abc&client_secret=zzz&refresh_token=rrr",
      "/cb?access_token=[redacted]&client_secret=[redacted]&refresh_token=[redacted]",
    ],
    ["postgres://user:pa55@db.example.com/app", "postgres://[redacted]@db.example.com/app"],
    // Built from parts: GitHub refuses a push that holds a literal key, even a documented fake.
    [`key ${["sk", "test", "a1B2c3D4e5F6g7H8i9J0k1L2"].join("_")}`, "[redacted-key]"],
    ["jwt eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.sig_nature", "[redacted-jwt]"],
  ])("removes secrets from %s", (input, expected) => {
    expect(redactText(input)).toContain(expected);
  });

  it("hashes emails the same way every time, ignoring case", () => {
    const a = redactText("signed up: Ada@Example.com");
    const b = redactText("signed up: ada@example.com");
    expect(a).toMatch(/email:[0-9a-f]{16}/);
    expect(a).toBe(b);
    expect(a).not.toContain("example.com");
  });

  it("returns at once from a long line with no address in it", () => {
    const line = `${"a.".repeat(100_000)} ${"b".repeat(100_000)}`;
    expect(redactText(line)).toBe(line);
  });
});

describe("redact", () => {
  it("blanks sensitive keys at any depth and keeps the rest", () => {
    expect(redact({ user: { id: "u1", password: "x" }, headers: { cookie: "a=b" }, n: 3 })).toEqual(
      {
        user: { id: "u1", password: "[redacted]" },
        headers: { cookie: "[redacted]" },
        n: 3,
      },
    );
  });

  it("blanks keys that hold a secret word anywhere in the name", () => {
    expect(
      redact({
        accessToken: "a",
        "x-api-key": "b",
        refresh_token: "c",
        sessionId: "d",
        "set-cookie": "e",
        name: "Ada",
      }),
    ).toEqual({
      accessToken: "[redacted]",
      "x-api-key": "[redacted]",
      refresh_token: "[redacted]",
      sessionId: "[redacted]",
      "set-cookie": "[redacted]",
      name: "Ada",
    });
  });

  it("does not return raw values below the depth limit", () => {
    let nested: unknown = { password: "deep" };
    for (let i = 0; i < 10; i++) nested = { inner: nested };
    expect(JSON.stringify(redact(nested))).not.toContain("deep");
    expect(JSON.stringify(redact(nested))).toContain("[truncated]");
  });
});
