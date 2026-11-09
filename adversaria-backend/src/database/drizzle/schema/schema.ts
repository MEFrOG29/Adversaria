import {
  pgTable,
  unique,
  serial,
  varchar,
  timestamp,
  foreignKey,
  integer,
  jsonb,
  text,
  boolean,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const users = pgTable(
  'users',
  {
    id: serial().primaryKey().notNull(),
    login: varchar({ length: 30 }).notNull(),
    email: varchar({ length: 30 }).notNull(),
    passwordHash: varchar('password_hash', { length: 255 }).notNull(),
    createdAt: timestamp('created_at', { mode: 'string' }).notNull(),
  },
  (table) => [
    unique('users_login_key').on(table.login),
    unique('users_email_key').on(table.email),
  ],
);

export const scenarios = pgTable(
  'scenarios',
  {
    id: serial().primaryKey().notNull(),
    userId: integer('user_id').notNull(),
    title: varchar({ length: 100 }).notNull(),
    graphData: jsonb('graph_data').notNull(),
    updatedAt: timestamp('updated_at', { mode: 'string' }).notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.userId],
      foreignColumns: [users.id],
      name: 'scenarios_user_id_fkey',
    }).onDelete('cascade'),
    unique('scenarios_user_id_key').on(table.userId),
  ],
);

export const systemTemplates = pgTable('system_templates', {
  id: serial().primaryKey().notNull(),
  title: varchar({ length: 100 }).notNull(),
  description: text().notNull(),
  defaultGraphData: jsonb('default_graph_data').notNull(),
  isActive: boolean('is_active').notNull(),
});

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type CleanUser = Omit<User, 'passwordHash'>;

export type Scenario = typeof scenarios.$inferSelect;
export type NewScenario = typeof scenarios.$inferInsert;

export type SystemTemplate = typeof systemTemplates.$inferSelect;
export type NewSystemTemplate = typeof systemTemplates.$inferInsert;
