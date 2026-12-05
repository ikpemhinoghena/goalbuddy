import 'server-only';
import { createHmac } from 'node:crypto';
import { isIP } from 'node:net';
import type { Queryable } from './database';

export const mutationRatePolicy = { windowSeconds: 60, perUser: 60, perIp: 180 } as const;

export type RateLimitEnvironment = {
  vercel: boolean;
  production: boolean;
  secret: string | undefined;
};

export function getMutationClientIp(request: Request, environment: RateLimitEnvironment): string {
  if (!environment.vercel) {
    if (environment.production) throw new Error('Unsupported rate-limit ingress');
    return 'local-development';
  }
  const address = request.headers.get('x-vercel-forwarded-for')?.trim();
  if (!address || address.includes('%') || !isIP(address)) {
    throw new Error('Invalid rate-limit ingress');
  }
  if (isIP(address) === 4) return address;
  const normalized = new URL(`http://[${address}]/`).hostname.slice(1, -1);
  const mapped = /^::ffff:([a-f0-9]+):([a-f0-9]+)$/.exec(normalized);
  if (!mapped) return normalized;
  const high = Number.parseInt(mapped[1], 16);
  const low = Number.parseInt(mapped[2], 16);
  return [high >> 8, high & 255, low >> 8, low & 255].join('.');
}

export async function consumeMutationLimit(
  db: Queryable,
  request: Request,
  userId: string,
  environment: RateLimitEnvironment = {
    vercel: process.env.VERCEL === '1',
    production: process.env.NODE_ENV === 'production',
    secret: process.env.AUTH_SECRET,
  },
): Promise<number> {
  const secret = environment.secret;
  if (!secret) throw new Error('Missing rate-limit secret');
  const ip = getMutationClientIp(request, environment);
  const key = (kind: string, value: string) =>
    `${kind}:${createHmac('sha256', secret)
      .update(`goalbuddy:mutation:${kind}:${value}`)
      .digest('hex')}`;

  await db.query(`
    DELETE FROM mutation_rate_limits WHERE bucket_key IN (
      SELECT bucket_key FROM mutation_rate_limits
      WHERE expires_at < statement_timestamp() - interval '1 day'
      ORDER BY expires_at, bucket_key LIMIT 100 FOR UPDATE SKIP LOCKED
    )
  `);
  const { rows } = await db.query<{ retry_after: number }>(
    `WITH limits (bucket_key, max_attempts) AS (
       VALUES ($1::text, $3::integer), ($2::text, $4::integer)
     ), consumed AS (
       INSERT INTO mutation_rate_limits (bucket_key, attempts, expires_at)
       SELECT bucket_key, 1, statement_timestamp() + $5::integer * interval '1 second'
       FROM limits ORDER BY bucket_key
       ON CONFLICT (bucket_key) DO UPDATE SET
         attempts = CASE WHEN mutation_rate_limits.expires_at <= statement_timestamp() THEN 1
           ELSE LEAST(mutation_rate_limits.attempts + 1,
             CASE WHEN mutation_rate_limits.bucket_key = $1 THEN $3::integer ELSE $4::integer END + 1)
           END,
         expires_at = CASE WHEN mutation_rate_limits.expires_at <= statement_timestamp()
           THEN statement_timestamp() + $5::integer * interval '1 second'
           ELSE mutation_rate_limits.expires_at END
       RETURNING bucket_key, attempts, expires_at
     )
     SELECT COALESCE(MAX(CEIL(EXTRACT(EPOCH FROM (expires_at - statement_timestamp()))))
       FILTER (WHERE attempts > max_attempts), 0)::integer AS retry_after
     FROM consumed JOIN limits USING (bucket_key)`,
    [
      key('user', userId),
      key('ip', ip),
      mutationRatePolicy.perUser,
      mutationRatePolicy.perIp,
      mutationRatePolicy.windowSeconds,
    ],
  );
  return rows[0].retry_after;
}
