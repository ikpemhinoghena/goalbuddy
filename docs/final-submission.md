# GoalBuddy - WDD 430 Final Submission

## Repository and production release

- Repository: https://github.com/ikpemhinoghena/goalbuddy
- Public production URL: https://goalbuddy.vercel.app
- Production source: `feature/w06-mutation-rate-limits`, commit
  `62717c71e07ac4c91eb549bb13b8d3f2aaa08485`
- Vercel deployment: `dpl_EH9m4fQDK28J4Xi14HLc2b1SEXc9`, Ready
- Week 06 PR: https://github.com/ikpemhinoghena/goalbuddy/pull/28

The production URL serves an unmerged release candidate. PR #28 remains open and targets
`feature/w05-milestones-and-tasks`; `main` was not changed or bypassed. The release includes the
Week 06 PostgreSQL-backed mutation rate limiter and the accessible brand-name correction.

## Client-facing product demo summary

GoalBuddy helps students, professionals, and individuals turn meaningful academic, career, and
personal goals into milestones and manageable tasks. Instead of treating progress as a manually
edited percentage, the application derives it from completed tasks, so a user's dashboard reflects
the work they have actually done.

The intended flow is to sign in with a personal GitHub account, set up a profile, create a goal,
break it into milestones and tasks, and update tasks as work is completed or plans change. GoalBuddy
keeps each person's plans private and gives them a focused view of goal and account progress. The
GitHub authorization request is configured and reaches GitHub, but a user did not authorize it during
verification; the full signed-in production journey remains unverified.

## Grader access and test steps

1. Open https://goalbuddy.vercel.app/login and choose **Continue with GitHub**.
2. Sign in with your own GitHub account and authorize GoalBuddy. First sign-in is designed to create
   a private GoalBuddy profile; no shared credentials are provided.
3. Edit the display name and time zone at `/profile`.
4. Create a goal, add milestones and tasks, edit them, complete and reopen tasks, and inspect derived
   progress on the dashboard.
5. Sign out, verify protected pages require sign-in, and use a separate account to confirm that
   records are isolated.

The authorization URL was verified to use GitHub's authorization endpoint, a trimmed Client ID,
and the exact callback `https://goalbuddy.vercel.app/api/auth/callback/github`. The user chose not
to authorize the request, so callback exchange, account creation, and the authenticated steps above
were not tested in production. Do not treat them as verified.

## Implementation evidence

- **Dynamic views:** the private dashboard at `app/(workspace)/dashboard/page.tsx`, the owned goals
  list at `app/(account)/goals/page.tsx`, and the goal detail/planning views render server-side data.
- **CRUD models:** goals, milestones, and tasks support create, read, update, and delete in the
  application. Task completion/reopening and task-derived progress are also implemented.
- **Shared components:** `PageIntro` appears on dashboard, goals, profile, login, and goal pages;
  `LoadingSkeleton` is used by private page Suspense boundaries; `EmptyState` is shared by dashboard
  and goals; `FormField` is reused by goal, plan, and profile forms; `FormMessage` is reused by
  forms and destructive dialogs.
- **Client-to-API-to-database example:** `components/goals/goal-form.tsx` sends `POST /api/goals`;
  `app/api/goals/route.ts` passes it through `runApi` to `createGoalRequest` in
  `lib/server/api/goals.ts`; the handler validates and calls `createGoal` in `lib/server/goals.ts`,
  which issues a parameterized PostgreSQL `INSERT`.
- **Authentication and authorization:** Auth.js v5 with the GitHub provider, server-side sessions,
  owner-scoped queries, same-origin mutation checks, and protected routes are implemented. Automated
  tests cover sessions, two-user ownership isolation, request validation, and mutation behavior.
  Production checks confirmed unauthenticated protected pages return to `/login` and
  `GET /api/dashboard` returns 401.
- **Production database and rate limiting:** a dedicated Neon PostgreSQL database is configured and
  the idempotent schema migration completed. The shared per-user/per-IP limiter is deployed and
  passed automated tests. No authenticated production mutation was attempted, so hosted ingress,
  quota rejection, and reset behavior remain unverified.

## Verification results

- ESLint: passed.
- Next.js route type generation: passed.
- TypeScript (`tsc --noEmit`): passed.
- Automated tests: 73 passed, 0 failed.
- Next.js production build: passed.
- Public smoke checks: homepage and login returned 200; favicon and Open Graph image returned 200;
  unauthenticated dashboard API returned 401; protected dashboard, goals, and profile routes
  redirected to sign-in.
- Responsive smoke check: the deployed homepage was checked at 320, 768 and 1280 CSS-pixel
  viewport widths; no horizontal overflow was measured.
- Mobile Lighthouse 13.7.0: tested the public, unauthenticated homepage
  `https://goalbuddy.vercel.app/` in a fresh headless Edge context. Performance **99**,
  Accessibility **100**, Best Practices **100**, SEO **100**. Lighthouse's `color-contrast` audit
  passed. The visible GoalBuddy brand link's accessible name was also verified to match its visible
  text after the fix.

Accessibility, Best Practices, and SEO tied as the strongest Lighthouse categories at 100; Performance
was the lowest at 99, one point below. Chrome DevTools CSS Overview, 200% zoom, and screen-reader
checks were not performed.

## Rubric readiness

| Category | Readiness |
| --- | --- |
| Core build and deployment | Production URL is public and Ready; production build passed. Release is an unmerged feature-branch candidate. The current record confirms PR #19 merged; the five-merged-PR threshold is not established. |
| Data and architecture | PostgreSQL schema is migrated and the client/API/database path exists. Signed-in production database use was not verified. |
| Features | Goal, milestone, task, profile, dashboard, validation, and ownership behavior is implemented and tested locally. Live OAuth and authenticated production flows remain unverified. |
| Engineering quality | Strict TypeScript, lint, build, 73 automated tests, and five reused components are verified. |
| Design and UX | Mobile Lighthouse scores and its contrast audit are recorded. CSS Overview, 200% zoom, and screen-reader checks remain manual. |
| Documentation | README includes project purpose, team members, setup, environment variables, migration, deployment, API routes, known issues, and grader access. |
| Product demo summary | The client-facing summary and grader walkthrough are included above. |

This is a readiness report, not an instructor-awarded point score. The application is not claimed to
meet every production rubric criterion until the remaining checks below are completed.

## Remaining verification

- Complete GitHub OAuth authorization and verify the callback, first profile creation, profile
  updates, authenticated CRUD, logout, and second-account isolation.
- Verify hosted rate limiting with authenticated requests through trusted Vercel ingress.
- In Chrome DevTools, open **More tools > CSS Overview > Capture overview** on the production URL.
  Inspect **Colors** for WCAG AA and AAA contrast errors and record the actual counts. Lighthouse's
  contrast audit is not a substitute for this CSS Overview result.
- Complete the 200% zoom and screen-reader checks for issue #8.
- Integrate prerequisite PRs only after the required reviews and authorization. PR #28 remains open;
  PR #26 remains a separate line-ending blocker and was not modified.

## Challenge, success, and insight

- **Challenge and resolution:** GitHub returned a 404 because the Production OAuth Client ID had
  surrounding whitespace. The values were corrected in Vercel without exposing them, the exact
  committed release source was redeployed, and the generated authorization request was verified
  without whitespace and with the expected callback.
- **Success:** the exact release commit reached Ready on the public Vercel alias, and the final
  mobile Lighthouse run scored 99/100/100/100.
- **Insight:** checking the generated authorization URL isolated a configuration error without
  changing the Auth.js implementation or exposing credentials.
