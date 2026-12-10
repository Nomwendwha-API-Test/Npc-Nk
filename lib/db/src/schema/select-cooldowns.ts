import { pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

export const selectCooldownsTable = pgTable("select_cooldowns", {
  id: serial("id").primaryKey(),
  optionValue: text("option_value").notNull(), // references CommandSelectOption.value
  userId: text("user_id").notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }).notNull().defaultNow(),
});

export type SelectCooldown = typeof selectCooldownsTable.$inferSelect;
export type InsertSelectCooldown = typeof selectCooldownsTable.$inferInsert;
