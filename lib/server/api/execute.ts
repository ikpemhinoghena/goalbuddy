import 'server-only';
import {
  forbiddenOrigin,
  isSameOrigin,
  rateLimited,
  serviceUnavailable,
  unauthenticated,
} from '../http';
import { consumeMutationLimit, type RateLimitEnvironment } from '../rate-limit';
import type { ApiContext } from './context';

export async function executeApi(
  request: Request,
  context: ApiContext,
  handler: (request: Request, context: ApiContext) => Promise<Response>,
  environment?: RateLimitEnvironment,
): Promise<Response> {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method)) {
    if (!context.userId) return unauthenticated();
    if (!isSameOrigin(request)) return forbiddenOrigin();
    let retryAfter: number;
    try {
      retryAfter = await consumeMutationLimit(context.db, request, context.userId, environment);
    } catch (error) {
      console.error(
        'Mutation rate limit unavailable:',
        error instanceof Error ? error.name : 'Unknown',
      );
      return serviceUnavailable();
    }
    if (retryAfter > 0) return rateLimited(retryAfter);
  }
  return handler(request, context);
}
