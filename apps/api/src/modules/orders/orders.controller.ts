import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';

import type { Request } from 'express';

import { OrdersService } from './orders.service';
import { ConvertQuotationDto } from './dto/convert-quotation.dto';

import { AuthGuard } from '../auth/guards/auth.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UsersService } from '../users/users.service';

@Controller('orders')
@UseGuards(AuthGuard)
@Roles('ADMIN_OWNER', 'BRANCH_MANAGER')
export class OrdersController {
  constructor(
    private readonly ordersService: OrdersService,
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

  @Post('convert')
  async convertQuotation(
    @Body() body: ConvertQuotationDto,
    @Req() request: Request,
  ) {
    const actor = await this.getActor(request);

    const order = await this.ordersService.convertQuotation(
      body,
      actor,
    );

    return {
      success: true,
      message: 'Quotation converted into order successfully.',
      data: order,
    };
  }

  @Get()
  async findAll(@Req() request: Request) {
    const actor = await this.getActor(request);

    const orders = await this.ordersService.findAll(actor);

    return {
      success: true,
      data: orders,
    };
  }

  @Get(':id')
  async findById(
    @Param('id') id: string,
    @Req() request: Request,
  ) {
    const actor = await this.getActor(request);

    const order = await this.ordersService.findById(
      id,
      actor,
    );

    return {
      success: true,
      data: order,
    };
  }
}
