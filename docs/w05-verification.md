# Week 05 verification evidence

Date: 2026-12-04 (Africa/Lagos). Branch: `feature/w05-milestones-and-tasks`, based on Week 04 commit `0a3fec31a6b6232cc65299a96604696b7d60148e`. Implementation commit `65f8005` is published in [open PR #27](https://github.com/ikpemhinoghena/goalbuddy/pull/27), targeting `main` with Jackson (`Jctman5`) requested as reviewer. The checks below were completed before publication and were not unnecessarily rerun. Nothing in this report establishes a merged feature or live OAuth acceptance.

## Environment and isolation

Windows, Node.js 24.21.0, npm 11.19.0, Next.js 16.4.6, React 19.3.0 and Auth.js 5.0.0-beta.32. The installed Next.js guides were read for metadata, routes, type generation, control-flow exceptions and preserved UI state.

The 59 repository tests use Node's test runner, `tsx`, PGlite and the existing schema. Browser verification used the production build, headless Microsoft Edge through an already-installed Playwright runner, and an in-memory PostgreSQL exposed over a local socket. The schema was applied twice. The browser runner used randomly generated temporary session signing material, fictitious users and real Auth.js token/session validation. It did not perform a GitHub OAuth exchange. No browser dependency, package change, environment file or schema migration was added to the repository.

The temporary browser server, database socket, browser and in-memory database were closed after each run. No production or real-user records were changed. Included evidence images contain only fictitious test data.

## Final checks

| Check                                           | Result                                                                                |
| ----------------------------------------------- | ------------------------------------------------------------------------------------- |
| `npm run lint`                                  | Passed                                                                                |
| `npx next typegen`                              | Passed before standalone TypeScript checking                                          |
| `npx tsc --noEmit --incremental false`          | Passed                                                                                |
| `npm test`                                      | 59 passed, 0 failed, 13 suites                                                        |
| `npm run build`                                 | Passed; public shells stream protected content through Suspense                       |
| Formatting of the LF source snapshot            | Passed for all source files                                                           |
| `npm run format:check` on this Windows checkout | Failed on 86 unchanged CRLF files; existing issue #24 / PR #26 owns the fix           |
| Headless Edge acceptance run                    | 91 checks passed; no failed checks, uncaught page errors or unexpected console errors |

Expected resource-error console entries from deliberately rejected 4xx requests were excluded from the unexpected-console-error count. No successful build was inferred from a development server. On restricted PowerShell installations use `npm.cmd` / `npx.cmd` to avoid the script launcher policy.

The formatting snapshot copied tracked and intended new source files to a temporary directory and converted text CRLF to LF there. No mass line-ending changes or `.gitattributes` were introduced into this branch. The snapshot was also checked to exclude `.env*`, `.git`, `.next`, `.vercel`, `node_modules` and key files. It is an LF-content check, not a claim that the raw checkout passed.

## Automated API and database coverage

- Existing goal CRUD, cursor pagination, duplicate titles, profile updates, field/body validation, session lifecycle, database constraints and cascade rollback remain covered.
- Both milestone and task APIs cover create/list/read/PATCH/delete, persistent saved values, anonymous requests, foreign accounts, mismatched parents, malformed identifiers and same-origin enforcement on every mutation.
- Invalid payloads include forged fields, malformed JSON, unsupported media, oversized bodies and inconsistent deadlines; responses preserve existing state.
- Concurrent edits with one revision yield one success and one conflict. Stale edits/deletes, goal revision increments, milestone child-impact revisions and injected transaction failures are covered.
- Tasks can move between milestones within their owned goal, or become direct goal tasks. Cross-goal and foreign milestone references are rejected.
- Tasks start incomplete; completing twice with current revisions preserves the completion timestamp; reopening clears it. Client completion timestamps are rejected.
- Milestone deletion removes attached tasks and preserves direct tasks. Rollback and adding a task after a stale deletion view are tested.
- Shared progress covers empty = 0%, two of three = 67%, complete = 100%, reopening and last-task deletion. Account totals weight task counts and never count milestone tasks twice. Date-only overdue tests cross profile time-zone boundaries.
- Dashboard results exclude foreign data, require a valid account and send `Cache-Control: no-store`.

The same-origin regression tests also reject foreign origins, wrong schemes/ports, opaque origins and spoofed forwarding headers while allowing the browser Host when Next.js normalizes an internal request URL.

## Browser acceptance

The completed run verified:

- Public homepage title, discoverable robots metadata, 1200 × 630 Open Graph response and favicon.
- Anonymous redirects from dashboard/goals/profile, login noindex and direct API 401s.
- Signed-in empty dashboard, goal creation and reset of a successfully submitted form when revisited.
- Milestone creation, focused and associated validation errors, persistence after reload and milestone editing.
- Task creation with the chosen milestone, invalid-deadline feedback retaining entered values, completion, reopening, progress refresh and moving a task to its goal.
- Repeated edits using the latest saved revision; concurrent edits produce a visible conflict while retaining the attempted input and the other saved edit.
- A second account cannot view the first account's task title, read or delete its task. Foreign-origin mutation returns 403.
- Dashboard, goal detail, milestone detail, task detail, task edit, task create and profile at 320, 768 and 1280 CSS pixels: one visible page heading, one main landmark and no horizontal overflow.
- Private-page metadata remains noindex and excludes fixture goal, milestone, task and profile names.
- Skip-link keyboard focus, error focus, modal cancel focus, Escape restoration, cancel without deletion, confirmed task deletion and milestone cascade deletion.
- Goal deletion through the existing API contract; idle-expired and invalid sessions return 401.
- Profile name/time-zone edits persist on reload. Sign-out removes the server session; replaying the previously valid cookie returns 401.

The desktop and mobile screenshots were visually inspected. See [desktop](evidence/w05-goal-desktop.png) and [320-pixel mobile](evidence/w05-goal-mobile.png). The page retains readable text, wrapping controls, textual task states and native progress values at each checked width.

The tests exposed and resolved three integration defects: internal-versus-browser host comparison rejected valid writes; successful forms retained their pending state on revisits; repeated forms reused IDs across Next.js Activity-preserved pages, breaking label associations. Forms now clear pending state, reset successful creation fields, track saved revisions and use unique field IDs. Next.js control-flow errors also propagate through the API wrapper instead of being logged as application failures during prerendering.

## NFR-008 local response times

One isolated account contained exactly 100 goals and 1,000 tasks. Each operation had three warm-up requests followed by 30 measured HTTP requests to the production server. Response bodies were consumed before timing ended. The task revision lookup before each mutation was outside the measured mutation request.

| Operation | Route                                            | p95      |
| --------- | ------------------------------------------------ | -------- |
| List      | `GET /api/goals` (default first page)            | 59.46 ms |
| Detail    | `GET /api/goals/{goalId}/tasks` (goal task plan) | 36.08 ms |
| Mutation  | `PATCH /api/goals/{goalId}/tasks/{taskId}`       | 29.16 ms |

All are below the two-second target. These are local PGlite/loopback measurements with one application connection, not hosted PostgreSQL latency, a distributed load test or a production capacity claim.

## Metadata and remaining verification

Static Metadata API exports provide the title template, page descriptions, Open Graph and Twitter values. File-based images use the existing green `g.` branding. Private routes use generic titles and `noindex, nofollow`; resource names remain in authenticated page content only. Dynamic private records do not need `generateMetadata()` because no record information belongs in their metadata.

`metadataBase` uses `SITE_URL` if set, then Vercel's deployment URL, then `http://localhost:3000`. No deployment URL has been verified yet; set an approved verified origin before a public launch. There is no unresolved metadata implementation gap requiring another issue.

Still unverified: real GitHub OAuth consent/callback and first-account creation, hosted PostgreSQL, deployed two-account isolation, manual 200% browser zoom and screen-reader behavior. Distributed mutation rate limits remain unimplemented in #23. The preview attempt was blocked by Vercel's first-deployment Production requirement; see the [handoff](w05-handoff.md).
