
import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';

import { BranchesService } from './branches.service';
import { CreateBranchDto } from './dto/create-branch.dto';
import { UpdateBranchDto } from './dto/update-branch.dto';

import { AuthGuard } from '../auth/guards/auth.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UsersService } from '../users/users.service';

@Controller('branches')
@UseGuards(AuthGuard)
export class BranchesController {
  constructor(
    private readonly branchesService: BranchesService,
    private readonly usersService: UsersService,
  ) {}

  private async getActor(request: Request) {
    const userId = request.session?.userId;

    if (!userId) {
      throw new UnauthorizedException('Authenticated user not found.');
    }

    const user = await this.usersService.findById(String(userId));

    if (!user || !user.isActive) {
      throw new ForbiddenException('User account is inactive or unavailable.');
    }

    return user;
  }

  @Get('accessible')
  @Roles('ADMIN_OWNER', 'BRANCH_MANAGER', 'STAFF')
  async findAccessible(@Req() request: Request) {
    const actor = await this.getActor(request);
    const branches = await this.branchesService.findAccessible(actor);

    return {
      success: true,
      data: branches,
    };
  }

  // Active destination branches for order-to-shipment conversion.
  @Get('destinations')
  @Roles('ADMIN_OWNER', 'BRANCH_MANAGER')
  async findDestinations() {
    const branches = await this.branchesService.findActive();

    return {
      success: true,
      data: branches,
    };
  }

  @Post()
  @Roles('ADMIN_OWNER')
  create(@Body() body: CreateBranchDto) {
    return this.branchesService.create(body);
  }

  @Get()
  @Roles('ADMIN_OWNER')
  findAll() {
    return this.branchesService.findAll();
  }

  @Get(':id')
  @Roles('ADMIN_OWNER')
  findOne(@Param('id') id: string) {
    return this.branchesService.findById(id);
  }

  @Patch(':id')
  @Roles('ADMIN_OWNER')
  update(
    @Param('id') id: string,
    @Body() body: UpdateBranchDto,
  ) {
    return this.branchesService.update(id, body);
  }

  @Patch(':id/deactivate')
  @Roles('ADMIN_OWNER')
  deactivate(@Param('id') id: string) {
    return this.branchesService.deactivate(id);
  }

  @Patch(':id/activate')
  @Roles('ADMIN_OWNER')
  activate(@Param('id') id: string) {
    return this.branchesService.activate(id);
  }
}
