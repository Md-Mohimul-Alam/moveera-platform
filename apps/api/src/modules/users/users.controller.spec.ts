
import { ForbiddenException } from '@nestjs/common';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { BranchesService } from '../branches/branches.service';
import { UserDocument } from './schemas/user.schema';
import type { Request } from 'express';

describe('UsersController security', () => {
  let controller: UsersController;

  let usersService: {
    findById: jest.Mock;
    findAll: jest.Mock;
    update: jest.Mock;
    setActiveStatus: jest.Mock;
  };

  let branchesService: {
    findById: jest.Mock;
  };

  const branchA = 'aaaaaaaaaaaaaaaaaaaaaaaa';
  const branchB = 'bbbbbbbbbbbbbbbbbbbbbbbb';

  const makeUser = (overrides: Record<string, unknown> = {}) =>
    ({
      _id: { toString: () => '111111111111111111111111' },
      name: 'Test User',
      email: 'test@example.com',
      role: 'STAFF',
      branchIds: [{ toString: () => branchA }],
      isActive: true,
      isEmailVerified: false,
      ...overrides,
    }) as unknown as UserDocument;

  const makeRequest = () =>
    ({
      session: { userId: '111111111111111111111111' },
    }) as unknown as Request;

  beforeEach(() => {
    usersService = {
      findById: jest.fn(),
      findAll: jest.fn(),
      update: jest.fn(),
      setActiveStatus: jest.fn(),
    };

    branchesService = {
      findById: jest.fn().mockResolvedValue({ isActive: true }),
    };

    controller = new UsersController(
      usersService as unknown as UsersService,
      branchesService as unknown as BranchesService,
    );
  });

  it('blocks Admin/Owner from changing their own role', async () => {
    const admin = makeUser({
      role: 'ADMIN_OWNER',
      branchIds: [],
    });

    usersService.findById.mockResolvedValue(admin);

    await expect(
      controller.update(
        '111111111111111111111111',
        { role: 'STAFF' },
        makeRequest(),
      ),
    ).rejects.toThrow(ForbiddenException);

    expect(usersService.update).not.toHaveBeenCalled();
  });

  it('blocks Admin/Owner from changing their own branches', async () => {
    const admin = makeUser({
      role: 'ADMIN_OWNER',
      branchIds: [],
    });

    usersService.findById.mockResolvedValue(admin);

    await expect(
      controller.update(
        '111111111111111111111111',
        { branchIds: [branchA] },
        makeRequest(),
      ),
    ).rejects.toThrow(ForbiddenException);

    expect(usersService.update).not.toHaveBeenCalled();
  });

  it('blocks account status changes through the general update endpoint', async () => {
    const admin = makeUser({
      role: 'ADMIN_OWNER',
      branchIds: [],
    });

    const staff = makeUser({
      _id: { toString: () => '222222222222222222222222' },
    });

    usersService.findById
      .mockResolvedValueOnce(admin)
      .mockResolvedValueOnce(staff);

    await expect(
      controller.update(
        '222222222222222222222222',
        { isActive: false },
        makeRequest(),
      ),
    ).rejects.toThrow(ForbiddenException);

    expect(usersService.update).not.toHaveBeenCalled();
  });

  it('blocks Branch Managers from changing Staff roles', async () => {
    const manager = makeUser({
      role: 'BRANCH_MANAGER',
      branchIds: [{ toString: () => branchA }],
    });

    const staff = makeUser({
      _id: { toString: () => '222222222222222222222222' },
    });

    usersService.findById
      .mockResolvedValueOnce(manager)
      .mockResolvedValueOnce(staff);

    await expect(
      controller.update(
        '222222222222222222222222',
        { role: 'BRANCH_MANAGER' },
        makeRequest(),
      ),
    ).rejects.toThrow(ForbiddenException);

    expect(usersService.update).not.toHaveBeenCalled();
  });

  it('blocks Branch Managers from updating Staff outside their branches', async () => {
    const manager = makeUser({
      role: 'BRANCH_MANAGER',
      branchIds: [{ toString: () => branchA }],
    });

    const staff = makeUser({
      _id: { toString: () => '222222222222222222222222' },
      branchIds: [{ toString: () => branchB }],
    });

    usersService.findById
      .mockResolvedValueOnce(manager)
      .mockResolvedValueOnce(staff);

    await expect(
      controller.update(
        '222222222222222222222222',
        { name: 'Updated Name' },
        makeRequest(),
      ),
    ).rejects.toThrow(ForbiddenException);

    expect(usersService.update).not.toHaveBeenCalled();
  });

  it('filters Branch Manager user-list branch assignments', async () => {
    const manager = makeUser({
      role: 'BRANCH_MANAGER',
      branchIds: [{ toString: () => branchA }],
    });

    const staff = makeUser({
      _id: { toString: () => '222222222222222222222222' },
      branchIds: [
        { toString: () => branchA },
        { toString: () => branchB },
      ],
    });

    usersService.findById.mockResolvedValue(manager);
    usersService.findAll.mockResolvedValue([staff]);

    const result = await controller.findAll(makeRequest());

    expect(result.data[0].branchIds).toEqual([branchA]);

    expect(usersService.findAll).toHaveBeenCalledWith({
      branchIds: { $in: [branchA] },
    });
  });

  it('allows Branch Managers to change status of Staff in their branches', async () => {
    const manager = makeUser({
      role: 'BRANCH_MANAGER',
      branchIds: [{ toString: () => branchA }],
    });

    const staff = makeUser({
      _id: { toString: () => '222222222222222222222222' },
      branchIds: [{ toString: () => branchA }],
      isActive: false,
    });

    usersService.findById
      .mockResolvedValueOnce(manager)
      .mockResolvedValueOnce(staff);

    usersService.setActiveStatus.mockResolvedValue(staff);

    const result = await controller.setStatus(
      '222222222222222222222222',
      { isActive: false },
      makeRequest(),
    );

    expect(result.data.user.branchIds).toEqual([branchA]);
    expect(result.data.user.isActive).toBe(false);

    expect(usersService.setActiveStatus).toHaveBeenCalledWith(
      '222222222222222222222222',
      false,
    );
  });

  it('blocks Branch Managers from changing status outside their branches', async () => {
    const manager = makeUser({
      role: 'BRANCH_MANAGER',
      branchIds: [{ toString: () => branchA }],
    });

    const staff = makeUser({
      _id: { toString: () => '222222222222222222222222' },
      branchIds: [{ toString: () => branchB }],
    });

    usersService.findById
      .mockResolvedValueOnce(manager)
      .mockResolvedValueOnce(staff);

    await expect(
      controller.setStatus(
        '222222222222222222222222',
        { isActive: false },
        makeRequest(),
      ),
    ).rejects.toThrow(ForbiddenException);

    expect(usersService.setActiveStatus).not.toHaveBeenCalled();
  });
});
