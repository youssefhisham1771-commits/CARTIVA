import {
  CanActivate,
  ExecutionContext,
  Injectable,
  HttpException,
  HttpStatus,
  ServiceUnavailableException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { RedisService } from '../../redis.module';

interface RateLimitRequest {
  ip?: string;
  route?: { path?: string };
  body?: { email?: unknown };
}

const WINDOW_SECONDS = 15 * 60;
const IP_LIMIT = 20;
const ACCOUNT_LIMIT = 5;

const INCREMENT_WITH_TTL = `
local count = redis.call('INCR', KEYS[1])
if count == 1 then
  redis.call('EXPIRE', KEYS[1], ARGV[1])
end
return count
`;

@Injectable()
export class AuthRateLimitGuard implements CanActivate {
  constructor(private readonly redis: RedisService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RateLimitRequest>();
    const route = request.route?.path ?? '';

    if (!this.isRateLimitedRoute(route)) {
      return true;
    }

    const ip = request.ip || 'unknown';
    const routeKey = this.routeKey(route);

    try {
      await this.consume(`auth:rate:ip:${routeKey}:${this.digest(ip)}`, IP_LIMIT);

      const email =
        typeof request.body?.email === 'string'
          ? request.body.email.trim().toLowerCase()
          : '';

      if (email) {
        await this.consume(
          `auth:rate:account:${routeKey}:${this.digest(email)}`,
          ACCOUNT_LIMIT,
        );
      }
    } catch (error) {
      if (error instanceof HttpException && error.getStatus() === HttpStatus.TOO_MANY_REQUESTS) {
        throw error;
      }
      throw new ServiceUnavailableException(
        'Authentication is temporarily unavailable. Please try again shortly.',
      );
    }

    return true;
  }

  private async consume(key: string, limit: number): Promise<void> {
    const count = Number(
      await this.redis.client.eval(
        INCREMENT_WITH_TTL,
        1,
        key,
        String(WINDOW_SECONDS),
      ),
    );

    if (!Number.isFinite(count) || count > limit) {
      throw new HttpException(
        'Too many authentication attempts. Please try again later.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  private isRateLimitedRoute(route: string): boolean {
    return [
      '/auth/register',
      '/auth/login',
      '/auth/refresh',
      '/auth/resend-verification',
      '/auth/verify-email',
      '/auth/forgot-password',
      '/auth/reset-password',
    ].includes(route);
  }

  private routeKey(route: string): string {
    return route.replace(/^\/auth\//, '').replace(/[^a-z0-9-]/gi, '_');
  }

  private digest(value: string): string {
    return createHash('sha256').update(value).digest('hex');
  }
}
