import { pgTable, text, serial, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const commandCooldownsTable = pgTable("command_cooldowns", {
  id: serial("id").primaryKey(),
  commandName: text("command_name").notNull(),
  userId: text("user_id").notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertCommandCooldownSchema = createInsertSchema(commandCooldownsTable).omit({
  id: true,
});
export type InsertCommandCooldown = z.infer<typeof insertCommandCooldownSchema>;
export type CommandCooldown = typeof commandCooldownsTable.$inferSelect;
