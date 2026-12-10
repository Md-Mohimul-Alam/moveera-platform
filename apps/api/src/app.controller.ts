
import {
  Controller,
  Get,
  UseGuards,
} from '@nestjs/common';

import { AuthGuard } from './modules/auth/guards/auth.guard';
import { RolesGuard } from './modules/auth/guards/roles.guard';
import { Roles } from './modules/auth/decorators/roles.decorator';

@Controller()
export class AppController {
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('ADMIN_OWNER')
  @Get('admin/test')
  adminTest() {
    return {
      success: true,
      message: 'Super Admin access granted',
    };
  }
}
