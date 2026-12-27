
import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';

import { UsersService } from './users.service';
import { BranchesService } from '../branches/branches.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UpdateUserStatusDto } from './dto/update-user-status.dto';
import { UserDocument } from './schemas/user.schema';

import { AuthGuard } from '../auth/guards/auth.guard';
import { Roles } from '../auth/decorators/roles.decorator';

@Controller('users')
@UseGuards(AuthGuard)
@Roles('ADMIN_OWNER', 'BRANCH_MANAGER')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly branchesService: BranchesService,
  ) {}

  private toSafeUser(
    user: UserDocument,
    visibleBranchIds?: string[],
  ) {
    const branchIds = user.branchIds.map((id) => id.toString());

    return {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      branchIds: visibleBranchIds
        ? branchIds.filter((id) => visibleBranchIds.includes(id))
        : branchIds,
      isActive: user.isActive,
      isEmailVerified: user.isEmailVerified,
    };
  }

  private async getActor(request: Request) {
    const actor = await this.usersService.findById(
      request.session.userId!,
    );

    if (!actor || !actor.isActive) {
      throw new ForbiddenException(
        'User is inactive or unavailable',
      );
    }

    return actor;
  }


  @Get('available-branches')
  async findAvailableBranches(@Req() request: Request) {
    const actor = await this.getActor(request);
    const branches = await this.branchesService.findActive();

    const accessibleBranches =
      actor.role === 'ADMIN_OWNER'
        ? branches
        : branches.filter((branch) =>
            actor.branchIds.some(
              (id) => id.toString() === branch._id.toString(),
            ),
          );

    return {
      success: true,
      data: accessibleBranches,
    };
  }



  private async validateBranchAssignments(branchIds: string[]) {
    for (const branchId of branchIds) {
      const branch =
        await this.branchesService.findById(branchId);

      if (!branch.isActive) {
        throw new ForbiddenException(
          'Cannot assign a user to an inactive branch',
        );
      }
    }
  }

  @Get()
  async findAll(@Req() request: Request) {
    const actor = await this.getActor(request);

    if (actor.role === 'ADMIN_OWNER') {
      const users = await this.usersService.findAll();

      return {
        success: true,
        data: users.map((user) => this.toSafeUser(user)),
      };
    }

    const allowedBranchIds = actor.branchIds.map(
      (id) => id.toString(),
    );

    const users = await this.usersService.findAll({
      branchIds: {
        $in: allowedBranchIds,
      },
    });

    return {
      success: true,
      data: users.map((user) =>
        this.toSafeUser(user, allowedBranchIds),
      ),
    };
  }

  @Post()
  async create(
    @Body() body: CreateUserDto,
    @Req() request: Request,
  ) {
    const actor = await this.getActor(request);
    const requestedBranchIds = body.branchIds ?? [];

    if (actor.role === 'BRANCH_MANAGER') {
      const allowedBranchIds = actor.branchIds.map(
        (id) => id.toString(),
      );

      if (body.role !== 'STAFF') {
        throw new ForbiddenException(
          'Branch Managers can create Staff accounts only',
        );
      }

      if (
        requestedBranchIds.length === 0 ||
        requestedBranchIds.some(
          (id) => !allowedBranchIds.includes(id),
        )
      ) {
        throw new ForbiddenException(
          'You can only assign Staff to your own branches',
        );
      }
    }

    if (
      body.role !== 'ADMIN_OWNER' &&
      requestedBranchIds.length === 0
    ) {
      throw new ForbiddenException(
        'A branch must be assigned to this user',
      );
    }

    await this.validateBranchAssignments(requestedBranchIds);

    const user = await this.usersService.create(body);

    return {
      success: true,
      message: 'User created successfully',
      data: {
        user: this.toSafeUser(user),
      },
    };
  }

  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body() body: UpdateUserDto,
    @Req() request: Request,
  ) {
    const actor = await this.getActor(request);
    const target = await this.usersService.findById(id);

    if (!target) {
      throw new NotFoundException('User not found');
    }

    const isSelf =
      actor._id.toString() === target._id.toString();

    if (body.isActive !== undefined) {
      throw new ForbiddenException(
        'Use the dedicated account status endpoint to activate or deactivate users',
      );
    }

    if (
      isSelf &&
      (body.role !== undefined || body.branchIds !== undefined)
    ) {
      throw new ForbiddenException(
        'You cannot change your own role or branch assignments',
      );
    }

    const allowedBranchIds = actor.branchIds.map(
      (branchId) => branchId.toString(),
    );

    if (actor.role === 'BRANCH_MANAGER') {
      if (target.role !== 'STAFF') {
        throw new ForbiddenException(
          'Branch Managers can update Staff accounts only',
        );
      }

      const targetBranchIds = target.branchIds.map(
        (branchId) => branchId.toString(),
      );

      if (
        targetBranchIds.length === 0 ||
        targetBranchIds.some(
          (branchId) => !allowedBranchIds.includes(branchId),
        )
      ) {
        throw new ForbiddenException(
          'You cannot manage Staff outside your assigned branches',
        );
      }

      if (body.role !== undefined) {
        throw new ForbiddenException(
          'Branch Managers cannot change Staff roles',
        );
      }

      if (
        body.branchIds &&
        (
          body.branchIds.length === 0 ||
          body.branchIds.some(
            (branchId) => !allowedBranchIds.includes(branchId),
          )
        )
      ) {
        throw new ForbiddenException(
          'You can only assign Staff to your own branches',
        );
      }
    }

    const effectiveRole = body.role ?? target.role;
    const effectiveBranchIds =
      body.branchIds ??
      target.branchIds.map((branchId) => branchId.toString());

    if (
      effectiveRole !== 'ADMIN_OWNER' &&
      effectiveBranchIds.length === 0
    ) {
      throw new ForbiddenException(
        'A branch must be assigned to this user',
      );
    }

    await this.validateBranchAssignments(effectiveBranchIds);

    const updatedUser = await this.usersService.update(
      id,
      body,
    );

    return {
      success: true,
      message: 'User updated successfully',
      data: {
        user: this.toSafeUser(
          updatedUser,
          actor.role === 'BRANCH_MANAGER'
            ? allowedBranchIds
            : undefined,
        ),
      },
    };
  }

  @Patch(':id/status')
  async setStatus(
    @Param('id') id: string,
    @Body() body: UpdateUserStatusDto,
    @Req() request: Request,
  ) {
    const actor = await this.getActor(request);
    const target = await this.usersService.findById(id);

    if (!target) {
      throw new NotFoundException('User not found');
    }

    if (actor._id.toString() === target._id.toString()) {
      throw new ForbiddenException(
        'You cannot change your own account status',
      );
    }

    const allowedBranchIds = actor.branchIds.map(
      (branchId) => branchId.toString(),
    );

    if (actor.role === 'BRANCH_MANAGER') {
      if (target.role !== 'STAFF') {
        throw new ForbiddenException(
          'Branch Managers can manage Staff accounts only',
        );
      }

      const targetBranchIds = target.branchIds.map(
        (branchId) => branchId.toString(),
      );

      if (
        targetBranchIds.length === 0 ||
        targetBranchIds.some(
          (branchId) => !allowedBranchIds.includes(branchId),
        )
      ) {
        throw new ForbiddenException(
          'You cannot manage Staff outside your assigned branches',
        );
      }
    }

    const updatedUser = await this.usersService.setActiveStatus(
      id,
      body.isActive,
    );

    return {
      success: true,
      message: body.isActive
        ? 'User activated successfully'
        : 'User deactivated successfully',
      data: {
        user: this.toSafeUser(
          updatedUser,
          actor.role === 'BRANCH_MANAGER'
            ? allowedBranchIds
            : undefined,
        ),
      },
    };
  }
}
