const STARTS: ReadonlyArray<readonly [start: string, again: string]> = [
  [
    "A blank folder",
    "You set up the build, the database and the deploy by hand, as you did last time.",
  ],
  [
    "Another starter",
    "Gives you a framework and its defaults. You add Cloudflare, your checks and your agent setup each time.",
  ],
  [
    "A SaaS template",
    "Gives you a working app built on its author's choices. You cut what you don't need and bring your own tools in again.",
  ],
  [
    "Skills, one by one",
    "You find each one on GitHub, run it by hand and wire it to the others again.",
  ],
];

export function Problem() {
  return (
    <dl className="mt-12 grid gap-x-20 md:grid-cols-2">
      {STARTS.map(([start, again]) => (
        <div key={start} className="grid gap-x-4 gap-y-1 border-b py-4 sm:grid-cols-[10rem_1fr]">
          <dt className="font-medium">{start}</dt>
          <dd className="text-[0.9375rem] text-muted-foreground">{again}</dd>
        </div>
      ))}
    </dl>
  );
}
