import { pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

export const buttonCooldownsTable = pgTable("button_cooldowns", {
  id: serial("id").primaryKey(),
  customId: text("custom_id").notNull(),
  userId: text("user_id").notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }).notNull().defaultNow(),
});

export type ButtonCooldown = typeof buttonCooldownsTable.$inferSelect;
export type InsertButtonCooldown = typeof buttonCooldownsTable.$inferInsert;
