import { relations } from 'drizzle-orm/relations';
import { users, scenarios, roles } from './schema.js';

export const rolesRelations = relations(roles, ({ many }) => ({
  users: many(users),
}));

export const scenariosRelations = relations(scenarios, ({ one }) => ({
  user: one(users, {
    fields: [scenarios.userId],
    references: [users.id],
  }),
}));

export const usersRelations = relations(users, ({ one, many }) => ({
  role: one(roles, {
    fields: [users.roleId],
    references: [roles.id],
  }),
  scenarios: many(scenarios),
}));
