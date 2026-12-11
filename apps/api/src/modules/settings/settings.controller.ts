import {
  Body,
  Controller,
  Get,
  Patch,
  Req,
  UseGuards,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';

import type { Request } from 'express';

import { SettingsService } from './settings.service';
import { UpdateSettingsDto } from './dto/update-settings.dto';

import { AuthGuard } from '../auth/guards/auth.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UsersService } from '../users/users.service';

@Controller('settings')
@UseGuards(AuthGuard)
@Roles('ADMIN_OWNER', 'BRANCH_MANAGER', 'STAFF')
export class SettingsController {
  constructor(
    private readonly settingsService: SettingsService,
    private readonly usersService: UsersService,
  ) {}

  private async getActor(request: Request) {
    const userId = request.session?.userId;

    if (!userId) {
      throw new UnauthorizedException(
        'Authenticated user not found.',
      );
    }

    const user = await this.usersService.findById(
      String(userId),
    );

    if (!user || !user.isActive) {
      throw new ForbiddenException(
        'User account is inactive or unavailable.',
      );
    }

    return user;
  }

  @Get()
  async getSettings(@Req() request: Request) {
    await this.getActor(request);

    const settings = await this.settingsService.getSettings();

    return {
      success: true,
      data: settings,
    };
  }

  @Patch()
  @Roles('ADMIN_OWNER')
  async updateSettings(
    @Body() body: UpdateSettingsDto,
    @Req() request: Request,
  ) {
    const actor = await this.getActor(request);

    const settings =
      await this.settingsService.updateSettings(body, actor);

    return {
      success: true,
      message: 'Settings updated successfully.',
      data: settings,
    };
  }
}
