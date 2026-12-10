import { db } from "@workspace/db";
import { blocklist } from "@workspace/db/schema";
import { and, eq } from "drizzle-orm";

export async function listCommandBlocklist(commandId: number) {
  return db
    .select()
    .from(blocklist)
    .where(eq(blocklist.commandId, commandId))
    .orderBy(blocklist.createdAt);
}

export async function getCommandBlock(commandId: number, userId: string) {
  const [entry] = await db
    .select()
    .from(blocklist)
    .where(and(eq(blocklist.commandId, commandId), eq(blocklist.userId, userId)))
    .limit(1);

  return entry;
}

export async function addCommandBlock(commandId: number, userId: string, reason: string) {
  const [entry] = await db
    .insert(blocklist)
    .values({ commandId, userId, reason })
    .onConflictDoUpdate({
      target: [blocklist.commandId, blocklist.userId],
      set: { reason },
    })
    .returning();

  return entry;
}

export async function removeCommandBlock(commandId: number, userId: string) {
  const result = await db
    .delete(blocklist)
    .where(and(eq(blocklist.commandId, commandId), eq(blocklist.userId, userId)));
  return (result.rowCount ?? 0) > 0;
}
