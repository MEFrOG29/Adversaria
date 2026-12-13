import { Type } from 'class-transformer';
import {
  IsArray,
  IsNotEmpty,
  IsObject,
  IsString,
  Length,
  ValidateNested,
} from 'class-validator';

class GraphNodeDto {
  @IsString()
  @IsNotEmpty()
  id: string;

  @IsString()
  @IsNotEmpty()
  label: string;
}

class GraphEdgeDto {
  @IsString()
  @IsNotEmpty()
  source: string;

  @IsString()
  @IsNotEmpty()
  target: string;
}

class GraphDataDto {
  @IsArray()
  nodes: Record<string, unknown>[];

  @IsArray()
  edges: Record<string, unknown>[];
}

export class CreateScenarioDto {
  @IsString()
  @IsNotEmpty()
  @Length(1, 100, {
    message: 'Название графа должно быть от 1 до 100 символов',
  })
  title: string;

  @IsObject()
  @ValidateNested()
  @Type(() => GraphDataDto)
  graphData: GraphDataDto;
}
