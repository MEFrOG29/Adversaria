import { Pool } from 'pg';
import { DRIZZLE_PROVIDER } from './database.constants.js';
import { drizzle } from 'drizzle-orm/node-postgres';
import * as schema from './drizzle/schema/index.js';

export const drizzleProvider = {
  provide: DRIZZLE_PROVIDER,
  useFactory: () => {
    const pool = new Pool({
      connectionString: process.env.DATABASE_URL,
    });

    return drizzle(pool, { schema });
  },
};
