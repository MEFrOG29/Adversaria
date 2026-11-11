import {
  users,
  NewUser,
  CleanUser,
  User,
} from '../database/drizzle/schema/index.js';
import { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { eq, ilike, or } from 'drizzle-orm';

import { CreateUserDto } from './dto/create-user.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';

import * as bcrypt from 'bcrypt';
import * as schema from '../database/drizzle/schema/index.js';
import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { POSTGRES_ERROR_CODES } from '../database/database.constants.js';
import { FindUsersQueryDto } from './dto/find-users-query.dto.js';

@Injectable()
export class UsersService {
  constructor(
    @Inject('DRIZZLE_PROVIDER')
    private readonly db: NodePgDatabase<typeof schema>,
  ) {}

  async create(dto: CreateUserDto): Promise<CleanUser> {
    try {
      const saltRounds = 12;
      const hashedPassword = await bcrypt.hash(dto.password, saltRounds);

      const newUser: NewUser = {
        login: dto.login,
        email: dto.email,
        passwordHash: hashedPassword,
        createdAt: new Date().toISOString(),
      };

      const [insertedUser] = await this.db
        .insert(users)
        .values(newUser)
        .returning();

      const { passwordHash, ...cleanUser } = insertedUser;
      return cleanUser;
    } catch (error: unknown) {
      if (
        error &&
        typeof error === 'object' &&
        'code' in error &&
        error.code === POSTGRES_ERROR_CODES.UNIQUE_VIOLATION
      ) {
        throw new ConflictException(
          'Пользователь с таким логином или email уже существует',
        );
      }
      throw error;
    }
  }

  async findAll(query: FindUsersQueryDto): Promise<CleanUser[]> {
    const { page = 1, limit = 10, search } = query;
    const offset = (page - 1) * limit;

    const whereCondition = search
      ? or(ilike(users.login, `%${search}%`), ilike(users.email, `%${search}%`))
      : undefined;

    const userList = await this.db
      .select()
      .from(users)
      .where(whereCondition)
      .limit(limit)
      .offset(offset);

    return userList.map((user) => {
      const { passwordHash, ...cleanUser } = user;
      return cleanUser;
    });
  }

  async findOne(id: number): Promise<CleanUser> {
    const [user] = await this.db.select().from(users).where(eq(users.id, id));

    if (!user) {
      throw new NotFoundException(`Пользователь с ID ${id} не найден`);
    }
    const { passwordHash, ...cleanUser } = user;
    return cleanUser;
  }

  async update(id: number, dto: UpdateUserDto): Promise<CleanUser> {
    await this.findOne(id);

    const { password, ...restDto } = dto;
    const updateData: Partial<NewUser> = { ...restDto };
    if (password) {
      const saltRounds = 12;
      updateData.passwordHash = await bcrypt.hash(password, saltRounds);
    }

    try {
      const [updateUser] = await this.db
        .update(users)
        .set(updateData)
        .where(eq(users.id, id))
        .returning();

      const { passwordHash, ...cleanUser } = updateUser;
      return cleanUser;
    } catch (error: unknown) {
      if (
        error &&
        typeof error === 'object' &&
        'code' in error &&
        error.code === POSTGRES_ERROR_CODES.UNIQUE_VIOLATION
      ) {
        throw new ConflictException(
          'Пользователь с таким логином или email уже сущетсвует',
        );
      }
      throw error;
    }
  }

  async remove(id: number): Promise<{ success: boolean }> {
    await this.findOne(id);

    await this.db.delete(users).where(eq(users.id, id));

    return { success: true };
  }

  async findByIdentifier(identifier: string): Promise<User> {
    const [user] = await this.db
      .select()
      .from(users)
      .where(or(eq(users.login, identifier), eq(users.email, identifier)));

    if (!user) throw new NotFoundException(`Пользователь не найден`);
    return user;
  }
}
