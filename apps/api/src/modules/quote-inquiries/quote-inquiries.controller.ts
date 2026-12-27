import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UnauthorizedException,
  ForbiddenException,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';

import { QuoteInquiriesService } from './quote-inquiries.service';
import { CreateQuoteInquiryDto } from './dto/create-quote-inquiry.dto';
import { UpdateQuoteInquiryDto } from './dto/update-quote-inquiry.dto';

import { AuthGuard } from '../auth/guards/auth.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UsersService } from '../users/users.service';

@Controller('quote-inquiries')
export class QuoteInquiriesController {
  constructor(
    private readonly inquiriesService: QuoteInquiriesService,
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

  // Public endpoint: customers do not need an account.
  @Post()
  async create(@Body() body: CreateQuoteInquiryDto) {
    const inquiry = await this.inquiriesService.create(body);

    return {
      success: true,
      message: 'Quote inquiry submitted successfully.',
      data: inquiry,
    };
  }

  @Get()
  @UseGuards(AuthGuard)
  @Roles('ADMIN_OWNER', 'BRANCH_MANAGER')
  async findAll(@Req() request: Request) {
    const actor = await this.getActor(request);
    const inquiries = await this.inquiriesService.findAll(actor);

    return {
      success: true,
      data: inquiries,
    };
  }

  @Get(':id')
  @UseGuards(AuthGuard)
  @Roles('ADMIN_OWNER', 'BRANCH_MANAGER')
  async findById(
    @Param('id') id: string,
    @Req() request: Request,
  ) {
    const actor = await this.getActor(request);
    const inquiry = await this.inquiriesService.findById(id, actor);

    return {
      success: true,
      data: inquiry,
    };
  }

  @Patch(':id')
  @UseGuards(AuthGuard)
  @Roles('ADMIN_OWNER', 'BRANCH_MANAGER')
  async update(
    @Param('id') id: string,
    @Body() body: UpdateQuoteInquiryDto,
    @Req() request: Request,
  ) {
    const actor = await this.getActor(request);
    const inquiry = await this.inquiriesService.update(
      id,
      body,
      actor,
    );

    return {
      success: true,
      message: 'Quote inquiry updated successfully.',
      data: inquiry,
    };
  }
}
