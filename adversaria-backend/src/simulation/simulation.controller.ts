import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { RunSimulationDto } from './dto/run-simulation.dto.js';
import {
  SimulationService,
  type RunSimulationResponse,
} from './simulation.service.js';

@Controller('simulation')
export class SimulationController {
  constructor(private readonly simulationService: SimulationService) {}

  @Post('run')
  @HttpCode(HttpStatus.OK)
  async runSimulation(
    @Body() dto: RunSimulationDto,
  ): Promise<RunSimulationResponse> {
    return this.simulationService.runSimulation(dto);
  }
}
