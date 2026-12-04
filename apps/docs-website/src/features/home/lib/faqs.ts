export const FAQS: ReadonlyArray<readonly [question: string, answer: string]> = [
  [
    "What is Software Factory?",
    "Software Factory is an open-source CLI that builds a SaaS for Cloudflare Workers from the blocks you pick, such as a database, sign-in and billing. Each project comes with its tests, the checks that hold the code to its rules, and workflows for Claude Code. One command starts each new idea from a factory of its own.",
  ],
  [
    "What stack does Software Factory use?",
    "Software Factory projects run TanStack Start and React on Cloudflare Workers, with server code written in Effect and every user flow built as an XState machine. Optional blocks add a D1 database through Drizzle, Workers KV, file uploads to R2, Cloudflare Workflows, sign-in with Better Auth and billing with Stripe.",
  ],
  [
    "Is Software Factory free?",
    "Software Factory is free and open source, and it will never have a hosted or paid version. You install the CLI from npm, and each project it makes lives in your own repository.",
  ],
  [
    "Do I need a Cloudflare account to try Software Factory?",
    "You can start a Software Factory project without a Cloudflare account, because wrangler runs the database, KV and file storage on your laptop. You need Node 20.19 or newer, Bun 1.4 or newer, and git. When you want to deploy, bun run setup creates the Cloudflare side and ships it.",
  ],
  [
    "Can I deploy Software Factory to a host other than Cloudflare?",
    "Software Factory builds for Cloudflare Workers only, and it will stay that way. One host lets every block run locally through wrangler with the same API it uses in production. Services that are not hosts, such as Stripe, are fine. The project is independent and not affiliated with Cloudflare.",
  ],
  [
    "How is Software Factory different from other starters or a SaaS template?",
    "Software Factory keeps its CLI inside each project, so you can add or remove a block such as billing long after the first commit. Before each Software Factory release, every combination of blocks is built and passes the same gates. Each project can also include CI, deploy pipelines and proven workflows for Claude Code.",
  ],
  [
    "Do I need Claude Code to use Software Factory?",
    "Software Factory works without Claude Code. Its workflows live in one folder, .claude/, that the CLI adds when you say yes, and the --no-claude flag leaves it out. The app, its tests and its checks run the same either way.",
  ],
  [
    "Can I add or remove a feature after the project exists?",
    "Software Factory lets you add or remove a block at any time with create-software-factory add or remove. Adding billing also brings in auth and db, which it needs. Removing a block takes out every file it owns, once no other block still needs it.",
  ],
];

export const FAQ_DATA = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQS.map(([question, answer]) => ({
    "@type": "Question",
    name: question,
    acceptedAnswer: { "@type": "Answer", text: answer },
  })),
};
