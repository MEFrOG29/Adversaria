import { PartialType } from '@nestjs/mapped-types';
import { CreateScenarioDto } from './create-scenario.dto.js';

export class UpdateScenarioDto extends PartialType(CreateScenarioDto) {}
