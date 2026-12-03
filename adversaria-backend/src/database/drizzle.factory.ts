import { Pool } from 'pg';
import { DRIZZLE_PROVIDER } from './database.constants.js';
import { drizzle } from 'drizzle-orm/node-postgres';
import * as schema from './drizzle/schema/index.js';
import { Logger } from '@nestjs/common';

export const drizzleProvider = {
  provide: DRIZZLE_PROVIDER,
  useFactory: async () => {
    const logger = new Logger('DatabaseModule');
    const pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      connectionTimeoutMillis: 5000,
    });

    try {
      await pool.query('SELECT 1');
      logger.log('Успешное подключение к PostgresSQL');
    } catch (error) {
      logger.error(
        'Не удалось подключиться к PostgresSQL при старте приложения',
        error,
      );
      throw error;
    }

    return drizzle(pool, { schema });
  },
};
