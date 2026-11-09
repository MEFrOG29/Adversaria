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
  @ValidateNested({ each: true })
  @Type(() => GraphNodeDto)
  nodes: GraphNodeDto[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => GraphEdgeDto)
  edges: GraphEdgeDto[];
}

export class CreateScenarioDto {
  @IsString()
  @IsNotEmpty()
  @Length(3, 100, {
    message: 'Название графа должно быть от 3 до 100 символов',
  })
  title: string;

  @IsObject()
  @ValidateNested()
  @Type(() => GraphDataDto)
  graphData: GraphDataDto;
}
