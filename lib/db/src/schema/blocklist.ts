import { integer, pgTable, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { botCommandsTable } from "./bot-commands";

export const blocklist = pgTable(
  "blocklist",
  {
    id: serial("id").primaryKey(),
    commandId: integer("command_id").references(() => botCommandsTable.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull(),
    reason: text("reason").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("blocklist_command_user_unique").on(table.commandId, table.userId)],
);

export const insertBlocklistSchema = createInsertSchema(blocklist).omit({
  id: true,
  createdAt: true,
});

export type InsertBlocklist = z.infer<typeof insertBlocklistSchema>;
export type BlocklistEntry = typeof blocklist.$inferSelect;
