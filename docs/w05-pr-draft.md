# Add milestone and task workflows, private progress, and metadata

Published PR: https://github.com/ikpemhinoghena/goalbuddy/pull/27. Target: `main`. Source: `feature/w05-milestones-and-tasks`. Verified open and unmerged, with Jackson (`Jctman5`) requested as reviewer. The description below was published to the PR.

GoalBuddy previously stopped at goal management and a dashboard preview. This change lets a signed-in user create milestones and tasks, move a task within its goal, complete or reopen it, and see authoritative progress on the goal, milestone and private dashboard.

## Changes

- Add nested milestone/task GET/POST/PATCH/DELETE APIs and create/detail/edit/delete UI, with optional deadlines and explicit deletion confirmations.
- Enforce ownership, same-goal relationships, parent/child deadlines, optimistic revisions and transactional cascade/rollback behavior. Child changes advance goal and affected milestone revisions so stale deletion counts cannot silently remove new tasks.
- Add one shared progress calculation and a private dashboard with weighted account totals and profile-time-zone overdue counts.
- Retain Auth.js v5/GitHub sessions. Correct same-origin comparisons for Next.js-normalized internal URLs and preserve framework control-flow exceptions through the API wrapper.
- Fix repeat form submission/navigation under preserved Next.js routes, including unique field labels, pending-state cleanup and saved revision handling.
- Add page metadata, public branding, a 1200 × 630 Open Graph image and favicon. Private titles/descriptions are generic and noindex; no user record content enters metadata.
- Update README, Copilot instructions, data-model behavior and Week 05 verification/handoff documentation. No schema or dependency change.

Refs #4, #5, #6, #7, #8, #9, #10, #11, #12, #13, #22. Milestone/task/progress implementation criteria in #10–#12 are complete locally. Issues remain open pending review/integration; #6, #8, #13 and #22 retain the gaps below.

## Validation

- `npm run lint`, `npx next typegen`, `npx tsc --noEmit --incremental false`, `npm test` and `npm run build` passed.
- 59 automated tests cover CRUD, ownership, request validation, revisions, completion, date boundaries, atomic cascade behavior and rollback.
- 91 headless Edge checks passed on an isolated database with real session validation: responsive workflows at 320/768/1280px, validation/focus/cancel states, repeat edits, profile persistence, sign-out/replay rejection, private metadata and two-account isolation.
- Local NFR-008 run with 100 goals and 1,000 tasks: p95 list 59.46 ms, detail 36.08 ms, mutation 29.16 ms; 30 measured requests per operation after warm-up.
- All LF source passes Prettier. Raw Windows checkout formatting still fails on 86 unchanged CRLF files, tracked separately in #24 / PR #26.

See [full evidence](https://github.com/ikpemhinoghena/goalbuddy/blob/feature/w05-milestones-and-tasks/docs/w05-verification.md) and screenshots: [desktop](https://github.com/ikpemhinoghena/goalbuddy/blob/feature/w05-milestones-and-tasks/docs/evidence/w05-goal-desktop.png), [mobile](https://github.com/ikpemhinoghena/goalbuddy/blob/feature/w05-milestones-and-tasks/docs/evidence/w05-goal-mobile.png). Browser data is fictitious; no production database was used.

## Inherited diff and integration order

This branch starts at Week 04 `0a3fec31a6b6232cc65299a96604696b7d60148e`. PR #20 is still unmerged and currently has a 125-file diff against `main`. Therefore this PR also exposes those inherited changes; they are not all new Week 05 work. Compare from `0a3fec3` to this branch for the Week 05-specific changes.

Review and integrate approved prerequisites in order: #1 (setup), #2 (documentation), #18 (Week 03), #20 (Week 04), then this PR. #2 and #18 currently target dependency branches; retarget the remaining PRs to `main` after their prerequisites land and recheck diffs. This PR itself targets `main` as required.

PR #21 remains open and overlaps the inherited Copilot instructions; this branch updates that content for the actual Week 05 implementation. Jackson's #26 is independent line-ending work and is not copied here. Its actual base remains `main`, despite its description, so its scope needs correction before integration.

## Known gaps

- #22: no real OAuth credentials or managed database are configured. Local tests issue isolated sessions; they do not verify live GitHub consent/callback.
- Vercel Preview was attempted. The new GoalBuddy project's first deployment must be Production, and that was not authorized. Deployment listing is empty; there is no preview URL.
- #23: distributed per-user/per-IP mutation rate limiting is a Week 06 prerequisite before real-user deployment.
- #8: manual 200% browser zoom and screen-reader sign-off remain.
- #14/#15 remain conditional P2 carryover; #16/#17 AI work remains deferred.
- Eighteen existing repository issues were updated and verified. Project Board field writes were blocked by missing project scope; the handoff includes the exact manual table.

Leave this PR open for Week 06 teammate review. No unapproved prerequisite should be merged and no review approval is implied by passing checks.
