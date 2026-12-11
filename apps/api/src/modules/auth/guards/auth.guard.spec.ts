import { UnauthorizedException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { AuthGuard } from './auth.guard';

describe('AuthGuard', () => {
  const makeContext = (session?: { userId?: string }) =>
    ({
      switchToHttp: () => ({
        getRequest: () => ({ session }),
      }),
    }) as unknown as ExecutionContext;

  const guard = new AuthGuard();

  it('allows a request with an authenticated session', () => {
    expect(guard.canActivate(makeContext({ userId: 'user-123' }))).toBe(true);
  });

  it('rejects a request without a session', () => {
    expect(() => guard.canActivate(makeContext())).toThrow(
      UnauthorizedException,
    );
  });

  it('rejects a session without a user ID', () => {
    expect(() => guard.canActivate(makeContext({}))).toThrow(
      UnauthorizedException,
    );
  });
});
