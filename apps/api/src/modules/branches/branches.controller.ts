
import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';

import { BranchesService } from './branches.service';
import { CreateBranchDto } from './dto/create-branch.dto';
import { UpdateBranchDto } from './dto/update-branch.dto';

import { AuthGuard } from '../auth/guards/auth.guard';
import { Roles } from '../auth/decorators/roles.decorator';

@Controller('branches')
@UseGuards(AuthGuard)
export class BranchesController {
  constructor(
    private readonly branchesService: BranchesService,
  ) {}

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
