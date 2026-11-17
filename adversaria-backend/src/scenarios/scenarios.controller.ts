import {
  Controller,
  Post,
  Body,
  ParseIntPipe,
  Param,
  Get,
  Patch,
  Delete,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ScenariosService } from './scenarios.service.js';
import { CreateScenarioDto } from './dto/create-scenario.dto.js';
import { FindScenariosQueryDto } from './dto/find-scenarios-query.dto.js';
import { UpdateScenarioDto } from './dto/update-scenario.dto.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';

@Controller('scenarios')
export class ScenariosController {
  constructor(private readonly scenariosService: ScenariosService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  async create(
    @CurrentUser('id') userId: number,
    @Body() createScenarioDto: CreateScenarioDto,
  ) {
    return await this.scenariosService.create(userId, createScenarioDto);
  }

  @Get(':id')
  async findOne(@Param('id', ParseIntPipe) id: number) {
    return await this.scenariosService.findOne(id);
  }

  @Get()
  async findAll(@Query() query: FindScenariosQueryDto) {
    return await this.scenariosService.findAll(query);
  }

  @Patch(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateScenarioDto: UpdateScenarioDto,
  ) {
    return await this.scenariosService.update(id, updateScenarioDto);
  }

  @Delete(':id')
  async remove(@Param('id', ParseIntPipe) id: number) {
    return await this.scenariosService.remove(id);
  }
}
