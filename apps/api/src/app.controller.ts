
import {
  Controller,
  Get,
  UseGuards,
} from '@nestjs/common';

import { AuthGuard } from './modules/auth/guards/auth.guard';
import { Roles } from './modules/auth/decorators/roles.decorator';

@Controller()
@UseGuards(AuthGuard)
export class AppController {
  @Roles('ADMIN_OWNER')
  @Get('admin/test')
  adminTest() {
    return {
      success: true,
      message: 'Admin / Owner access granted',
    };
  }
}
