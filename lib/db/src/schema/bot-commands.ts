import { pgTable, text, serial, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const botCommandsTable = pgTable("bot_commands", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  description: text("description").notNull(),
  prerequisiteCommandName: text("prerequisite_command_name"),
  replyType: text("reply_type").notNull().default("text"),
  replyText: text("reply_text"),
  embedTitle: text("embed_title"),
  embedDescription: text("embed_description"),
  embedColor: text("embed_color"),
  embedImageUrl: text("embed_image_url"),
  embedThumbnailUrl: text("embed_thumbnail_url"),
  cooldownSeconds: integer("cooldown_seconds").notNull().default(0),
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
  // Alternative text (probability-based, sequence-only)
  altText: text("alt_text"),
  altReplyType: text("alt_reply_type").notNull().default("text"),
  altEmbedTitle: text("alt_embed_title"),
  altEmbedDescription: text("alt_embed_description"),
  altEmbedColor: text("alt_embed_color"),
  altEmbedImageUrl: text("alt_embed_image_url"),
  altEmbedThumbnailUrl: text("alt_embed_thumbnail_url"),
  altProbability: integer("alt_probability").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const insertBotCommandSchema = createInsertSchema(botCommandsTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertBotCommand = z.infer<typeof insertBotCommandSchema>;
export type BotCommand = typeof botCommandsTable.$inferSelect;
