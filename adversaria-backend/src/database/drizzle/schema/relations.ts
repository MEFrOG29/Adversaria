import { relations } from 'drizzle-orm/relations';
import { users, scenarios } from './schema.js';

export const scenariosRelations = relations(scenarios, ({ one }) => ({
  user: one(users, {
    fields: [scenarios.userId],
    references: [users.id],
  }),
}));

export const usersRelations = relations(users, ({ many }) => ({
  scenarios: many(scenarios),
}));
