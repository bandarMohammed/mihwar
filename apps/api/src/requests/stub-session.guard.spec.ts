import type { ExecutionContext } from '@nestjs/common';
import { StubSessionGuard, type AuthedRequest } from './stub-session.guard';
import { STUB_USERS } from './stubs/stub-data';

function contextFor(request: AuthedRequest): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

describe('StubSessionGuard (T-203, temporary until T-101)', () => {
  const guard = new StubSessionGuard();
  const original = process.env.NODE_ENV;
  afterEach(() => {
    process.env.NODE_ENV = original;
  });

  it('T-203 AC-214: a request without a signed-in user is refused with 401', () => {
    expect(() => guard.canActivate(contextFor({ headers: {} }))).toThrow();
    try {
      guard.canActivate(
        contextFor({ headers: { 'x-stub-user-id': 'nobody' } }),
      );
    } catch (e) {
      expect((e as { getStatus(): number }).getStatus()).toBe(401);
    }
  });

  it('T-203 AC-214: a known stub user is let in and attached to the request', () => {
    const request: AuthedRequest = {
      headers: { 'x-stub-user-id': STUB_USERS[0].userId },
    };
    expect(guard.canActivate(contextFor(request))).toBe(true);
    expect(request.user?.userId).toBe(STUB_USERS[0].userId);
  });

  it('T-203 AC-214: the stub sign-in is refused in production', () => {
    process.env.NODE_ENV = 'production';
    const request: AuthedRequest = {
      headers: { 'x-stub-user-id': STUB_USERS[0].userId },
    };
    expect(() => guard.canActivate(contextFor(request))).toThrow();
    expect(request.user).toBeUndefined();
  });
});
