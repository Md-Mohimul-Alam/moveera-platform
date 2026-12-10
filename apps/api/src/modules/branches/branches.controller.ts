import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Patch,
  UseGuards,
} from '@nestjs/common';

import { BranchesService } from './branches.service';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

@Controller('branches')
@UseGuards(AuthGuard, RolesGuard)
export class BranchesController {
  constructor(
    private readonly branchesService: BranchesService,
  ) {}

  @Post()
  @Roles('ADMIN_OWNER')
  async create(
    @Body()
    body: {
      name: string;
      code: string;
      address?: string;
      city?: string;
    },
  ) {
    const branch = await this.branchesService.create(body);

    return {
      success: true,
      message: 'Branch created successfully',
      data: { branch },
    };
  }

  @Get()
  @Roles('ADMIN_OWNER')
  async findAll() {
    const branches = await this.branchesService.findAll();

    return {
      success: true,
      data: { branches },
    };
  }

  @Get(':id')
  @Roles('ADMIN_OWNER')
  async findById(@Param('id') id: string) {
    const branch = await this.branchesService.findById(id);

    return {
      success: true,
      data: { branch },
    };
  }

  @Patch(':id')
  @Roles('ADMIN_OWNER')
  async update(
    @Param('id') id: string,
    @Body()
    body: {
      name?: string;
      code?: string;
      address?: string;
      city?: string;
    },
  ) {
    const branch = await this.branchesService.update(id, body);

    return {
      success: true,
      message: 'Branch updated successfully',
      data: { branch },
    };
  }

  @Patch(':id/deactivate')
  @Roles('ADMIN_OWNER')
  async deactivate(@Param('id') id: string) {
    const branch = await this.branchesService.deactivate(id);

    return {
      success: true,
      message: 'Branch deactivated successfully',
      data: { branch },
    };
  }
}
