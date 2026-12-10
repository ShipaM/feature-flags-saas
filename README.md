# Feature Flags SaaS

A multi-tenant service for managing feature flags. Teams create projects, define flags per environment (`dev`, `staging`, `prod`), roll them out to a percentage of users, and read them from their own apps through a small public API or the [JavaScript SDK](https://github.com/ShipaM/feature-flags-sdk).

**Live demo:** <https://feature-flags-saas.vercel.app> (sign up at `/signup`, no invitation needed)

[![CI](https://github.com/ShipaM/feature-flags-saas/actions/workflows/ci.yml/badge.svg)](https://github.com/ShipaM/feature-flags-saas/actions/workflows/ci.yml)
![Next.js 16](https://img.shields.io/badge/Next.js-16-black)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)
![PostgreSQL 16](https://img.shields.io/badge/PostgreSQL-16-336791)
![Redis 7](https://img.shields.io/badge/Redis-7-dc382d)

## Table of contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Quick start](#quick-start)
- [Configuration](#configuration)
- [API documentation (Swagger)](#api-documentation-swagger)
- [Using the flags API](#using-the-flags-api)
- [Roles and permissions](#roles-and-permissions)
- [Scripts](#scripts)
- [Testing](#testing)
- [Project structure](#project-structure)
- [Architecture notes](#architecture-notes)
- [Deployment](#deployment)
- [Known limitations](#known-limitations)
- [Related projects](#related-projects)
- [License](#license)

## Features

- **Self-service sign-up.** Creating an account creates an organization and makes you its owner.
- **Invitations.** The owner creates a one-time link (valid for 7 days) in **Settings** to add people to the organization.
- **Usage.** Monthly flag reads against the plan limit, shown to the owner.
- **Multi-tenancy.** One shared schema; every query is scoped by `organization_id`. A project of another organization looks like a missing one. See [ADR-001](docs/adr/multitenancy.md).
- **Flags per environment.** On/off switch plus a rollout percentage from 0 to 100. Keys use lowercase letters, digits, hyphens and underscores (`new_checkout`).
- **Deterministic rollout.** The same user always lands in the same bucket (FNV-1a hash, 100 buckets), on the server and in the SDK. See [ADR-002](docs/adr/rollout-hashing.md).
- **API keys.** Created per project and environment, shown once, stored only as a SHA-256 hash. Keys can be revoked or rotated.
- **Audit log.** An append-only history of project, flag, API key, member and invitation changes (database triggers reject `UPDATE`, `DELETE` and `TRUNCATE`).
- **Public read API** with ETag/304 caching, per-key rate limits and a stale-cache fallback when the database is down.
- **Accessible UI.** Labelled sliders, announced errors, captioned tables, page titles for every page.

## Tech stack

| Area | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| API | tRPC 11 for the dashboard, a REST route for the public flags API |
| Validation | Zod 4 |
| Database | PostgreSQL 16 with Drizzle ORM and SQL migrations |
| Cache and limits | Redis 7 via `ioredis` |
| Auth | Better Auth (email and password, database sessions) |
| UI | Tailwind CSS, shadcn/ui, TanStack Query |
| Tests | Vitest (real Postgres and Redis for server tests), Testing Library and axe-core for components |

## Quick start

### Prerequisites

- Node.js 20.9 or newer (verified on Node 22) and npm
- Docker with Compose (for Postgres and Redis)

### 1. Install

```bash
git clone https://github.com/ShipaM/feature-flags-saas.git
cd feature-flags-saas
npm install
```

### 2. Configure

Create a `.env` file in the project root (it is git-ignored):

```dotenv
# Used by docker-compose.yml
DATABASE_USER=flags
DATABASE_PASSWORD=change-me
DATABASE_NAME=flags
REDIS_PASSWORD=change-me-too

# Used by the app
DATABASE_URL=postgres://flags:change-me@localhost:5433/flags
REDIS_URL=redis://:change-me-too@localhost:6379
BETTER_AUTH_SECRET=replace-with-at-least-32-random-characters
BETTER_AUTH_URL=http://localhost:3000
```

Generate a secret with `openssl rand -base64 32`. Postgres is published on host port **5433**, Redis on **6379**.

### 3. Start the databases and apply migrations

```bash
docker compose up -d
npm run db:migrate
```

### 4. Run the app

```bash
npm run dev
```

Open <http://localhost:3000/signup>, create an organization, then:

1. On **Projects**, press **New project**.
2. Open the project and create a few flags with **New flag**.
3. Open **API keys**, create a key and copy it (it is shown only once).
4. Call the API, see [Using the flags API](#using-the-flags-api).

There is no seed script: every account is created through the sign-up form.

## Configuration

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | yes | PostgreSQL connection string |
| `REDIS_URL` | yes | Redis connection string, with the password |
| `BETTER_AUTH_SECRET` | yes | Signs sessions, at least 32 characters |
| `BETTER_AUTH_URL` | yes | Public base URL of the app, for example `http://localhost:3000` |
| `DATABASE_USER`, `DATABASE_PASSWORD`, `DATABASE_NAME`, `REDIS_PASSWORD` | for Docker | Read by `docker-compose.yml` |
| `CRON_SECRET` | in production | Protects `/api/cron/usage`; Vercel Cron sends it as `Authorization: Bearer <secret>`. Without it the route answers 401 |
| `FLAGS_CACHE_TTL_SECONDS` | no | How long flags are cached, 1–3600, default `60` |
| `FLAGS_STALE_TTL_SECONDS` | no | How long the copy used during a database outage lives, 60–604800, default `86400` |
| `DRIZZLE_LOG` | no | Set to `1` to log SQL text (parameter values are never logged) |

The app validates required variables at start-up and stops with a clear message if one is missing or malformed.

## Usage and billing

Flag reads (200 and 304) are counted in Redis and copied to the `usage_daily` table when the owner opens **Usage** and once a day by `/api/cron/usage` (see `vercel.json`). Set `CRON_SECRET` in production, otherwise the cron route answers 401. Plan limits are in `shared/constants/plans.ts`; exceeding one only shows a warning. No payments are processed.

## API documentation (Swagger)

Interactive docs for **every** endpoint (public API, Better Auth, all tRPC procedures, cron):

| What | Where |
| --- | --- |
| Swagger UI | [`/docs`](https://feature-flags-saas.vercel.app/docs) (local: http://localhost:3000/docs) |
| OpenAPI 3.1 JSON | [`/api/openapi.json`](https://feature-flags-saas.vercel.app/api/openapi.json) |

- Public API: click **Authorize**, paste an API key, then *Try it out* on `GET /api/v1/flags`.
- Dashboard API: run *Authentication → POST /api/auth/sign-in/email* first; the session cookie then works for every tRPC call.
- The spec lives in `lib/openapi/`. tRPC inputs are generated from the same Zod schemas the server validates with.
- `server/trpc/openapi-coverage.test.ts` fails when a procedure is added without docs, `lib/openapi/openapi.test.ts` validates the spec.

## Using the flags API

```http
GET /api/v1/flags
Authorization: Bearer ffk_prod_<key>
```

`/v1/flags` is rewritten to the same route. The key decides which project and environment you get; nothing in the request can change that.

```json
{
  "flags": {
    "new_checkout": { "enabled": true, "rollout": 25 },
    "dark-mode": { "enabled": false, "rollout": 0 }
  }
}
```

A user is in the rollout when the flag is `enabled` and their bucket (a hash of the user key and the flag key, 0–99) is below `rollout`. The SDK does this for you.

| Status | Meaning |
| --- | --- |
| `200` | Flags returned. Carries an `ETag` and `Cache-Control: private, max-age=30, stale-while-revalidate=60` |
| `304` | `If-None-Match` matched; no body |
| `401` | Missing, malformed, unknown or revoked key (`{"error":"invalid_api_key"}`) |
| `429` | Rate limit reached; see `Retry-After` |
| `503` | Database unavailable and no stale copy exists; retry after 5 seconds |
| `500` | Unexpected error |

**Limits and caching**

- 100 requests per minute per key; 20 failed authentications per minute per IP.
- Flags are cached in Redis for 60 seconds by default (`FLAGS_CACHE_TTL_SECONDS`) and API keys for 30 seconds. Changing a flag or revoking a key clears the cache.
- If the database is down, the last known good answer (up to 24 hours old by default, see `FLAGS_STALE_TTL_SECONDS`) is served with `X-Cache: stale` and `Cache-Control: no-store`.
- Rate limiting fails open: if Redis is unreachable, requests are allowed.
- Sign-in attempts per 15 minutes: 5 per email and address, 20 per address, 50 per email.
- Per address and hour: 5 sign-ups and 10 attempts to accept an invitation.

### With the SDK

```ts
import { getFlags } from "@maksymshypytsia/flags-sdk";

const flags = await getFlags({
  apiKey: process.env.FLAGS_API_KEY!,
  userKey: "user-42",
  baseUrl: "https://feature-flags-saas.vercel.app",
});

if (flags.isEnabled("new_checkout")) {
  // show the new checkout
}
```

See the [SDK README](https://github.com/ShipaM/feature-flags-sdk#readme) for options such as `timeoutMs`.

## Roles and permissions

A user belongs to exactly one organization and has one role.

| Role | What they can do |
| --- | --- |
| `owner` | Everything an admin can, plus change members' roles, invite people and see usage |
| `admin` | Create projects, flags and API keys, toggle and delete flags, read the audit log, list members |
| `developer` | Read projects and flags |
| `readonly` | Read production flags only |

Sign-up always creates a new organization and its `owner`. Other people join through an invitation: the owner creates a link in **Settings** and sends it to them (the app does not send email).

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run docs` | Open Swagger UI (http://localhost:3000/docs) in the browser; `npm run dev` must be running |
| `npm run build` / `npm start` | Production build and server |
| `npm run lint` | ESLint |
| `npm run db:generate` | Generate a SQL migration from `server/db/schema.ts` |
| `npm run db:migrate` | Apply migrations |
| `npm run db:studio` | Open Drizzle Studio |
| `npm test` | Server tests (needs Postgres and Redis) |
| `npm run test:watch` | Server tests in watch mode |
| `npm run test:components` | Component tests (jsdom, no database) |
| `npm run test:unit` | Pure unit tests in `lib/` |

## Testing

Server tests run against a real Postgres and Redis, so tests exercise actual SQL, triggers and caching.

1. Create `.env.test` (git-ignored):

   ```dotenv
   DATABASE_URL=postgres://flags:change-me@localhost:5433/flags_test
   BETTER_AUTH_SECRET=0123456789abcdef0123456789abcdef01
   BETTER_AUTH_URL=http://localhost:3000
   REDIS_URL=redis://:change-me-too@localhost:6379/1
   ```

   Use a separate database and Redis database number (`/1`): tests clear data.

2. Create the test database once: `node scripts/create-test-db.mjs`
3. Run `npm test`. Migrations are applied automatically before the run.
4. Run `npm run test:components` and `npm run test:unit` separately: they are **not** part of `npm test`.

GitHub Actions (`.github/workflows/ci.yml`) runs the type check, lint, all three test suites and the build on every pull request and on every push to `master`.

If type checking complains about `PageProps` or `LayoutProps` in a fresh clone, run `npx next typegen` first; Next.js generates those types.

## Project structure

```text
app/
  (auth)/            login, sign-up and invitation pages and server actions
  (dashboard)/       projects, flags, API keys, members, audit log, settings, usage
  api/
    v1/flags/        public flags API
    trpc/            tRPC endpoint for the dashboard
    auth/            Better Auth endpoint
    cron/usage/      daily copy of read counts to the database
    openapi.json/    OpenAPI 3.1 spec of the whole API
  docs/              Swagger UI (interactive API docs)
components/ui/       shadcn/ui primitives
hooks/               shared React hooks (shadcn/ui)
lib/                 rollout hashing, API key helpers, ETag, tRPC client, OpenAPI spec (lib/openapi)
server/
  auth/              Better Auth config, sessions, roles, sign-up, invitations, sign-in limit
  billing/           usage counts and plan limits
  cache/             Redis caches, stale fallback, rate limits, usage counter
  db/                Drizzle schema and client
  trpc/              routers, schemas, tenant helpers
  security/          structured security log
shared/              schemas and constants used by client and server
migrations/          SQL migrations
docs/adr/            architecture decision records
tests/               test setup and cross-cutting tests
```

## Architecture notes

- **Tenant isolation** is enforced in one place: every tRPC procedure gets a tenant helper that adds the organization filter, and cross-tenant lookups return `NOT_FOUND`.
- **Data integrity lives in the database too:** a `CHECK` constraint keeps `rollout` within 0–100 and triggers make `audit_logs` append-only (no `UPDATE`, `DELETE` or `TRUNCATE`).
- **Redis failures are non-fatal:** the client has no offline queue and a 500 ms command timeout; caching and rate limiting degrade instead of blocking requests.
- **Security log:** rejected keys, rate limits (including sign-in), database outages and stale answers are written as JSON lines (`console.warn`) without secrets.
- **Errors in production** hide internal messages from tRPC responses.

## Deployment

The app is a standard Next.js project and runs on Vercel or any Node host.

1. Provide PostgreSQL 16 and Redis 7 reachable from the app.
2. Set `DATABASE_URL`, `REDIS_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` (the public https URL) and `CRON_SECRET` (a random string, at least 16 characters).
3. Run `npm run db:migrate` against the production database before the first start and after each schema change.
4. Build with `npm run build` and start with `npm start`.

## Known limitations

- Invitation links are not emailed: the owner copies and sends them.
- A user belongs to one organization; an email that already has an account cannot accept an invitation.
- Members cannot be removed, and organizations and projects cannot be renamed or deleted.
- Sign-up does not verify email addresses.
- No password reset.
- Rate limits take the client address from `x-forwarded-for`; check this on hosts other than Vercel.
- Plan limits only show a warning. No payments are processed and there is no screen for changing the plan.
- Read counts that have not yet been copied to the database are lost if Redis loses its data.
- The SDK has no automatic retry after 429 or 503; a later `getFlags()` call tries again.

## Related projects

- [feature-flags-sdk](https://github.com/ShipaM/feature-flags-sdk): the JavaScript and TypeScript client (`@maksymshypytsia/flags-sdk`).

## License

[MIT](LICENSE)
