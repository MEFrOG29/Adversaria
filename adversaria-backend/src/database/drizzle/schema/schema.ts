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
  date,
  numeric,
} from 'drizzle-orm/pg-core';

export const zcycCurves = pgTable(
  'zcyc_curves',
  {
    id: serial().primaryKey().notNull(),
    curveDate: date('curve_date').notNull(),
    points: jsonb().notNull(),
  },
  (table) => [unique('zcyc_curves_curve_date_key').on(table.curveDate)],
);

export const assetQuotes = pgTable(
  'asset_quotes',
  {
    id: serial().primaryKey().notNull(),
    assetType: varchar('asset_type', { length: 20 }).notNull(),
    code: varchar({ length: 10 }).notNull(),
    quoteDate: date('quote_date').notNull(),
    value: numeric({ precision: 12, scale: 4 }).notNull(),
  },
  (table) => [
    unique('uq_asset_quotes_type_code_date').on(
      table.assetType,
      table.code,
      table.quoteDate,
    ),
  ],
);

export const marketRates = pgTable(
  'market_rates',
  {
    id: serial().primaryKey().notNull(),
    rateType: varchar('rate_type', { length: 30 }).notNull(),
    termCategory: varchar('term_category', { length: 30 }).notNull(),
    currency: varchar({ length: 10 }).notNull(),
    periodDate: date('period_date').notNull(),
    value: numeric({ precision: 8, scale: 4 }).notNull(),
  },
  (table) => [
    unique('uq_market_rates_type_category_currency_date').on(
      table.rateType,
      table.termCategory,
      table.currency,
      table.periodDate,
    ),
  ],
);

export const macroIndicators = pgTable(
  'macro_indicators',
  {
    id: serial().primaryKey().notNull(),
    indicatorType: varchar('indicator_type', { length: 50 }).notNull(),
    effectiveDate: date('effective_date').notNull(),
    value: numeric({ precision: 8, scale: 4 }).notNull(),
  },
  (table) => [
    unique('uq_macro_indicators_type_date').on(
      table.indicatorType,
      table.effectiveDate,
    ),
  ],
);

export const roles = pgTable(
  'roles',
  {
    id: serial().primaryKey().notNull(),
    name: varchar({ length: 30 }).notNull(),
  },
  (table) => [unique('roles_name_key').on(table.name)],
);

export const users = pgTable(
  'users',
  {
    id: serial().primaryKey().notNull(),
    login: varchar({ length: 30 }).notNull(),
    email: varchar({ length: 30 }).notNull(),
    passwordHash: varchar('password_hash', { length: 255 }).notNull(),
    createdAt: timestamp('created_at', { mode: 'string' }).notNull(),
    roleId: integer('role_id').notNull().default(1),
  },
  (table) => [
    unique('users_login_key').on(table.login),
    unique('users_email_key').on(table.email),
    foreignKey({
      columns: [table.roleId],
      foreignColumns: [roles.id],
      name: 'users_role_id_fkey',
    }),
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

export type Role = typeof roles.$inferSelect;
export type NewRole = typeof roles.$inferInsert;

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type CleanUser = Omit<User, 'passwordHash'>;

export type Scenario = typeof scenarios.$inferSelect;
export type NewScenario = typeof scenarios.$inferInsert;

export type SystemTemplate = typeof systemTemplates.$inferSelect;
export type NewSystemTemplate = typeof systemTemplates.$inferInsert;
