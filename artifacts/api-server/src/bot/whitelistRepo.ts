import { db } from "@workspace/db";
import { whitelist } from "@workspace/db/schema";
import { eq, sql } from "drizzle-orm";

export async function listWhitelist() {
  return db.select().from(whitelist).orderBy(whitelist.createdAt);
}

export async function addToWhitelist(userId: string, note: string) {
  const [row] = await db
    .insert(whitelist)
    .values({ userId, note })
    .onConflictDoUpdate({ target: whitelist.userId, set: { note } })
    .returning();
  return row;
}

export async function removeFromWhitelist(userId: string) {
  const result = await db.delete(whitelist).where(eq(whitelist.userId, userId));
  return (result.rowCount ?? 0) > 0;
}

/**
 * Returns true when the whitelist is empty (open to all)
 * OR the user is listed.
 */
export async function isAllowed(userId: string): Promise<boolean> {
  const [{ total }] = await db
    .select({ total: sql<number>`cast(count(*) as int)` })
    .from(whitelist);

  if (total === 0) return true; // whitelist vazia = todos podem usar

  const rows = await db
    .select()
    .from(whitelist)
    .where(eq(whitelist.userId, userId))
    .limit(1);

  return rows.length > 0;
}
