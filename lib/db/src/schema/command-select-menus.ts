import { pgTable, text, serial, integer, boolean } from "drizzle-orm/pg-core";
import { botCommandsTable } from "./bot-commands";

export const commandSelectMenusTable = pgTable("command_select_menus", {
  id: serial("id").primaryKey(),
  commandId: integer("command_id")
    .notNull()
    .references(() => botCommandsTable.id, { onDelete: "cascade" }),
  messageIndex: integer("message_index").notNull().default(0), // 0=main 1=msg2 2=msg3
  placeholder: text("placeholder"),
  customId: text("custom_id").notNull().unique(),
});

export const commandSelectOptionsTable = pgTable("command_select_options", {
  id: serial("id").primaryKey(),
  menuId: integer("menu_id")
    .notNull()
    .references(() => commandSelectMenusTable.id, { onDelete: "cascade" }),
  sortOrder: integer("sort_order").notNull().default(0),
  label: text("label").notNull(),
  description: text("description"),
  emoji: text("emoji"),
  value: text("value").notNull().unique(), // unique option identifier for routing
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

export type CommandSelectMenu = typeof commandSelectMenusTable.$inferSelect;
export type InsertCommandSelectMenu = typeof commandSelectMenusTable.$inferInsert;
export type CommandSelectOption = typeof commandSelectOptionsTable.$inferSelect;
export type InsertCommandSelectOption = typeof commandSelectOptionsTable.$inferInsert;
