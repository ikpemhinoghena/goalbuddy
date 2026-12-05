# GoalBuddy

GoalBuddy is a goal planner and progress tracker for students, professionals, and individuals. It helps turn ambitions into manageable milestones and tasks, with manual planning as the core and optional AI assistance planned for a later release. This repository is the BYU-Idaho WDD 430 team project.

## Purpose, audience and value

People with academic, professional, or personal goals often lose track of the small steps that make them happen. GoalBuddy gives each person a private, calm space to name a goal, break it into milestones and tasks, and see progress based on the work they actually complete.

## Current status

Week 06 adds shared mutation rate limits in commit `86327f1` on `feature/w06-mutation-rate-limits`. The open [Week 06 PR #28](https://github.com/ikpemhinoghena/goalbuddy/pull/28) targets `feature/w05-milestones-and-tasks` to isolate its changes from the unmerged Week 05 work. It is not integrated into `main`. After the prerequisite branch is reviewed and integrated into `main`, retarget the Week 06 PR and recheck its diff before review or merge.

[Week 05 PR #27](https://github.com/ikpemhinoghena/goalbuddy/pull/27) is open into `main`, with Jackson (`Jctman5`) requested as reviewer. The [handoff](docs/w05-handoff.md) contains the verified submission links and remaining manual tasks.

The public Production site is [https://goalbuddy.vercel.app](https://goalbuddy.vercel.app), deployed from `feature/w06-mutation-rate-limits` at commit `62717c7`. The latest Vercel deployment is Ready. The release branch is not integrated into `main`; [PR #28](https://github.com/ikpemhinoghena/goalbuddy/pull/28) remains open against `feature/w05-milestones-and-tasks`.

- **Sign-in with GitHub (Auth.js v5).** The first sign-in creates a GoalBuddy profile. Sessions are stored server-side, expire after 24 hours (absolute) or 2 hours of inactivity, and are revoked on sign-out.
- **Profile management.** Signed-in users can update their display name and time zone at `/profile`.
- **Goal CRUD.** Signed-in users can create, list, view, edit, and delete their own goals at `/goals`. Edits use revision checks, and deletion requires confirmation in a dialog that states the impact on child records.
- **PostgreSQL schema.** The schema covers users, sessions, goals, milestones, and tasks. It enforces ownership, parent integrity, cascade rules, and completion consistency.
- **Route handlers.** Handlers under `app/api/` validate input server-side, return safe errors, check same-origin requests on every mutation, and send `Cache-Control: no-store` on private responses.
- **Mutation rate limits (#23).** PostgreSQL counters enforce 60 attempts per user and 180 per IP in independent 60-second windows across profile, goal, milestone and task writes. Limited requests receive 429 and `Retry-After`; reads and sign-out remain available. See [Week 06 design and evidence](docs/w06-handoff.md).

- **Milestones and tasks (#10, #11).** Create, view, edit and delete milestones and tasks under an owned goal. Tasks can belong directly to a goal or to one of its milestones. Complete and reopen tasks; move them between milestones within the same goal.
- **Progress (#12, #13).** Goal, milestone and private dashboard summaries derive progress from saved tasks. Account progress weights task counts; overdue dates use the profile time zone.
- **Metadata.** Public branding, a 1200 × 630 Open Graph image, favicon, page descriptions and generic private-page titles. Private routes use `noindex, nofollow` and never put record titles in metadata.

The dedicated production PostgreSQL database is configured and the idempotent schema migration has been applied. Production has the required Auth.js environment variables, and the GitHub authorization request now reaches GitHub with the expected callback. A user did not authorize sign-in during verification, so account creation, session exchange, authenticated production CRUD and logout have not been verified. Hosted rate-limit behavior also remains unverified. Tags and AI drafts remain unimplemented. See [Week 05 verification](docs/w05-verification.md), [Week 06 handoff](docs/w06-handoff.md), and the [final submission record](docs/final-submission.md) for evidence and remaining manual checks.

## MVP scope

| Priority | Capability                                                                                                                                  |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| P1       | Authentication/profile, private user-owned goals, goal/milestone/task CRUD, completion/reopening, basic task-derived progress and dashboard |
| P2       | Tags/filtering, organization and enhanced dashboard visuals                                                                                 |
| P3       | Optional AI roadmap drafts that users review, edit, accept or reject                                                                        |

AI must never block manual planning. Public sharing, notifications, payments and team-owned goal records are outside the MVP.

## Stack

| Area           | Choice                                                                                                                        |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Framework      | Next.js 16.4.6 App Router with Cache Components and Partial Prefetching, React 19.3.0, strict TypeScript                      |
| Styling        | Tailwind CSS 4.3.3 with tokens in `app/globals.css` and the [design system](docs/design-system.md)                            |
| Authentication | Auth.js v5 (`next-auth@5.0.0-beta.32`) with the GitHub OAuth provider, JWT cookie plus server-side session table              |
| Database       | PostgreSQL through `pg`; any managed PostgreSQL host (for example Neon or Supabase) works through `DATABASE_URL`              |
| Testing        | Node's built-in test runner through `tsx`, against an in-memory PostgreSQL ([PGlite](https://pglite.dev)) with no credentials |
| Tooling        | ESLint 9, Prettier 3, npm lockfile                                                                                            |
| Deployment     | Vercel; public Production alias and unmerged release-candidate source are recorded in the Week 06 handoff                     |

Read the installed Next.js guides under `node_modules/next/dist/docs/` before coding, as required by `AGENTS.md`.

## Installation and local development

```powershell
npm.cmd ci
npm.cmd run dev
```

On shells without PowerShell's script-launch restriction, `npm` and `npx` work normally. Without environment variables the public pages work and sign-in shows that it is not configured.

### Environment variables

Create `.env.local` (ignored by Git) with:

| Variable             | Purpose                                                                                                                    |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`       | PostgreSQL connection string                                                                                               |
| `DATABASE_POOL_MAX`  | Optional connection pool size, default 5                                                                                   |
| `AUTH_SECRET`        | Random secret for Auth.js and domain-separated rate-limit HMAC keys; identical across instances sharing a database         |
| `AUTH_GITHUB_ID`     | GitHub OAuth App client ID                                                                                                 |
| `AUTH_GITHUB_SECRET` | GitHub OAuth App client secret                                                                                             |
| `AUTH_TRUST_HOST`    | Set to `true` when self-hosting outside Vercel                                                                             |
| `SITE_URL`           | Optional verified public origin for absolute metadata URLs; otherwise uses Vercel's deployment URL, then local development |

Create a GitHub OAuth App with the callback URL `http://localhost:3000/api/auth/callback/github` for local development, and a separate app or callback for each deployed URL. Never commit secrets or expose them to client components.

Apply the schema once per database. It is idempotent:

```powershell
npm.cmd run db:migrate
```

Run the migration again before deploying Week 06: it adds `mutation_rate_limits` and an expiry index without replacing existing records. The limiter uses database time and atomic counters, not instance memory. At most 100 counters expired for over one day are removed per mutation; inactive databases need maintenance to remove retained hashes.

On Vercel, the server uses the validated `x-vercel-forwarded-for` address only when `VERCEL=1`, following [Vercel's header contract](https://vercel.com/docs/headers/request-headers). Local development ignores forwarded headers and shares one IP bucket. Production hosting outside Vercel requires a reviewed ingress adapter; authenticated writes currently fail closed there. Do not manually set `VERCEL=1` on an untrusted server. Missing storage, secret or trusted IP returns generic 503 without executing a mutation. Verify trusted ingress on the actual deployment before enabling real users.

### Commands

| Command                | Purpose                                                                  |
| ---------------------- | ------------------------------------------------------------------------ |
| `npm run dev`          | Start development server                                                 |
| `npm run build`        | Build production application                                             |
| `npm run start`        | Serve an existing production build                                       |
| `npm run lint`         | ESLint                                                                   |
| `npx next typegen`     | Generate Next.js route types before standalone type checking             |
| `npx tsc --noEmit`     | Strict TypeScript check after type generation                            |
| `npm test`             | Validation, persistence, ownership and API tests on in-memory PostgreSQL |
| `npm run db:migrate`   | Apply the database schema using `DATABASE_URL`                           |
| `npm run format:check` | Check formatting                                                         |
| `npm run format`       | Format repository; review scope before running                           |

## Deployment

The public Production alias is [https://goalbuddy.vercel.app](https://goalbuddy.vercel.app). It currently serves commit `62717c7` from `feature/w06-mutation-rate-limits`; Vercel reports the deployment Ready. This is an unmerged release candidate, not a deployment from `main`. PR #28 remains open and targets the Week 05 feature branch to isolate its changes.

The existing Vercel project uses Node 24.x. A dedicated Neon PostgreSQL database is configured and the idempotent schema migration has been applied. Production environment variables are managed in Vercel and are not stored in this repository. Required application variables are `DATABASE_URL`, `AUTH_SECRET`, `AUTH_GITHUB_ID` and `AUTH_GITHUB_SECRET`; `SITE_URL` is set to the stable production origin. Vercel supplies `VERCEL=1` for the trusted ingress check.

The GitHub OAuth authorization request was verified to use GitHub's authorization endpoint and the callback `https://goalbuddy.vercel.app/api/auth/callback/github`. The Client ID formatting issue was corrected in Vercel and the deployment was rebuilt. No one completed authorization, so the Client Secret exchange, first sign-in, session creation and authenticated production features are not verified.

To deploy another revision:

1. Use the existing feature branch or a reviewed release branch and deploy an exact committed revision.
2. Set the required environment variables securely in the existing Vercel project.
3. Apply the idempotent schema with `npm run db:migrate` against the intended database.
4. Configure the GitHub OAuth App callback to the exact HTTPS origin followed by `/api/auth/callback/github`.
5. Verify the new deployment and authenticated flows before claiming production acceptance.

Direct deployment of a feature branch has not changed or bypassed GitHub protection on `main`. The dependency PRs remain open; see [the Week 05 handoff](docs/w05-handoff.md) and [Week 06 handoff](docs/w06-handoff.md). PR #26 remains a separate line-ending blocker and was not modified.

### Grader access

At [https://goalbuddy.vercel.app/login](https://goalbuddy.vercel.app/login), a grader can use their own GitHub account; no shared account or administrator credentials are needed. First sign-in is designed to create a private GoalBuddy profile. After sign-in, test profile settings, goal/milestone/task management, task completion and reopening, and task-derived dashboard progress. Protected pages and APIs require a session, and each account can access only its own records. The OAuth authorization request reaches GitHub, but the callback and authenticated production flows remain unverified because no one completed authorization during this verification.

## API

All endpoints are same-origin JSON endpoints that require a signed-in session.

- **Mutations** must send `Content-Type: application/json` with a body no larger than 64 KiB, from the GoalBuddy origin.
- **Responses** carry `Cache-Control: no-store`.
- **Errors** use the shape `{ "error": { "code", "message", "fields"? } }`.

| Method             | Path                                           | Body                                                                              | Success                                              |
| ------------------ | ---------------------------------------------- | --------------------------------------------------------------------------------- | ---------------------------------------------------- |
| `GET`              | `/api/goals`                                   | Query `limit` (1–50, default 20) and optional `cursor`                            | `200 { goals, nextCursor }`, newest first            |
| `POST`             | `/api/goals`                                   | `{ title, description?, targetDate? }`                                            | `201 { goal }`                                       |
| `GET`              | `/api/goals/{goalId}`                          | none                                                                              | `200 { goal }`                                       |
| `PUT`              | `/api/goals/{goalId}`                          | `{ title, description?, targetDate?, revision }`                                  | `200 { goal }` with revision incremented             |
| `DELETE`           | `/api/goals/{goalId}`                          | `{ revision }`                                                                    | `200 { deleted: { id, milestones, tasks } }`         |
| `GET`              | `/api/profile`                                 | none                                                                              | `200 { profile }`                                    |
| `PUT`              | `/api/profile`                                 | `{ displayName, timezone, revision }`                                             | `200 { profile }`                                    |
| `GET/POST`         | `/api/auth/*`                                  | Managed by Auth.js                                                                | Sign-in, callback and sign-out                       |
| `GET/POST`         | `/api/goals/{goalId}/milestones`               | None / `{ title, description?, deadline? }`                                       | `200 { milestones, progress }` / `201 { milestone }` |
| `GET/PATCH/DELETE` | `/api/goals/{goalId}/milestones/{milestoneId}` | None / allowed changed fields plus `revision` / `{ revision }`                    | `200 { milestone }` / `200 { milestone }` / `204`    |
| `GET/POST`         | `/api/goals/{goalId}/tasks`                    | Optional `milestoneId` query / `{ title, description?, deadline?, milestoneId? }` | `200 { tasks, progress }` / `201 { task }`           |
| `GET/PATCH/DELETE` | `/api/goals/{goalId}/tasks/{taskId}`           | None / changed fields, optional `completed`, and `revision` / `{ revision }`      | `200 { task }` / `200 { task }` / `204`              |
| `GET`              | `/api/dashboard`                               | None                                                                              | `200 { goals, progress, overdueTasks }`              |

Field rules:

- `title` is trimmed and must be 1–120 characters.
- `description` may be up to 5,000 characters.
- `targetDate` is `YYYY-MM-DD` or `null`.
- `displayName` must be 1–80 characters.
- `timezone` must be a valid IANA time zone.
- `revision` is the current positive revision.

Unknown fields are rejected, including client-supplied `ownerId`.

Child PATCH requests preserve omitted fields and require at least one changed field plus the current child revision. `deadline: null` removes a deadline; `milestoneId: null` makes a task direct to its goal. Creation always starts incomplete. Completion timestamps are assigned by the server and retained for repeated completion with a current revision. Every child mutation locks and advances its goal revision; task changes also advance affected milestone revisions so deletion impact cannot silently become stale. Child lists currently return all records for the goal; the task filter does not change the returned goal-level progress summary.

| Status | Meaning                                                                                                         |
| ------ | --------------------------------------------------------------------------------------------------------------- |
| 400    | Malformed JSON                                                                                                  |
| 401    | No valid session                                                                                                |
| 403    | Cross-origin mutation                                                                                           |
| 404    | Missing, foreign, or malformed ID. These responses are identical, so they do not reveal whether a record exists |
| 409    | Stale revision                                                                                                  |
| 413    | Body larger than 64 KiB                                                                                         |
| 415    | Not JSON                                                                                                        |
| 422    | Invalid fields, including a target date earlier than existing milestone or task deadlines                       |
| 429    | Mutation quota exhausted; retry after the seconds in `Retry-After`                                              |
| 503    | Mutation protection is unavailable; no application mutation is executed                                         |

## Structure and documentation

- `app/(account)/`: sign-in, profile, and goal pages that require a session.
- `app/(workspace)/`: the authenticated dashboard with owned progress summaries.
- `app/api/`: route handlers.
- `components/`: layout, UI, goal, and profile components.
- `lib/validation/`: pure validation shared by the client and the server.
- `lib/server/`: server-only authentication, sessions, data access, schema, and HTTP helpers.
- `lib/models.ts`: domain types.
- `tests/`: automated tests.
- [Constitution](.specify/memory/constitution.md), [specification](specs/001-goalbuddy/spec.md), and [task backlog](specs/001-goalbuddy/tasks.md)
- [Implementation architecture](specs/001-goalbuddy/plan.md) and [data model](specs/001-goalbuddy/data-model.md)
- [Design system](docs/design-system.md)
- [Week 04 plan and status](docs/w04-plan.md) and [Week 04 verification](docs/w04-verification.md)
- [Week 03 verification](docs/w03-verification.md) and submission history in `docs/`
- [Copilot project instructions](.github/copilot-instructions.md)

## Known issues and limitations

- Production GitHub OAuth variables are configured and the authorization request has the correct endpoint, Client ID formatting and callback URI. No authorization or callback exchange was completed, so the Client Secret's validity, first sign-in, profile creation, sessions and logout remain unverified in production.
- Tags and AI drafts are not implemented. Milestone/task operations use the existing schema; no schema or dependency change was needed in Week 05.
- The production database schema is migrated, but no authenticated production database operation was completed. Shared mutation rate limiting passed automated tests; behavior with authenticated requests and trusted Vercel ingress is not verified in production. The limiter does not throttle Auth.js endpoints or implement the broader NFR-010 authentication requirement. Account deletion is not implemented.
- Final mobile Lighthouse was run on the public homepage in a clean headless Edge context. Manual screen-reader, 200% browser zoom and Chrome DevTools CSS Overview checks remain outstanding. Lighthouse results and the exact CSS Overview steps are in the [final submission record](docs/final-submission.md).
- The release branch remains unmerged. PR #28 depends on the existing Week 05 branch and must be retargeted and reviewed after prerequisites are integrated.
- On Windows with `core.autocrlf=true`, `npm run format:check` reports line-ending warnings for files in the working copy. The committed (LF) content passes Prettier.

## Repository workflow

Each change follows the same path:

1. Use an existing issue with acceptance criteria.
2. Work on a focused feature branch.
3. Open a PR targeting `main`.
4. Before review, run lint, type checks, tests and a production build.
5. Merge only after a real approving review. The `main` ruleset requires one approval and blocks deletion and non-fast-forward updates.

Week 03 and Week 04 branch from earlier unmerged feature branches to preserve Week 02 specifications and setup. This is an intentional, disclosed exception to branching from `main`. The open dependency chain is:

- [#1](https://github.com/ikpemhinoghena/goalbuddy/pull/1) setup into `main`
- [#2](https://github.com/ikpemhinoghena/goalbuddy/pull/2) documentation into setup
- [#18](https://github.com/ikpemhinoghena/goalbuddy/pull/18) Week 03 into documentation

## Project tracking

- [Public repository](https://github.com/ikpemhinoghena/goalbuddy)
- [GoalBuddy Development Board](https://github.com/users/ikpemhinoghena/projects/1/views/1)
- [Week 04 - Secure goal workflow](https://github.com/ikpemhinoghena/goalbuddy/milestone/1)
- [Week 06 - Integration and final verification](https://github.com/ikpemhinoghena/goalbuddy/milestone/3) and [Week 06 handoff](docs/w06-handoff.md)

## Team

- Ikpemhinoghena Etiuzale ([ikpemhinoghena](https://github.com/ikpemhinoghena)): project initiator and implementer.
- Jackson Cole Taylor ([Jctman5](https://github.com/Jctman5)): team member; contributed the README team listing in [PR #19](https://github.com/ikpemhinoghena/goalbuddy/pull/19).
- Jose Leonett: team member.
