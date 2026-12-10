import { boolean, integer, pgTable, serial, text } from "drizzle-orm/pg-core";
import { botCommandsTable } from "./bot-commands";

export const commandOptionsTable = pgTable("command_options", {
  id: serial("id").primaryKey(),
  commandId: integer("command_id")
    .notNull()
    .references(() => botCommandsTable.id, { onDelete: "cascade" }),
  sortOrder: integer("sort_order").notNull().default(0),
  name: text("name").notNull(),
  description: text("description").notNull(),
  type: text("type").notNull().default("string"),
  required: boolean("required").notNull().default(false),
  replyType: text("reply_type").notNull().default("text"),
  replyText: text("reply_text"),
  embedTitle: text("embed_title"),
  embedDescription: text("embed_description"),
  embedColor: text("embed_color"),
  embedImageUrl: text("embed_image_url"),
  embedThumbnailUrl: text("embed_thumbnail_url"),
  ephemeral: boolean("ephemeral").notNull().default(true),
  cooldownSeconds: integer("cooldown_seconds").notNull().default(0),
  allowSequence: boolean("allow_sequence").notNull().default(true),
  msg2Text: text("msg2_text"),
  msg2DelaySeconds: integer("msg2_delay_seconds").notNull().default(0),
  msg2ReplyType: text("msg2_reply_type").notNull().default("text"),
  msg2EmbedTitle: text("msg2_embed_title"),
  msg2EmbedDescription: text("msg2_embed_description"),
  msg2EmbedColor: text("msg2_embed_color"),
  msg2EmbedImageUrl: text("msg2_embed_image_url"),
  msg2EmbedThumbnailUrl: text("msg2_embed_thumbnail_url"),
  msg3Text: text("msg3_text"),
  msg3DelaySeconds: integer("msg3_delay_seconds").notNull().default(0),
  msg3ReplyType: text("msg3_reply_type").notNull().default("text"),
  msg3EmbedTitle: text("msg3_embed_title"),
  msg3EmbedDescription: text("msg3_embed_description"),
  msg3EmbedColor: text("msg3_embed_color"),
  msg3EmbedImageUrl: text("msg3_embed_image_url"),
  msg3EmbedThumbnailUrl: text("msg3_embed_thumbnail_url"),
});

export const commandOptionChoicesTable = pgTable("command_option_choices", {
  id: serial("id").primaryKey(),
  optionId: integer("option_id")
    .notNull()
    .references(() => commandOptionsTable.id, { onDelete: "cascade" }),
  sortOrder: integer("sort_order").notNull().default(0),
  name: text("name").notNull(),
  value: text("value").notNull(),
  replyType: text("reply_type").notNull().default("text"),
  replyText: text("reply_text"),
  embedTitle: text("embed_title"),
  embedDescription: text("embed_description"),
  embedColor: text("embed_color"),
  embedImageUrl: text("embed_image_url"),
  embedThumbnailUrl: text("embed_thumbnail_url"),
  ephemeral: boolean("ephemeral").notNull().default(true),
  cooldownSeconds: integer("cooldown_seconds").notNull().default(0),
  allowSequence: boolean("allow_sequence").notNull().default(true),
  msg2Text: text("msg2_text"),
  msg2DelaySeconds: integer("msg2_delay_seconds").notNull().default(0),
  msg2ReplyType: text("msg2_reply_type").notNull().default("text"),
  msg2EmbedTitle: text("msg2_embed_title"),
  msg2EmbedDescription: text("msg2_embed_description"),
  msg2EmbedColor: text("msg2_embed_color"),
  msg2EmbedImageUrl: text("msg2_embed_image_url"),
  msg2EmbedThumbnailUrl: text("msg2_embed_thumbnail_url"),
  msg3Text: text("msg3_text"),
  msg3DelaySeconds: integer("msg3_delay_seconds").notNull().default(0),
  msg3ReplyType: text("msg3_reply_type").notNull().default("text"),
  msg3EmbedTitle: text("msg3_embed_title"),
  msg3EmbedDescription: text("msg3_embed_description"),
  msg3EmbedColor: text("msg3_embed_color"),
  msg3EmbedImageUrl: text("msg3_embed_image_url"),
  msg3EmbedThumbnailUrl: text("msg3_embed_thumbnail_url"),
});

export const commandOptionButtonsTable = pgTable("command_option_buttons", {
  id: serial("id").primaryKey(),
  choiceId: integer("choice_id")
    .notNull()
    .references(() => commandOptionChoicesTable.id, { onDelete: "cascade" }),
  sortOrder: integer("sort_order").notNull().default(0),
  label: text("label").notNull(),
  style: text("style").notNull().default("primary"),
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

export type CommandOption = typeof commandOptionsTable.$inferSelect;
export type InsertCommandOption = typeof commandOptionsTable.$inferInsert;
export type CommandOptionChoice = typeof commandOptionChoicesTable.$inferSelect;
export type InsertCommandOptionChoice = typeof commandOptionChoicesTable.$inferInsert;
export type CommandOptionButton = typeof commandOptionButtonsTable.$inferSelect;
export type InsertCommandOptionButton = typeof commandOptionButtonsTable.$inferInsert;