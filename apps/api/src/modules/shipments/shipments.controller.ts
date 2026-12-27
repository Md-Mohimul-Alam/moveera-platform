
import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Req,
  ForbiddenException,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';

import { ShipmentsService } from './shipments.service';
import { UsersService } from '../users/users.service';

import { AuthGuard } from '../auth/guards/auth.guard';
import { Roles } from '../auth/decorators/roles.decorator';

import { CreateShipmentDto } from './dto/create-shipment.dto';
import { UpdateShipmentDto } from './dto/update-shipment.dto';
import { UpdateShipmentStatusDto } from './dto/update-shipment-status.dto';
import { UpdateChinaWarehouseStatusDto } from './dto/update-china-warehouse-status.dto';

@Controller('shipments')
@UseGuards(AuthGuard)
@Roles('ADMIN_OWNER', 'BRANCH_MANAGER', 'STAFF')
export class ShipmentsController {
  constructor(
    private readonly shipmentsService: ShipmentsService,
    private readonly usersService: UsersService,
  ) {}

  private async getActor(request: Request) {
    const userId = request.session?.userId;

    if (!userId) {
      throw new ForbiddenException('Authentication required');
    }

    const actor = await this.usersService.findById(userId);

    if (!actor || !actor.isActive) {
      throw new ForbiddenException(
        'User is inactive or unavailable',
      );
    }

    return actor;
  }

  @Post()
  @Roles('ADMIN_OWNER', 'BRANCH_MANAGER')
  async create(
    @Body() body: CreateShipmentDto,
    @Req() request: Request,
  ) {
    const actor = await this.getActor(request);
    const shipment = await this.shipmentsService.create(body, actor);

    return {
      success: true,
      message: 'Shipment created successfully',
      data: shipment,
    };
  }

  @Get()
  async findAll(@Req() request: Request) {
    const actor = await this.getActor(request);
    const shipments = await this.shipmentsService.findAll(actor);

    return {
      success: true,
      data: shipments,
    };
  }

  // Keep this route before @Get(':id').
  @Get('china-warehouse')
  async findChinaWarehouseShipments(
    @Req() request: Request,
  ) {
    const actor = await this.getActor(request);
    const shipments =
      await this.shipmentsService.findChinaWarehouseShipments(actor);

    return {
      success: true,
      data: shipments,
    };
  }

  @Get(':id')
  async findById(
    @Param('id') id: string,
    @Req() request: Request,
  ) {
    const actor = await this.getActor(request);
    const shipment = await this.shipmentsService.findById(id, actor);

    return {
      success: true,
      data: shipment,
    };
  }

  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body() body: UpdateShipmentDto,
    @Req() request: Request,
  ) {
    const actor = await this.getActor(request);
    const shipment = await this.shipmentsService.update(
      id,
      body,
      actor,
    );

    return {
      success: true,
      message: 'Shipment updated successfully',
      data: shipment,
    };
  }

  @Patch(':id/status')
  async updateStatus(
    @Param('id') id: string,
    @Body() body: UpdateShipmentStatusDto,
    @Req() request: Request,
  ) {
    const actor = await this.getActor(request);
    const shipment = await this.shipmentsService.updateStatus(
      id,
      body.status,
      body.note,
      actor,
    );

    return {
      success: true,
      message: 'Shipment status updated successfully',
      data: shipment,
    };
  }

  @Patch(':id/china-warehouse')
  async updateChinaWarehouseStatus(
    @Param('id') id: string,
    @Body() body: UpdateChinaWarehouseStatusDto,
    @Req() request: Request,
  ) {
    const actor = await this.getActor(request);
    const shipment =
      await this.shipmentsService.updateChinaWarehouseStatus(
        id,
        body.status,
        body.note,
        actor,
      );

    return {
      success: true,
      message: 'China Warehouse status updated successfully',
      data: shipment,
    };
  }
}
