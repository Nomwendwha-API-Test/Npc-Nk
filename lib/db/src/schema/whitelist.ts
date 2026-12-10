import { pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

export const whitelist = pgTable("whitelist", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().unique(),
  note: text("note").notNull().default(""),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
