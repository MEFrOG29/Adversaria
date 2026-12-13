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
import { and, eq, ilike, or } from 'drizzle-orm';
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

  async findAll(
    userId: number,
    query: FindScenariosQueryDto,
  ): Promise<Scenario[]> {
    const { page = 1, limit = 50, search } = query;
    const offset = (page - 1) * limit;

    const whereCondition = search
      ? and(eq(scenarios.userId, userId), ilike(scenarios.title, `%${search}%`))
      : eq(scenarios.userId, userId);

    return await this.db
      .select()
      .from(scenarios)
      .where(whereCondition)
      .limit(limit)
      .offset(offset);
  }

  async findOne(id: number, userId: number): Promise<Scenario> {
    const [scenario] = await this.db
      .select()
      .from(scenarios)
      .where(and(eq(scenarios.id, id), eq(scenarios.userId, userId)));

    if (!scenario) {
      throw new NotFoundException(`Сценарий с ID ${id} не найден`);
    }
    return scenario;
  }

  async update(
    id: number,
    userId: number,
    dto: UpdateScenarioDto,
  ): Promise<Scenario> {
    await this.findOne(id, userId);

    const updateData: Partial<NewScenario> = {
      ...dto,
      updatedAt: new Date().toISOString(),
    };

    const [updatedScenario] = await this.db
      .update(scenarios)
      .set(updateData)
      .where(and(eq(scenarios.id, id), eq(scenarios.userId, userId)))
      .returning();

    return updatedScenario;
  }

  async remove(id: number, userId: number): Promise<{ success: boolean }> {
    await this.findOne(id, userId);

    await this.db
      .delete(scenarios)
      .where(and(eq(scenarios.id, id), eq(scenarios.userId, userId)));

    return { success: true };
  }
}
