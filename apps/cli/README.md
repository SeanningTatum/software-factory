# create-software-factory

A software factory for Cloudflare Workers, made to be run with Claude Code. You compose a product
from blocks (a database, sign-in, billing, file uploads, background jobs). The factory wires them
together, tests them and deploys the result, and the same blocks, checks and workflows keep
working on the project after day one, for you and for a coding agent.

Today it makes one kind of product: a SaaS on [TanStack Start](https://tanstack.com/start).

## Install

You need Node 20.19 or newer, [Bun](https://bun.sh) 1.4 or newer, and git.

```bash
npm install -g @seanningtatum/create-software-factory
bun add -g @seanningtatum/create-software-factory
pnpm add -g @seanningtatum/create-software-factory
```

Then, in any folder:

```bash
create-software-factory my-saas
```

Or run it once without installing: `npm create @seanningtatum/software-factory@latest`,
`bun create @seanningtatum/software-factory` or `pnpm create @seanningtatum/software-factory`.

## What it asks

Where the project goes, its name, and which features you want. Then it copies the template,
installs packages, sets up a local database and makes the first commit. It offers to create the
Cloudflare side for staging and production and a GitHub repository with branch rules; both can
wait. To skip the questions:

```bash
create-software-factory my-saas --features db,auth,uploads --yes
```

## Features

Every project gets the home page and health check, the UI components, the cookie consent banner,
analytics, and logging with error reports. You choose the rest:

| Feature      | What you get                                                               | Needs       |
| ------------ | -------------------------------------------------------------------------- | ----------- |
| `db`         | A Cloudflare D1 database through Drizzle, with tests that run real SQL.    |             |
| `auth`       | Email and password sign-in with Better Auth, sessions, and rate limits.    | `db`        |
| `billing`    | Stripe subscriptions: checkout, the customer portal and webhooks.          | `auth`      |
| `uploads`    | Per-user file uploads to R2, checked for size and type, with a rate limit. | `auth`      |
| `ai`         | Workers AI through an AI Gateway, with a rate-limited sample chat page.    | `auth`      |
| `kv`         | A Workers KV store behind a typed service, with a read-through cache.      |             |
| `workflows`  | The pieces a durable Cloudflare Workflow is built from.                    |             |
| `onboarding` | An example feature: a durable onboarding workflow you make your own.       | `workflows` |

## Commands

| Command                 | What it does                                                       |
| ----------------------- | ------------------------------------------------------------------ |
| `create [dir]`          | Create a project. The default: `create-software-factory my-saas`.  |
| `add <feature>`         | Add a feature, and the features it needs, to this project.         |
| `remove <feature>`      | Remove a feature and everything it owns.                           |
| `setup`                 | Create the Cloudflare resources, migrate, set secrets and deploy.  |
| `github`                | Put the project on GitHub with branch rules and deploy settings.   |
| `harness check \| sync` | Show local edits to `.claude/`, or update it from this CLI's copy. |

`create-software-factory --help` lists every flag. The wizard, step by step, is in the
[repository's README](https://github.com/SeanningTatum/software-factory#readme).
