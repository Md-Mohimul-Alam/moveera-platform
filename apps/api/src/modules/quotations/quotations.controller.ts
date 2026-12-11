
import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import type { Request } from 'express';

import { QuotationsService } from './quotations.service';
import { CreateQuotationDto } from './dto/create-quotation.dto';
import { UpdateQuotationDto } from './dto/update-quotation.dto';
import { UpdateQuotationStatusDto } from './dto/update-quotation-status.dto';

import { AuthGuard } from '../auth/guards/auth.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UsersService } from '../users/users.service';

@Controller('quotations')
@UseGuards(AuthGuard)
@Roles('ADMIN_OWNER', 'BRANCH_MANAGER')
export class QuotationsController {
  constructor(
    private readonly quotationsService: QuotationsService,
    private readonly usersService: UsersService,
  ) {}

  private async getActor(request: Request) {
    const userId = request.session?.userId;

    if (!userId) {
      throw new UnauthorizedException(
        'Authenticated user not found.',
      );
    }

    const user = await this.usersService.findById(String(userId));

    if (!user || !user.isActive) {
      throw new ForbiddenException(
        'User account is inactive or unavailable.',
      );
    }

    return user;
  }

  @Post()
  async create(
    @Body() body: CreateQuotationDto,
    @Req() request: Request,
  ) {
    const actor = await this.getActor(request);

    const quotation = await this.quotationsService.create(
      body,
      actor,
    );

    return {
      success: true,
      message: 'Quotation created successfully.',
      data: quotation,
    };
  }

  @Get()
  async findAll(@Req() request: Request) {
    const actor = await this.getActor(request);

    const quotations =
      await this.quotationsService.findAll(actor);

    return {
      success: true,
      data: quotations,
    };
  }

  @Patch(':id/status')
  async updateStatus(
    @Param('id') id: string,
    @Body() body: UpdateQuotationStatusDto,
    @Req() request: Request,
  ) {
    const actor = await this.getActor(request);

    const quotation = await this.quotationsService.updateStatus(
      id,
      body,
      actor,
    );

    return {
      success: true,
      message: 'Quotation status updated successfully.',
      data: quotation,
    };
  }

  @Get(':id')
  async findById(
    @Param('id') id: string,
    @Req() request: Request,
  ) {
    const actor = await this.getActor(request);

    const quotation =
      await this.quotationsService.findById(id, actor);

    return {
      success: true,
      data: quotation,
    };
  }

  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body() body: UpdateQuotationDto,
    @Req() request: Request,
  ) {
    const actor = await this.getActor(request);

    const quotation = await this.quotationsService.update(
      id,
      body,
      actor,
    );

    return {
      success: true,
      message: 'Quotation updated successfully.',
      data: quotation,
    };
  }
}
