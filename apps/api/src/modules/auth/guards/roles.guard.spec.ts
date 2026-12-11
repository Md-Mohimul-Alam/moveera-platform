import {
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { UsersService } from '../../users/users.service';
import { RolesGuard } from './roles.guard';

describe('RolesGuard', () => {
  let guard: RolesGuard;
  let reflector: { getAllAndOverride: jest.Mock };
  let usersService: { findById: jest.Mock };

  const makeContext = (userId?: string) =>
    ({
      getHandler: () => function handler() {},
      getClass: () => class Controller {},
      switchToHttp: () => ({
        getRequest: () => ({ session: userId ? { userId } : undefined }),
      }),
    }) as unknown as ExecutionContext;

  beforeEach(() => {
    reflector = { getAllAndOverride: jest.fn() };
    usersService = { findById: jest.fn() };
    guard = new RolesGuard(
      reflector as unknown as Reflector,
      usersService as unknown as UsersService,
    );
  });

  it('allows routes without role metadata without loading a user', async () => {
    reflector.getAllAndOverride.mockReturnValue(undefined);

    await expect(guard.canActivate(makeContext())).resolves.toBe(true);
    expect(usersService.findById).not.toHaveBeenCalled();
  });

  it('rejects a missing session', async () => {
    reflector.getAllAndOverride.mockReturnValue(['ADMIN_OWNER']);

    await expect(guard.canActivate(makeContext())).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('rejects a deleted user with 401', async () => {
    reflector.getAllAndOverride.mockReturnValue(['ADMIN_OWNER']);
    usersService.findById.mockResolvedValue(null);

    await expect(
      guard.canActivate(makeContext('user-123')),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rejects an inactive user with 401', async () => {
    reflector.getAllAndOverride.mockReturnValue(['ADMIN_OWNER']);
    usersService.findById.mockResolvedValue({
      isActive: false,
      role: 'ADMIN_OWNER',
    });

    await expect(
      guard.canActivate(makeContext('user-123')),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rejects a role that is not permitted', async () => {
    reflector.getAllAndOverride.mockReturnValue(['ADMIN_OWNER']);
    usersService.findById.mockResolvedValue({
      isActive: true,
      role: 'STAFF',
    });

    await expect(
      guard.canActivate(makeContext('user-123')),
    ).rejects.toThrow(ForbiddenException);
  });

  it('allows an active user with a permitted role', async () => {
    reflector.getAllAndOverride.mockReturnValue(['BRANCH_MANAGER']);
    usersService.findById.mockResolvedValue({
      isActive: true,
      role: 'BRANCH_MANAGER',
    });

    await expect(
      guard.canActivate(makeContext('user-123')),
    ).resolves.toBe(true);
  });
});
