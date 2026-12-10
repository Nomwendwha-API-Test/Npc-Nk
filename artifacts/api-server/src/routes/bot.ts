import { Router } from "express";
import {
  getClient,
  isOnline,
  getStartedAt,
  startBot,
  stopBot,
  registerSlashCommands,
} from "../bot/client";
import { getLogs } from "../bot/logger";
import {
  listCommands,
  createCommand,
  updateCommand,
  deleteCommand,
  getCommandById,
  type CommandWithButtons,
} from "../bot/commandsRepo";
import { db } from "@workspace/db";
import { sql } from "drizzle-orm";
import {
  listWhitelist,
  addToWhitelist,
  removeFromWhitelist,
} from "../bot/whitelistRepo";
import {
  listCommandBlocklist,
  addCommandBlock,
  removeCommandBlock,
} from "../bot/blocklistRepo";
import {
  CreateCommandBody,
  UpdateCommandBody,
  UpdateCommandParams,
  DeleteCommandParams,
  GetCommandBlocklistParams,
  GetCommandBlocklistResponse,
  AddCommandBlockParams,
  AddCommandBlockBody,
  AddCommandBlockResponse,
  RemoveCommandBlockParams,
  RemoveCommandBlockResponse,
} from "@workspace/api-zod";

const router = Router();

router.get("/bot/status", async (_req, res) => {
  const online = isOnline();
  const client = getClient();
  const startedAt = getStartedAt();

  if (!online || !client) {
    res.json({
      online: false,
      username: null,
      discriminator: null,
      avatarUrl: null,
      guildCount: 0,
      userCount: 0,
      uptime: null,
      ping: null,
      startedAt: null,
    });
    return;
  }

  const guildCount = client.guilds.cache.size;
  const userCount = client.guilds.cache.reduce(
    (acc, g) => acc + (g.memberCount ?? 0),
    0
  );

  res.json({
    online: true,
    username: client.user?.username ?? null,
    discriminator: client.user?.discriminator ?? null,
    avatarUrl: client.user?.displayAvatarURL() ?? null,
    guildCount,
    userCount,
    uptime: startedAt ? Math.floor((Date.now() - startedAt.getTime()) / 1000) : null,
    ping: Math.round(client.ws.ping),
    startedAt: startedAt?.toISOString() ?? null,
  });
});

router.post("/bot/start", async (_req, res) => {
  const result = await startBot();
  res.json(result);
});

router.post("/bot/stop", async (_req, res) => {
  const result = await stopBot();
  res.json(result);
});

router.get("/bot/logs", (_req, res) => {
  res.json(getLogs());
});

function serializeCommand(cmd: CommandWithButtons) {
  return {
    id: cmd.id,
    name: cmd.name,
    description: cmd.description,
    prerequisiteCommandName: cmd.prerequisiteCommandName,
    replyType: cmd.replyType,
    replyText: cmd.replyText,
    embedTitle: cmd.embedTitle,
    embedDescription: cmd.embedDescription,
    embedColor: cmd.embedColor,
    embedImageUrl: cmd.embedImageUrl,
    embedThumbnailUrl: cmd.embedThumbnailUrl,
    cooldownSeconds: cmd.cooldownSeconds,
    msg2Text: cmd.msg2Text,
    msg2DelaySeconds: cmd.msg2DelaySeconds,
    msg2ReplyType: cmd.msg2ReplyType,
    msg2EmbedTitle: cmd.msg2EmbedTitle,
    msg2EmbedDescription: cmd.msg2EmbedDescription,
    msg2EmbedColor: cmd.msg2EmbedColor,
    msg2EmbedImageUrl: cmd.msg2EmbedImageUrl,
    msg2EmbedThumbnailUrl: cmd.msg2EmbedThumbnailUrl,
    msg3Text: cmd.msg3Text,
    msg3DelaySeconds: cmd.msg3DelaySeconds,
    msg3ReplyType: cmd.msg3ReplyType,
    msg3EmbedTitle: cmd.msg3EmbedTitle,
    msg3EmbedDescription: cmd.msg3EmbedDescription,
    msg3EmbedColor: cmd.msg3EmbedColor,
    msg3EmbedImageUrl: cmd.msg3EmbedImageUrl,
    msg3EmbedThumbnailUrl: cmd.msg3EmbedThumbnailUrl,
    buttons: cmd.buttons.map((btn) => ({
      id: btn.id,
      messageIndex: btn.messageIndex,
      sortOrder: btn.sortOrder,
      label: btn.label,
      style: btn.style,
      customId: btn.customId,
      replyType: btn.replyType,
      replyText: btn.replyText,
      embedTitle: btn.embedTitle,
      embedDescription: btn.embedDescription,
      embedColor: btn.embedColor,
      embedImageUrl: btn.embedImageUrl,
      embedThumbnailUrl: btn.embedThumbnailUrl,
      ephemeral: btn.ephemeral,
      cooldownSeconds: btn.cooldownSeconds,
    })),
    selectMenus: cmd.selectMenus.map((menu) => ({
      id: menu.id,
      messageIndex: menu.messageIndex,
      placeholder: menu.placeholder,
      customId: menu.customId,
      options: menu.options.map((option) => ({
        id: option.id,
        sortOrder: option.sortOrder,
        label: option.label,
        description: option.description,
        emoji: option.emoji,
        value: option.value,
        replyType: option.replyType,
        replyText: option.replyText,
        embedTitle: option.embedTitle,
        embedDescription: option.embedDescription,
        embedColor: option.embedColor,
        embedImageUrl: option.embedImageUrl,
        embedThumbnailUrl: option.embedThumbnailUrl,
        ephemeral: option.ephemeral,
        cooldownSeconds: option.cooldownSeconds,
      })),
    })),
    options: cmd.options.map((option) => ({
      id: option.id,
      sortOrder: option.sortOrder,
      name: option.name,
      description: option.description,
      type: option.type,
      required: option.required,
      replyType: option.replyType,
      replyText: option.replyText,
      embedTitle: option.embedTitle,
      embedDescription: option.embedDescription,
      embedColor: option.embedColor,
      embedImageUrl: option.embedImageUrl,
      embedThumbnailUrl: option.embedThumbnailUrl,
      ephemeral: option.ephemeral,
      cooldownSeconds: option.cooldownSeconds,
       allowSequence: option.allowSequence,
       msg2Text: option.msg2Text,
       msg2DelaySeconds: option.msg2DelaySeconds,
       msg2ReplyType: option.msg2ReplyType,
       msg2EmbedTitle: option.msg2EmbedTitle,
       msg2EmbedDescription: option.msg2EmbedDescription,
       msg2EmbedColor: option.msg2EmbedColor,
       msg2EmbedImageUrl: option.msg2EmbedImageUrl,
       msg2EmbedThumbnailUrl: option.msg2EmbedThumbnailUrl,
       msg3Text: option.msg3Text,
       msg3DelaySeconds: option.msg3DelaySeconds,
       msg3ReplyType: option.msg3ReplyType,
       msg3EmbedTitle: option.msg3EmbedTitle,
       msg3EmbedDescription: option.msg3EmbedDescription,
       msg3EmbedColor: option.msg3EmbedColor,
       msg3EmbedImageUrl: option.msg3EmbedImageUrl,
       msg3EmbedThumbnailUrl: option.msg3EmbedThumbnailUrl,
      choices: option.choices.map((choice) => ({
        id: choice.id,
        sortOrder: choice.sortOrder,
        name: choice.name,
        value: choice.value,
        replyType: choice.replyType,
        replyText: choice.replyText,
        embedTitle: choice.embedTitle,
        embedDescription: choice.embedDescription,
        embedColor: choice.embedColor,
        embedImageUrl: choice.embedImageUrl,
        embedThumbnailUrl: choice.embedThumbnailUrl,
        ephemeral: choice.ephemeral,
        cooldownSeconds: choice.cooldownSeconds,
         allowSequence: choice.allowSequence,
         msg2Text: choice.msg2Text,
         msg2DelaySeconds: choice.msg2DelaySeconds,
         msg2ReplyType: choice.msg2ReplyType,
         msg2EmbedTitle: choice.msg2EmbedTitle,
         msg2EmbedDescription: choice.msg2EmbedDescription,
         msg2EmbedColor: choice.msg2EmbedColor,
         msg2EmbedImageUrl: choice.msg2EmbedImageUrl,
         msg2EmbedThumbnailUrl: choice.msg2EmbedThumbnailUrl,
         msg3Text: choice.msg3Text,
         msg3DelaySeconds: choice.msg3DelaySeconds,
         msg3ReplyType: choice.msg3ReplyType,
         msg3EmbedTitle: choice.msg3EmbedTitle,
         msg3EmbedDescription: choice.msg3EmbedDescription,
         msg3EmbedColor: choice.msg3EmbedColor,
         msg3EmbedImageUrl: choice.msg3EmbedImageUrl,
         msg3EmbedThumbnailUrl: choice.msg3EmbedThumbnailUrl,
        buttons: choice.buttons.map((button) => ({
          id: button.id,
          messageIndex: 0,
          sortOrder: button.sortOrder,
          label: button.label,
          style: button.style,
          customId: button.customId,
          replyType: button.replyType,
          replyText: button.replyText,
          embedTitle: button.embedTitle,
          embedDescription: button.embedDescription,
          embedColor: button.embedColor,
          embedImageUrl: button.embedImageUrl,
          embedThumbnailUrl: button.embedThumbnailUrl,
          ephemeral: button.ephemeral,
          cooldownSeconds: button.cooldownSeconds,
        })),
      })),
    })),
  };
}

router.get("/bot/commands", async (_req, res) => {
  const rows = await listCommands();
  res.json(rows.map(serializeCommand));
});

router.post("/bot/commands", async (req, res) => {
  const parsed = CreateCommandBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  try {
    const cmd = await createCommand(parsed.data as Parameters<typeof createCommand>[0]);
    res.status(201).json(serializeCommand(cmd));
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    res.status(400).json({ error: msg });
  }
});

router.patch("/bot/commands/:id", async (req, res) => {
  const params = UpdateCommandParams.safeParse(req.params);
  const body = UpdateCommandBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: "Dados inválidos" });
    return;
  }
  try {
    const cmd = await updateCommand(params.data.id, body.data as Parameters<typeof updateCommand>[1]);
    if (!cmd) {
      res.status(404).json({ error: "Comando não encontrado" });
      return;
    }
    res.json(serializeCommand(cmd));
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    res.status(400).json({ error: msg });
  }
});

router.delete("/bot/commands/:id", async (req, res) => {
  const params = DeleteCommandParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "ID inválido" });
    return;
  }

  // Save full command data to trash before deleting
  const cmd = await getCommandById(params.data.id);
  if (cmd) {
    await db.execute(
      sql`INSERT INTO deleted_commands_log (command_data) VALUES (${JSON.stringify(serializeCommand(cmd))}::jsonb)`
    );
  }

  const ok = await deleteCommand(params.data.id);
  res.json({
    success: ok,
    message: ok ? "Comando removido com sucesso." : "Comando não encontrado.",
  });
});

router.get("/bot/commands/trash", async (_req, res) => {
  const rows = await db.execute(
    sql`SELECT id, deleted_at, command_data FROM deleted_commands_log ORDER BY deleted_at DESC LIMIT 50`
  );
  res.json(rows.rows);
});

router.delete("/bot/commands/trash/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "ID inválido" }); return; }
  await db.execute(sql`DELETE FROM deleted_commands_log WHERE id = ${id}`);
  res.json({ success: true });
});

router.post("/bot/commands/restore", async (req, res) => {
  const { logId, commandData } = req.body ?? {};
  if (!commandData?.name) { res.status(400).json({ error: "Dados inválidos" }); return; }
  try {
    const cmd = await createCommand({
      name: commandData.name,
      description: commandData.description ?? "",
      prerequisiteCommandName: commandData.prerequisiteCommandName ?? "",
      replyType: commandData.replyType ?? "text",
      replyText: commandData.replyText ?? "",
      embedTitle: commandData.embedTitle ?? "",
      embedDescription: commandData.embedDescription ?? "",
      embedColor: commandData.embedColor ?? "#5865F2",
      embedImageUrl: commandData.embedImageUrl ?? "",
      embedThumbnailUrl: commandData.embedThumbnailUrl ?? "",
      cooldownSeconds: commandData.cooldownSeconds ?? 0,
      msg2Text: commandData.msg2Text ?? "",
      msg2DelaySeconds: commandData.msg2DelaySeconds ?? 0,
      msg2ReplyType: commandData.msg2ReplyType ?? "text",
      msg2EmbedTitle: commandData.msg2EmbedTitle ?? "",
      msg2EmbedDescription: commandData.msg2EmbedDescription ?? "",
      msg2EmbedColor: commandData.msg2EmbedColor ?? "#5865F2",
      msg2EmbedImageUrl: commandData.msg2EmbedImageUrl ?? "",
      msg2EmbedThumbnailUrl: commandData.msg2EmbedThumbnailUrl ?? "",
      msg3Text: commandData.msg3Text ?? "",
      msg3DelaySeconds: commandData.msg3DelaySeconds ?? 0,
      msg3ReplyType: commandData.msg3ReplyType ?? "text",
      msg3EmbedTitle: commandData.msg3EmbedTitle ?? "",
      msg3EmbedDescription: commandData.msg3EmbedDescription ?? "",
      msg3EmbedColor: commandData.msg3EmbedColor ?? "#5865F2",
      msg3EmbedImageUrl: commandData.msg3EmbedImageUrl ?? "",
      msg3EmbedThumbnailUrl: commandData.msg3EmbedThumbnailUrl ?? "",
      altText: commandData.altText ?? "",
      altReplyType: commandData.altReplyType ?? "text",
      altEmbedTitle: commandData.altEmbedTitle ?? "",
      altEmbedDescription: commandData.altEmbedDescription ?? "",
      altEmbedColor: commandData.altEmbedColor ?? "#5865F2",
      altEmbedImageUrl: commandData.altEmbedImageUrl ?? "",
      altEmbedThumbnailUrl: commandData.altEmbedThumbnailUrl ?? "",
      altProbability: commandData.altProbability ?? 0,
      buttons: (commandData.buttons ?? []).map((b: Record<string, unknown>) => ({
        messageIndex: Number(b.messageIndex ?? 0),
        sortOrder: Number(b.sortOrder ?? 0),
        label: String(b.label ?? ""),
        style: String(b.style ?? "primary"),
        replyType: String(b.replyType ?? "text"),
        replyText: String(b.replyText ?? ""),
        embedTitle: String(b.embedTitle ?? ""),
        embedDescription: String(b.embedDescription ?? ""),
        embedColor: String(b.embedColor ?? "#5865F2"),
        embedImageUrl: String(b.embedImageUrl ?? ""),
        embedThumbnailUrl: String(b.embedThumbnailUrl ?? ""),
        ephemeral: Boolean(b.ephemeral ?? true),
        cooldownSeconds: Number(b.cooldownSeconds ?? 0),
      })),
      selectMenus: (commandData.selectMenus ?? []).map((m: Record<string, unknown>) => ({
        messageIndex: Number(m.messageIndex ?? 0),
        placeholder: String(m.placeholder ?? ""),
        options: ((m.options as Record<string, unknown>[]) ?? []).map((o) => ({
          sortOrder: Number(o.sortOrder ?? 0),
          label: String(o.label ?? ""),
          description: String(o.description ?? ""),
          emoji: String(o.emoji ?? ""),
          replyType: String(o.replyType ?? "text"),
          replyText: String(o.replyText ?? ""),
          embedTitle: String(o.embedTitle ?? ""),
          embedDescription: String(o.embedDescription ?? ""),
          embedColor: String(o.embedColor ?? "#5865F2"),
          embedImageUrl: String(o.embedImageUrl ?? ""),
          embedThumbnailUrl: String(o.embedThumbnailUrl ?? ""),
          ephemeral: Boolean(o.ephemeral ?? true),
          cooldownSeconds: Number(o.cooldownSeconds ?? 0),
        })),
      })),
      options: (commandData.options ?? []).map((o: Record<string, unknown>) => ({
        sortOrder: Number(o.sortOrder ?? 0),
        name: String(o.name ?? ""),
        description: String(o.description ?? ""),
        type: String(o.type ?? "string"),
        required: Boolean(o.required ?? false),
         replyType: String(o.replyType ?? "text"),
         replyText: String(o.replyText ?? ""),
         embedTitle: String(o.embedTitle ?? ""),
         embedDescription: String(o.embedDescription ?? ""),
         embedColor: String(o.embedColor ?? "#5865F2"),
         embedImageUrl: String(o.embedImageUrl ?? ""),
         embedThumbnailUrl: String(o.embedThumbnailUrl ?? ""),
         ephemeral: Boolean(o.ephemeral ?? true),
         cooldownSeconds: Number(o.cooldownSeconds ?? 0),
          allowSequence: Boolean(o.allowSequence ?? true),
          msg2Text: String(o.msg2Text ?? ""),
          msg2DelaySeconds: Number(o.msg2DelaySeconds ?? 0),
          msg2ReplyType: String(o.msg2ReplyType ?? "text"),
          msg2EmbedTitle: String(o.msg2EmbedTitle ?? ""),
          msg2EmbedDescription: String(o.msg2EmbedDescription ?? ""),
          msg2EmbedColor: String(o.msg2EmbedColor ?? "#5865F2"),
          msg2EmbedImageUrl: String(o.msg2EmbedImageUrl ?? ""),
          msg2EmbedThumbnailUrl: String(o.msg2EmbedThumbnailUrl ?? ""),
          msg3Text: String(o.msg3Text ?? ""),
          msg3DelaySeconds: Number(o.msg3DelaySeconds ?? 0),
          msg3ReplyType: String(o.msg3ReplyType ?? "text"),
          msg3EmbedTitle: String(o.msg3EmbedTitle ?? ""),
          msg3EmbedDescription: String(o.msg3EmbedDescription ?? ""),
          msg3EmbedColor: String(o.msg3EmbedColor ?? "#5865F2"),
          msg3EmbedImageUrl: String(o.msg3EmbedImageUrl ?? ""),
          msg3EmbedThumbnailUrl: String(o.msg3EmbedThumbnailUrl ?? ""),
        choices: ((o.choices as Record<string, unknown>[]) ?? []).map((choice) => ({
          sortOrder: Number(choice.sortOrder ?? 0),
          name: String(choice.name ?? ""),
          value: String(choice.value ?? ""),
          replyType: String(choice.replyType ?? "text"),
          replyText: String(choice.replyText ?? ""),
          embedTitle: String(choice.embedTitle ?? ""),
          embedDescription: String(choice.embedDescription ?? ""),
          embedColor: String(choice.embedColor ?? "#5865F2"),
          embedImageUrl: String(choice.embedImageUrl ?? ""),
          embedThumbnailUrl: String(choice.embedThumbnailUrl ?? ""),
          ephemeral: Boolean(choice.ephemeral ?? true),
          cooldownSeconds: Number(choice.cooldownSeconds ?? 0),
           allowSequence: Boolean(choice.allowSequence ?? true),
           msg2Text: String(choice.msg2Text ?? ""),
           msg2DelaySeconds: Number(choice.msg2DelaySeconds ?? 0),
           msg2ReplyType: String(choice.msg2ReplyType ?? "text"),
           msg2EmbedTitle: String(choice.msg2EmbedTitle ?? ""),
           msg2EmbedDescription: String(choice.msg2EmbedDescription ?? ""),
           msg2EmbedColor: String(choice.msg2EmbedColor ?? "#5865F2"),
           msg2EmbedImageUrl: String(choice.msg2EmbedImageUrl ?? ""),
           msg2EmbedThumbnailUrl: String(choice.msg2EmbedThumbnailUrl ?? ""),
           msg3Text: String(choice.msg3Text ?? ""),
           msg3DelaySeconds: Number(choice.msg3DelaySeconds ?? 0),
           msg3ReplyType: String(choice.msg3ReplyType ?? "text"),
           msg3EmbedTitle: String(choice.msg3EmbedTitle ?? ""),
           msg3EmbedDescription: String(choice.msg3EmbedDescription ?? ""),
           msg3EmbedColor: String(choice.msg3EmbedColor ?? "#5865F2"),
           msg3EmbedImageUrl: String(choice.msg3EmbedImageUrl ?? ""),
           msg3EmbedThumbnailUrl: String(choice.msg3EmbedThumbnailUrl ?? ""),
          buttons: ((choice.buttons as Record<string, unknown>[]) ?? []).map((b) => ({
            sortOrder: Number(b.sortOrder ?? 0),
            label: String(b.label ?? ""),
            style: String(b.style ?? "primary"),
            replyType: String(b.replyType ?? "text"),
            replyText: String(b.replyText ?? ""),
            embedTitle: String(b.embedTitle ?? ""),
            embedDescription: String(b.embedDescription ?? ""),
            embedColor: String(b.embedColor ?? "#5865F2"),
            embedImageUrl: String(b.embedImageUrl ?? ""),
            embedThumbnailUrl: String(b.embedThumbnailUrl ?? ""),
            ephemeral: Boolean(b.ephemeral ?? true),
            cooldownSeconds: Number(b.cooldownSeconds ?? 0),
          })),
        })),
      })),
    });
    // Remove from trash after successful restore
    if (logId) await db.execute(sql`DELETE FROM deleted_commands_log WHERE id = ${logId}`);
    res.status(201).json(serializeCommand(cmd));
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    res.status(400).json({ error: msg });
  }
});

router.post("/bot/commands/register", async (_req, res) => {
  const result = await registerSlashCommands();
  res.json(result);
});

// ── Whitelist routes ──────────────────────────────────────────────────────────

router.get("/bot/whitelist", async (_req, res) => {
  const rows = await listWhitelist();
  res.json(rows);
});

router.post("/bot/whitelist", async (req, res) => {
  const { userId, note } = req.body ?? {};
  if (!userId || typeof userId !== "string" || !/^\d{17,20}$/.test(userId.trim())) {
    res.status(400).json({ error: "ID do Discord inválido." });
    return;
  }
  try {
    const row = await addToWhitelist(userId.trim(), (note ?? "").trim());
    res.status(201).json(row);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    res.status(400).json({ error: msg });
  }
});

router.delete("/bot/whitelist/:userId", async (req, res) => {
  const { userId } = req.params;
  const ok = await removeFromWhitelist(userId);
  res.json({ success: ok, message: ok ? "Removido da whitelist." : "Usuário não encontrado na whitelist." });
});

// ── Command-specific blocklist routes ─────────────────────────────────────────

router.get("/bot/commands/:commandId/blocklist", async (req, res): Promise<void> => {
  const parsed = GetCommandBlocklistParams.safeParse(req.params);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { commandId } = parsed.data;
  const rows = await listCommandBlocklist(commandId);
  res.json(GetCommandBlocklistResponse.parse(rows.map((row) => ({
    ...row,
    commandId,
    createdAt: row.createdAt.toISOString(),
  }))));
});

router.post("/bot/commands/:commandId/blocklist", async (req, res): Promise<void> => {
  const params = AddCommandBlockParams.safeParse(req.params);
  const body = AddCommandBlockBody.safeParse(req.body);
  if (!params.success || !body.success) {
    const error = !params.success ? params.error.message : !body.success ? body.error.message : "Dados inválidos.";
    res.status(400).json({ error });
    return;
  }
  const userId = body.data.userId.trim();
  const reason = body.data.reason.trim();
  if (!reason) {
    res.status(400).json({ error: "Informe o motivo do bloqueio." });
    return;
  }
  try {
    const row = await addCommandBlock(params.data.commandId, userId, reason);
    res.status(201).json(AddCommandBlockResponse.parse({
      ...row,
      commandId: params.data.commandId,
      createdAt: row.createdAt.toISOString(),
    }));
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    res.status(400).json({ error: msg });
  }
});

router.delete("/bot/commands/:commandId/blocklist/:userId", async (req, res): Promise<void> => {
  const parsed = RemoveCommandBlockParams.safeParse(req.params);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { commandId, userId } = parsed.data;
  const ok = await removeCommandBlock(commandId, userId);
  res.json(RemoveCommandBlockResponse.parse({
    success: ok,
    message: ok ? "Bloqueio removido deste comando." : "Bloqueio não encontrado neste comando.",
  }));
});

router.get("/bot/guilds", (_req, res) => {
  const client = getClient();
  if (!client || !isOnline()) {
    res.json([]);
    return;
  }

  const guilds = client.guilds.cache.map((guild) => ({
    id: guild.id,
    name: guild.name,
    memberCount: guild.memberCount,
    iconUrl: guild.iconURL() ?? null,
  }));

  res.json(guilds);
});

export default router;
