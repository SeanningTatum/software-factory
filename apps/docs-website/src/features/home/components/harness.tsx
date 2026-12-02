const PIECES: ReadonlyArray<readonly [name: string, what: string]> = [
  ["CLAUDE.md", "The house rules, read at the start of every session. The gates check each one."],
  ["/check", "Runs every gate and fixes each failure at its cause until all of them pass."],
  [
    "/foundation",
    "Interviews you about the product and writes docs/product/FOUNDATION.md once you agree.",
  ],
  ["harness sync", "Updates .claude/ from the CLI you run and keeps any file you edited."],
];

export function Harness() {
  return (
    <ul className="mt-10 border-t">
      {PIECES.map(([name, what]) => (
        <li
          key={name}
          className="grid gap-x-4 gap-y-1 border-b py-3.5 text-[0.9375rem] text-muted-foreground sm:grid-cols-[11rem_1fr]"
        >
          <code className="font-mono text-foreground">{name}</code>
          {what}
        </li>
      ))}
    </ul>
  );
}
