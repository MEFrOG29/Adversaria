import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  scenarios,
  Scenario,
  NewScenario,
} from '../database/drizzle/schema/index.js';
import * as schema from '../database/drizzle/schema/index.js';
import { CreateScenarioDto } from './dto/create-scenario.dto.js';
import { FindScenariosQueryDto } from './dto/find-scenarios-query.dto.js';
import { eq, ilike, or } from 'drizzle-orm';
import { UpdateScenarioDto } from './dto/update-scenario.dto.js';

@Injectable()
export class ScenariosService {
  constructor(
    @Inject('DRIZZLE_PROVIDER')
    private readonly db: NodePgDatabase<typeof schema>,
  ) {}

  async create(userId: number, dto: CreateScenarioDto): Promise<Scenario> {
    const [newScenario] = await this.db
      .insert(scenarios)
      .values({
        userId: userId,
        title: dto.title,
        graphData: dto.graphData,
        updatedAt: new Date().toISOString(),
      })
      .returning();

    return newScenario;
  }

  async findAll(query: FindScenariosQueryDto): Promise<Scenario[]> {
    const { page = 1, limit = 10, search } = query;
    const offset = (page - 1) * limit;

    const whereCondition = search
      ? or(ilike(scenarios.title, `%${search}%`))
      : undefined;

    const scenariosList = await this.db
      .select()
      .from(scenarios)
      .where(whereCondition)
      .limit(limit)
      .offset(offset);

    return scenariosList;
  }

  async findOne(id: number): Promise<Scenario> {
    const [scenario] = await this.db
      .select()
      .from(scenarios)
      .where(eq(scenarios.id, id));

    if (!scenario) {
      throw new NotFoundException(`Сценарий с ID ${id} не найден`);
    }
    return scenario;
  }

  async update(id: number, dto: UpdateScenarioDto): Promise<Scenario> {
    await this.findOne(id);

    const updateData: Partial<NewScenario> = { ...dto };

    const [updateScenario] = await this.db
      .update(scenarios)
      .set(updateData)
      .where(eq(scenarios.id, id))
      .returning();

    return updateScenario;
  }

  async remove(id: number): Promise<{ success: boolean }> {
    await this.findOne(id);

    await this.db.delete(scenarios).where(eq(scenarios.id, id));

    return { success: true };
  }
}
