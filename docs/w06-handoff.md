# Week 06 implementation and handoff

Date: 2026-12-05 (Africa/Lagos). Work is independent under the instructor's prior authorization; no meeting or teammate participation is claimed.

## Baseline and scope

Branch: `feature/w06-mutation-rate-limits`, based on Week 05 `b029ec3e2799593e0e152841a108aeae7c6a1d4c` from PR #27. This preserves the completed planning workflow, sessions, ownership, metadata and responsive UI. The user explicitly requested this feature baseline; the exception to the constitution's usual `main` branch origin remains disclosed for PR review. No prerequisite is merged or approved.

The current Week 06 milestone (#3) contains #6, #8, #13, #14, #15, #22, #23 and #24. Implement #23 first. P2 tags and enhanced visuals (#14/#15) remain conditional on P1 readiness, and AI remains deferred. #25 is still an empty issue titled "Review", with no comments or acceptance criteria; leave it unchanged pending a defined purpose.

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

No browser, screen-reader, 200% zoom, production OAuth, managed database or deployed ingress checks were run for Week 06. Reuse the Week 05 browser evidence for unchanged UI behavior; issue #8 still needs its documented 200% zoom and screen-reader review. Issue #22 still needs externally authorized database/OAuth/deployment setup and hosted verification. Issue #24 remains blocked on Jackson's open PR #26, which still targets `main` and has requested changes; the PR was not modified. Issue #25 remains an empty, unscoped "Review" issue.

The Week 06 changes remain uncommitted and unmerged. The rate limiter is ready for independent review, but deployment migration and trusted Vercel ingress must be verified before real-user mutation access.
