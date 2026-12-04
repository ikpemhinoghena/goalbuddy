# Week 05 project handoff

Published 2026-12-04 (Africa/Lagos) for WDD 430. Technical implementation and local verification are complete within the available configuration. [Week 05 PR #27](https://github.com/ikpemhinoghena/goalbuddy/pull/27) is open into `main`, with Jackson (`Jctman5`) requested as reviewer. Deployment, live OAuth, Project Board fields and human meeting details remain explicitly incomplete.

## Repository and dependencies

Repository: https://github.com/ikpemhinoghena/goalbuddy

The working branch is `feature/w05-milestones-and-tasks`, created from `feature/w04-secure-goal-workflow` at `0a3fec31a6b6232cc65299a96604696b7d60148e`. Implementation commit [65f8005](https://github.com/ikpemhinoghena/goalbuddy/commit/65f80055a0472111867f772ea6e07ad5f139ab74) was pushed after the user approved both commit messages. The Week 04 branch and PR #20 were preserved. No force-push, reset, merge, review approval or branch-protection bypass was performed.

The pre-publication GitHub audit found the dependency statuses below; PR #27 and its requested reviewer were verified during publication:

| PR                                                                              | Base                            | State and review                                                                             |
| ------------------------------------------------------------------------------- | ------------------------------- | -------------------------------------------------------------------------------------------- |
| [#1 setup](https://github.com/ikpemhinoghena/goalbuddy/pull/1)                  | `main`                          | Open, mergeable, approval blocked; Jackson requested; no submitted review                    |
| [#2 documentation](https://github.com/ikpemhinoghena/goalbuddy/pull/2)          | `feature/project-setup`         | Open, mergeable; Jackson requested; no submitted review                                      |
| [#18 Week 03](https://github.com/ikpemhinoghena/goalbuddy/pull/18)              | `feature/project-documentation` | Open, mergeable; Jackson requested; no submitted review                                      |
| [#20 Week 04](https://github.com/ikpemhinoghena/goalbuddy/pull/20)              | `main`                          | Open, mergeable, approval blocked; Jackson requested; no submitted review; 125 changed files |
| [#21 Copilot instructions](https://github.com/ikpemhinoghena/goalbuddy/pull/21) | `main`                          | Open, mergeable, approval blocked; not integrated                                            |
| [#26 line endings](https://github.com/ikpemhinoghena/goalbuddy/pull/26)         | `main`                          | Open, mergeable, approval blocked; 126 files; no submitted reviews                           |
| [#27 Week 05](https://github.com/ikpemhinoghena/goalbuddy/pull/27)              | `main`                          | Open, not draft, unmerged; Jackson requested; approval blocked; inherited changes disclosed  |
| [#19 team listing](https://github.com/ikpemhinoghena/goalbuddy/pull/19)         | `main`                          | Merged; the user's approving review is recorded                                              |

Review the dependency chain in order: #1, #2, #18, #20, then Week 05. Since #2 and #18 currently target dependency branches, retarget each remaining PR to `main` after its prerequisites are approved and integrated, then recheck the resulting diff. Do not merge a later PR merely because GitHub reports it as mergeable.

The Week 05 PR targets `main`. Until #20 lands, it includes the inherited Week 04 changes and their earlier foundations. Review [Week 05's own changes against `0a3fec3`](https://github.com/ikpemhinoghena/goalbuddy/compare/0a3fec31a6b6232cc65299a96604696b7d60148e...feature/w05-milestones-and-tasks); do not describe the full `main` diff as exclusively Week 05. The inherited Copilot file overlaps #21; this branch updates its descriptions to match actual Week 05 behavior. #26 remains separate and its `.gitattributes` has not been copied.

## Implementation and verification

- Milestone and task CRUD, same-goal task moves, completion/reopening, optional deadlines, confirmations and saved-data feedback are implemented.
- Every child mutation locks the owned goal, validates its relationships/deadlines and revision, and advances parent revisions atomically. Deleting a milestone cascades its attached tasks and preserves direct goal tasks.
- Goal/milestone/dashboard progress uses one shared percentage rule and authoritative task counts. The private dashboard includes weighted account progress and time-zone-aware overdue counts.
- Auth.js v5 with GitHub OAuth remains the selected strategy. The encrypted cookie identifies a revocable server session: 24 hours absolute lifetime, two hours idle lifetime, and deletion on sign-out. Server ownership and same-origin checks extend to the new APIs.
- Metadata has site/page titles and descriptions, a branded favicon, a local 1200 × 630 Open Graph image, and noindex/private generic metadata. No personal record values are used in metadata.
- Browser-discovered host comparison, retained pending form state and duplicate form ID defects were fixed. No schema or dependency changes were needed.

All 59 automated tests, lint, generated-type/TypeScript checks, production build and 91 headless Edge checks passed. The LF source snapshot passes formatting; the Windows checkout still reports 86 unchanged CRLF files pending #24. At 100 goals / 1,000 tasks, local p95 list/detail/mutation times were 59.46 / 36.08 / 29.16 ms. These are local measurements, not production capacity results. Full evidence and limitations: [verification](w05-verification.md).

## Acceptance criteria and remaining scope

Checked issue boxes record verified implementation, not integration or approval. All feature issues remain open.

| Issue                      | Actual result                                                                         | Remaining acceptance                                                                                                |
| -------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| #3 design                  | Architecture, provider/session decisions and paths documented                         | Independent constitution/branch-origin review and final abuse-threshold decision                                    |
| #4 persistence             | All four implementation criteria covered, including child revisions and rollback      | Review/integration                                                                                                  |
| #5 validation              | All four criteria covered across implemented endpoints                                | Review/integration                                                                                                  |
| #6 accounts                | Profile/session/expiry/revocation covered locally                                     | Live OAuth through #22; rate-limit acceptance through #23                                                           |
| #7 authorization           | All current-resource criteria covered; two-account API isolation verified             | Review/integration; extend tests if P3 routes are later added                                                       |
| #8 accessible shell        | Named controls, error/focus behavior, responsive layouts and preserved values covered | Manual 200% browser zoom and screen-reader review                                                                   |
| #9 goal CRUD               | All four criteria retain automated regression coverage                                | Review/integration                                                                                                  |
| #10 milestone CRUD         | All four criteria implemented and tested; published in #27                            | Teammate review and integration                                                                                     |
| #11 task CRUD              | All four criteria implemented and tested; published in #27                            | Teammate review and integration                                                                                     |
| #12 progress               | All four criteria implemented and tested; published in #27                            | Teammate review and integration                                                                                     |
| #13 dashboard/MVP          | Dashboard and local workflow/scale checks complete                                    | Hosted OAuth end-to-end run, raw Windows formatting, accessibility sign-off and integration                         |
| #14 tags/filtering         | Not implemented; acceptance criteria preserved                                        | Conditional P2 Week 06 carryover after P1 readiness                                                                 |
| #15 enhanced visuals       | Basic native progress exists; enhanced/filtering criteria not complete                | Conditional P2 carryover after #14                                                                                  |
| #16 AI drafts              | Not implemented                                                                       | P3 deferred; provider decision and explicit scope agreement required                                                |
| #17 AI acceptance          | Not implemented                                                                       | P3 deferred; depends on #16                                                                                         |
| #22 hosting/OAuth/database | Existing account inspected, first GoalBuddy Vercel project created; preview attempted | Credentials, managed PostgreSQL, initial Production authorization, deployment and live acceptance                   |
| #23 mutation rate limits   | Not implemented                                                                       | Shared durable per-user/per-IP limiter, 429/Retry-After and allowed/limited/reset tests before real-user deployment |
| #24 line endings           | Jackson's existing PR identified; no duplicated work                                  | Correct PR base, submit eligible review, approval/integration and raw Windows verification                          |
| #25 "Review"               | Empty issue, left untouched                                                           | Clarify its purpose; do not invent acceptance criteria or repurpose it                                              |

## GitHub tracking and exact manual Board changes

Updated and read back 18 existing issues (#3–#17, #22–#24), preserving their acceptance text and priorities. Added dated evidence, truthful checkbox results, proposed dates, existing milestone links and self-assignments. Created [Week 06 - Integration and final verification](https://github.com/ikpemhinoghena/goalbuddy/milestone/3), due December 12. No teammate was assigned new work and no feature issue was closed. #25 was left unchanged.

Board: https://github.com/users/ikpemhinoghena/projects/1/views/1

The authenticated GraphQL ProjectV2 query returned `INSUFFICIENT_SCOPES`: it requires `read:project`, which this token lacks; writing Project fields requires project access too. Consequently Board items, field options and current Board states could not be verified or changed. REST issue labels/milestones/assignees were verified separately. Native issue status data is not evidence of a Project Board field update.

Apply these exact Board values manually. Dates are proposed Week 06 targets in Africa/Lagos, subject to course/team confirmation. "Review" means implemented and awaiting review, not Done. Week 04 and Week 05 milestone labels retain their historical feature grouping; their review dates can fall in Week 06.

| Issue | Board status to set | Priority | Repository milestone (already set) | Assignee (already set) | Proposed target                                         |
| ----- | ------------------- | -------- | ---------------------------------- | ---------------------- | ------------------------------------------------------- |
| #3    | Review              | P1       | Week 04                            | ikpemhinoghena         | 2026-12-07                                              |
| #4    | Review              | P1       | Week 04                            | ikpemhinoghena         | 2026-12-07                                              |
| #5    | Review              | P1       | Week 04                            | ikpemhinoghena         | 2026-12-07                                              |
| #6    | In Progress         | P1       | Week 06                            | ikpemhinoghena         | 2026-12-09                                              |
| #7    | Review              | P1       | Week 04                            | ikpemhinoghena         | 2026-12-07                                              |
| #8    | In Progress         | P1       | Week 06                            | ikpemhinoghena         | 2026-12-11                                              |
| #9    | Review              | P1       | Week 04                            | ikpemhinoghena         | 2026-12-07                                              |
| #10   | Review              | P1       | Week 05                            | ikpemhinoghena         | 2026-12-08                                              |
| #11   | Review              | P1       | Week 05                            | ikpemhinoghena         | 2026-12-08                                              |
| #12   | Review              | P1       | Week 05                            | ikpemhinoghena         | 2026-12-08                                              |
| #13   | In Progress         | P1       | Week 06                            | ikpemhinoghena         | 2026-12-11                                              |
| #14   | Todo                | P2       | Week 06                            | ikpemhinoghena         | 2026-12-11, conditional                                 |
| #15   | Todo                | P2       | Week 06                            | ikpemhinoghena         | 2026-12-12, conditional                                 |
| #16   | Backlog             | P3       | None                               | Unassigned             | Scope decision 2026-12-12; no implementation commitment |
| #17   | Backlog             | P3       | None                               | Unassigned             | Scope decision 2026-12-12; no implementation commitment |
| #22   | In Progress         | P1       | Week 06                            | ikpemhinoghena         | 2026-12-09                                              |
| #23   | Todo                | P1       | Week 06                            | ikpemhinoghena         | 2026-12-09                                              |
| #24   | Review              | P3       | Week 06                            | Unassigned             | 2026-12-07; existing contribution by Jackson            |
| #25   | Backlog             | Unset    | None                               | Unassigned             | Clarify scope 2026-12-07                                |

If the Board has no matching date or priority field, record the proposed values in the issue's dated handoff until its owner configures the field. Do not assign Jackson or Jose merely to fill an empty owner. For final submission, finish the P1 credentials/security/accessibility work, obtain teammate review of #27, integrate approved dependencies when authorized, and complete the real meeting and Canvas details. The user explicitly requested leaving #27 open and holding Production deployment.

## Database and deployment readiness

Local checks found no configured `AUTH_SECRET`, `AUTH_GITHUB_ID`, `AUTH_GITHUB_SECRET` or `DATABASE_URL`; values were never printed. There is no configured managed database to migrate. The existing schema works in isolated PostgreSQL-compatible tests and requires no Week 05 schema change.

The authenticated Vercel account had no GoalBuddy project. Created `goalbuddy` in `ikpemhinoghenas-projects`, configured Next.js and Node 24.x, inspected a sanitized deployment manifest and attempted:

```text
vercel deploy --project goalbuddy --yes --environment preview --no-wait --json
```

Vercel rejected the attempt with `first_deployment_production`: a project's first deployment must be Production. The requested preview does not authorize that change, so no Production deployment was made. A subsequent deployment listing returned zero deployments. There is no preview URL to report and no live deployment claim.

Minimal remaining setup for #22:

1. Keep deployment on hold as instructed. A separate future authorization is required for the first Production deployment; Vercel permits Preview deployments afterward. The project already exists; do not create another one.
2. Provision or select the intended managed PostgreSQL database. Store its connection string in the ignored local environment and the appropriate Vercel environments, then run `npm.cmd run db:migrate` against that intended database.
3. Create/configure the GitHub OAuth App. Local callback: `http://localhost:3000/api/auth/callback/github`. For deployment, use the exact verified HTTPS origin followed by `/api/auth/callback/github`; do not guess a deployment hostname. Separate local/deployed OAuth Apps avoid callback mismatch.
4. Enter `AUTH_SECRET`, `AUTH_GITHUB_ID`, `AUTH_GITHUB_SECRET` and `DATABASE_URL` in environment settings, not in chat or Git. Set `SITE_URL` to the verified stable origin; Vercel supplies its deployment URL as a fallback. Redeploy after configuration changes.
5. Verify live first-time sign-in and repeat sign-in, profile update, complete goal/milestone/task workflow, logout and old-cookie rejection with two real accounts. Record the actual URL/results in README and #22. Finish #23 before opening mutations to real users.

## Week 05 PR publication

The user approved both commit messages:

1. `Add Week 05 milestone and task workflows, progress, and metadata`
2. `Record the Week 05 pull request and submission links`

The second commit records the verified publication and submission links; it changes documentation only. Previously completed tests and audits were not repeated. Formatting and the diff are checked for the updated documentation.

Exact PR URL: https://github.com/ikpemhinoghena/goalbuddy/pull/27

Verified state: open, not draft, unmerged; base `main`; head `feature/w05-milestones-and-tasks`; requested reviewer `Jctman5` (Jackson Cole Taylor). Its description includes linked issues, acceptance results, tests, screenshots, known gaps and inherited merge dependencies. The published description is recorded in [w05-pr-draft.md](w05-pr-draft.md). A GitHub review request does not establish a confirmed Teams/course pairing. Leave the PR open; no merge or Production deployment is authorized.

## Jackson's code review status

PR: https://github.com/ikpemhinoghena/goalbuddy/pull/26

The submitted-reviews API returned an empty list. No exact submitted review URL exists. Its base is still `main`; its description claims a dependency base but the actual API base does not match. It shows 126 files, including the inherited 125-file Week 04 diff. The prepared Request changes review has not been submitted. The earlier requirement to confirm the Teams reviewer assignment remains unresolved; "not sure" did not confirm a posted assignment. Technical inspection is distinct from submitting a review. No review or Teams message was fabricated or sent in this project activity.

## Teams coordination drafts

**Meeting reminder:** Team, please confirm a time and Teams meeting link for our synchronous Week 05 GoalBuddy meeting. Bring a short demonstration of your actual work and any blockers. We need to review authentication, metadata, the sprint carryover, our open PRs and the next team leader.

**Agenda:** Opening prayer; attendance and individual progress demonstrations; Auth.js/GitHub strategy and 24-hour/2-hour session policy; metadata and private-page indexing; milestone/task/dashboard demonstration; P1 credentials, rate limits and integration blockers; Board status/date confirmation; PR scope and reviewer assignments; selection of the next leader and closing action items.

**Progress update:** Week 05 milestone/task CRUD, completion/reopening, shared progress, a private dashboard and metadata are published in https://github.com/ikpemhinoghena/goalbuddy/pull/27 from `feature/w05-milestones-and-tasks` into `main`. Jackson's review is requested and the PR remains open. The local checks passed: 59 automated tests and 91 Edge checks, including two-account isolation and the scale target. Eighteen existing issues were updated, but Project Board fields need manual changes because the token lacks project access. Live OAuth and managed PostgreSQL need configuration. Vercel rejected the first Preview because it requires an initial Production deployment; deployment remains on hold. PR #26 still targets main and has no submitted review at the last verification. Please confirm the actual meeting time, review assignments and Week 06 dates.

**Review assignments to confirm:** Ikpemhinoghena reviews Jackson's [PR #26](https://github.com/ikpemhinoghena/goalbuddy/pull/26), subject to the still-required Teams confirmation. Jackson has been requested on [Week 05 PR #27](https://github.com/ikpemhinoghena/goalbuddy/pull/27). If Jose's availability and GitHub identity are confirmed, the team may prefer him for Week 05 to avoid reciprocal pairing. No eligible Jose PR or confirmed availability was established, so none is invented. GitHub requests are not claimed as confirmed course assignments.

**Proposed next leader:** Jackson Cole Taylor, subject to his acceptance and the team's decision at the meeting. Current leader: Ikpemhinoghena Etiuzale, as stated by the user. Attendance, prayer, demonstrations and the next-leader selection have not been claimed as completed. These drafts have not been posted to Teams.

## Canvas submission draft

### Team Meeting

- Members actually present at the synchronous meeting: **Not provided; fill in after the meeting.**
- Confirmed current team leader: **Ikpemhinoghena Etiuzale** (the user stated that they are the team leader).

### Project Progress

- Public GitHub repository: https://github.com/ikpemhinoghena/goalbuddy
- GitHub Project Board: https://github.com/users/ikpemhinoghena/projects/1/views/1 — repository issues and milestones were updated; Board fields still require the manual changes above.
- Challenge: Next.js preserved form state and duplicate field IDs across navigation, which left repeat edits stuck or incorrectly labelled. The forms now reset successful submission state and use unique field IDs.
- Success: Milestone/task CRUD, completion/reopening and private progress summaries passed 59 automated tests and 91 browser checks, including two-account isolation and the local performance target.
- Insight from the sprint meeting: **Not provided; add an actual meeting insight.**

### Individual Feature Pull Request

- Exact open Week 05 PR URL targeting `main`: https://github.com/ikpemhinoghena/goalbuddy/pull/27
- Feature description: I extended the existing authentication and ownership checks to milestone/task CRUD, added private progress and dashboard views, implemented metadata and documented remaining deployment, security and integration work.

### W05 Team: Code Review Report

- Jackson's PR: https://github.com/ikpemhinoghena/goalbuddy/pull/26
- Review submission status: **No submitted review was found.** The prepared review is not a completed submission; its exact submitted-review URL is unavailable.
- Required follow-up: confirm the reviewer assignment in Teams, resolve the PR base/scope concern and submit the eligible review before claiming this section complete.

Canvas has not been submitted. The Week 05 PR URL is verified. Meeting attendance/insight and the submitted code-review URL still require actual evidence.
