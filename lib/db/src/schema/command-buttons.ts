import { pgTable, text, serial, integer, boolean } from "drizzle-orm/pg-core";
import { botCommandsTable } from "./bot-commands";

export const commandButtonsTable = pgTable("command_buttons", {
  id: serial("id").primaryKey(),
  commandId: integer("command_id")
    .notNull()
    .references(() => botCommandsTable.id, { onDelete: "cascade" }),
  messageIndex: integer("message_index").notNull().default(0), // 0=main 1=msg2 2=msg3
  sortOrder: integer("sort_order").notNull().default(0),
  label: text("label").notNull(),
  style: text("style").notNull().default("primary"), // primary|secondary|success|danger
  customId: text("custom_id").notNull().unique(),
  replyType: text("reply_type").notNull().default("text"),
  replyText: text("reply_text"),
  embedTitle: text("embed_title"),
  embedDescription: text("embed_description"),
  embedColor: text("embed_color"),
  embedImageUrl: text("embed_image_url"),
  embedThumbnailUrl: text("embed_thumbnail_url"),
  ephemeral: boolean("ephemeral").notNull().default(true),
  cooldownSeconds: integer("cooldown_seconds").notNull().default(0),
});

export type CommandButton = typeof commandButtonsTable.$inferSelect;
export type InsertCommandButton = typeof commandButtonsTable.$inferInsert;
