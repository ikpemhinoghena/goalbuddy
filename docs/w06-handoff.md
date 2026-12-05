# Week 06 implementation and handoff

Date: 2026-12-05 (Africa/Lagos). Work is independent under the instructor's prior authorization; no meeting or teammate participation is claimed.

## Baseline and scope

Branch: `feature/w06-mutation-rate-limits`, based on Week 05 `b029ec3e2799593e0e152841a108aeae7c6a1d4c` from PR #27. This preserves the completed planning workflow, sessions, ownership, metadata and responsive UI. The user explicitly requested this feature baseline; the exception to the constitution's usual `main` branch origin remains disclosed for PR review. No prerequisite is merged or approved.

The current Week 06 milestone (#3) contains #6, #8, #13, #14, #15, #22, #23 and #24. The #23 implementation is complete and deployed as part of the release candidate, but authenticated hosted rate-limit behavior remains unverified. P2 tags and enhanced visuals (#14/#15) remain conditional on P1 readiness, and AI remains deferred. #25 is still an empty issue titled "Review", with no comments or acceptance criteria; leave it unchanged pending a defined purpose.

## Design and actionable tasks

- Use existing PostgreSQL for shared mutation counters across application instances. An atomic upsert increments both user and IP counters; do not introduce Redis, another service or process-local counters.
- Use independent 60-second windows beginning with the first attempt: 60 mutations per authenticated user, 180 per IP. The user limit accommodates normal editing; the higher IP limit allows several accounts behind one network. Both count same-origin authenticated attempts, including invalid and rejected attempts. Rejected attempts do not extend windows. Boundary bursts remain possible; these are course-MVP thresholds pending deployed usage review.
- Apply the guard centrally before profile/goal/milestone/task mutations. Keep session and origin rejection first, preserve per-resource ownership checks, and leave reads and Auth.js sign-in/sign-out outside this mutation limiter. This does not claim authentication endpoint throttling or complete NFR-010 acceptance.
- Trust only `x-vercel-forwarded-for` when the server environment identifies Vercel. Validate a single IP and canonicalize IPv6/mapped IPv4. Ignore client forwarding headers in local development, using one shared development bucket. Unsupported production hosts or missing trusted IP/secret fail closed with a generic 503. Vercel ingress must be verified before launch. Header behavior follows the [Vercel request-header documentation](https://vercel.com/docs/headers/request-headers).
- Store domain-separated HMAC keys using the existing `AUTH_SECRET`, not raw user IDs or IPs. All instances must share the secret and database; secret rotation resets effective buckets. Reclaim at most 100 rows expired for over one day per mutation in a separate statement. Without subsequent traffic, expired hashes remain until maintenance runs; no hard retention deadline is claimed.
- Extend the idempotent schema with a counter table and expiry index only. Verify repeat migration preserves existing records. Run the migration before deploying the code; missing storage fails closed.
- Return generic 429 responses with integer `Retry-After`, `Cache-Control: no-store` and retry guidance usable by existing form errors. On storage/configuration failure return generic 503 without running the mutation.
- Test allowed/limited/reset behavior, both dimensions, concurrent callers sharing storage, canonical IP identity, spoofed headers, generic errors, read/logout boundaries, unchanged records after rejection and migration preservation. Run lint, generated route types, strict TypeScript, existing tests and production build.

The design retains strict types, server-only storage/security code and existing client components. It adds no dependencies or product features. Security and data-consistency checks must pass before the implementation is proposed for commit. Independent review remains required.

## Implementation and verification

The shared PostgreSQL limiter is implemented on this branch. `runApi` applies it to authenticated same-origin POST, PUT, PATCH and DELETE requests before route handlers run; reads remain available. It counts 60 requests per user and 180 per client IP in independent 60-second windows. Counter keys are domain-separated HMACs, and only the validated Vercel client-IP header is trusted in production. Generic 429 responses include `Retry-After` and `Cache-Control: no-store`; missing configuration, unsupported production ingress and storage failures return a generic 503 without executing the handler. The schema migration is idempotent and existing rows are preserved by repeated schema application tests.

Verified on 2026-12-05:

- `npm.cmd run lint` passed.
- `npx.cmd next typegen` passed.
- `npx.cmd tsc --noEmit` passed.
- `npm.cmd test` passed: 73 tests, 0 failures, including the rate-limit, session, ownership and mutation paths.
- `npm.cmd run build` passed on Next.js 16.4.6.
- The production Lighthouse check after commit `62717c7` scored 99 Performance, 100 Accessibility, 100 Best Practices and 100 SEO on `https://goalbuddy.vercel.app/` in mobile emulation with Lighthouse 13.7.0.
- The production brand link's accessible name now matches its visible text. Lighthouse's color-contrast audit passed. Chrome DevTools CSS Overview, 200% zoom and screen-reader checks were not performed.

Production checks after deployment:

- The public homepage, login page, icon and Open Graph image loaded successfully. The unauthenticated dashboard API returned 401; browser navigation to `/dashboard`, `/goals` and `/profile` redirected to `/login`.
- The dedicated Neon database is configured and the idempotent schema migration completed. Production environment-variable names were confirmed without reading their values.
- The initial GitHub authorization request exposed a Client ID with surrounding whitespace. After the user corrected the Production `AUTH_GITHUB_ID` and `AUTH_GITHUB_SECRET` values and Vercel redeployed, the generated request had a trimmed OAuth Client ID, GitHub's authorization path, the exact callback `https://goalbuddy.vercel.app/api/auth/callback/github`, and scopes `read:user user:email`.
- The user chose not to authorize the GitHub request. No OAuth callback, account creation, session, profile change, authenticated CRUD, logout, second-user isolation or hosted rate-limit attempt was performed. The configured Client Secret has not been validated by an OAuth code exchange.
- Issue #8 still needs its documented 200% zoom and screen-reader review. The CSS Overview color checks also remain manual. Issue #24 remains blocked on Jackson's open PR #26, which still targets `main` and has requested changes; the PR was not modified. Issue #25 remains an empty, unscoped "Review" issue.

## Git, production and integration status

The Week 06 changes are committed through `62717c71e07ac4c91eb549bb13b8d3f2aaa08485` on `feature/w06-mutation-rate-limits` and pushed to [PR #28](https://github.com/ikpemhinoghena/goalbuddy/pull/28). PR #28 targets `feature/w05-milestones-and-tasks` to keep its diff isolated; it has not been merged. The Ready Vercel Production deployment is `dpl_EH9m4fQDK28J4Xi14HLc2b1SEXc9`, serving `https://goalbuddy.vercel.app` from that exact commit. This is an unmerged release candidate, not an integration into `main`.

The existing Vercel project is configured for Node 24.x. It uses a dedicated Neon PostgreSQL database; the idempotent schema migration succeeded. The GitHub OAuth Client ID formatting was corrected in the Production environment and a new deployment was created from the exact committed branch source. The authorization request now reaches GitHub with the expected callback. No user authorized the request, so the Client Secret exchange and authenticated production behavior remain unverified.

PR #27 (Week 05), #20 (Week 04), #1, #2, #18 and #21 remain open in their dependency chain. Jackson's PR #26 remains open with `CHANGES_REQUESTED` and an incorrect `main` base; this branch does not alter it.

Remaining actions for a fully verified submission:

1. A grader or authorized account owner must complete GitHub OAuth sign-in, then verify first profile creation, profile update, goal/milestone/task CRUD, completion/reopening, progress, logout and a second account's isolation. Do not share account credentials.
2. Verify actual authenticated mutation-rate behavior and trusted Vercel ingress against the hosted database. Current rate-limit evidence is automated/local only.
3. Use Chrome DevTools on the public production URL: open **More tools > CSS Overview > Capture overview**, then inspect **Colors** for WCAG AA and AAA contrast errors. This check is not substituted by the passing Lighthouse color-contrast audit.
4. Complete 200% browser zoom and screen-reader checks for issue #8.
5. Integrate prerequisite PRs only after required reviews and authorization. Keep #28 open until its dependency branch is integrated, then retarget and recheck the diff. Do not alter or merge #26 without its author and reviewer workflow.

The final public URL, deployed source, unauthenticated smoke checks and Lighthouse scores are documented in [the final submission record](final-submission.md). No authenticated production result or CSS Overview result is claimed.
