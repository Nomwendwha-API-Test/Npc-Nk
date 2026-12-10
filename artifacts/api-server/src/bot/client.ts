import {
  Client,
  GatewayIntentBits,
  Partials,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  MessageFlags,
  type Interaction,
  type InteractionReplyOptions,
  type MessageCreateOptions,
  type StringSelectMenuInteraction,
} from "discord.js";
import { REST } from "@discordjs/rest";
import { Routes } from "discord-api-types/v10";
import { addLog } from "./logger";
import { getCommandsJson } from "./commands";
import { isAllowed } from "./whitelistRepo";
import { getCommandBlock } from "./blocklistRepo";
import {
  getCommandByName,
  getPrerequisiteRemainingSeconds,
  getCommandComponentCooldownRemaining,
  getButtonByCustomId,
  getOptionButtonByCustomId,
  getSelectMenuByCustomId,
  getSelectOptionByValue,
  getRemainingCooldownSeconds,
  recordCommandUsage,
  getButtonRemainingCooldown,
  recordButtonUsage,
  getSelectOptionRemainingCooldown,
  recordSelectOptionUsage,
  type CommandWithButtons,
  type CommandButton,
  type CommandOptionButton,
  type CommandSelectOption,
  type SelectMenuWithOptions,
} from "./commandsRepo";

let client: Client | null = null;
let startedAt: Date | null = null;

export function getClient(): Client | null {
  return client;
}

export function isOnline(): boolean {
  return client !== null && client.isReady();
}

export function getStartedAt(): Date | null {
  return startedAt;
}

export async function startBot(): Promise<{ success: boolean; message: string }> {
  if (client && client.isReady()) {
    return { success: false, message: "Bot já está online." };
  }

  const token = process.env.DISCORD_BOT_TOKEN;
  if (!token) {
    addLog("error", "DISCORD_BOT_TOKEN não configurado");
    return { success: false, message: "Token do bot não configurado." };
  }

  try {
    if (client) {
      client.destroy();
      client = null;
    }

    client = new Client({
      intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers,
      ],
      partials: [Partials.Channel],
    });

    client.on("ready", () => {
      startedAt = new Date();
      addLog("info", `Bot conectado como ${client?.user?.tag}`);
    });

    client.on("interactionCreate", handleInteraction);

    client.on("guildCreate", (guild) => {
      addLog("info", `Entrou no servidor: ${guild.name} (${guild.memberCount} membros)`);
    });

    client.on("guildDelete", (guild) => {
      addLog("warn", `Removido do servidor: ${guild.name}`);
    });

    client.on("error", (err) => {
      addLog("error", "Erro no cliente Discord", err.message);
    });

    client.on("warn", (msg) => {
      addLog("warn", msg);
    });

    await client.login(token);
    return { success: true, message: "Bot iniciado com sucesso!" };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    addLog("error", "Falha ao iniciar o bot", msg);
    client = null;
    return { success: false, message: `Falha ao iniciar: ${msg}` };
  }
}

export async function stopBot(): Promise<{ success: boolean; message: string }> {
  if (!client) {
    return { success: false, message: "Bot não está rodando." };
  }
  try {
    addLog("warn", "Bot sendo desligado pelo painel");
    client.destroy();
    client = null;
    startedAt = null;
    return { success: true, message: "Bot desligado com sucesso." };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, message: `Erro ao desligar: ${msg}` };
  }
}

export async function registerSlashCommands(): Promise<{
  success: boolean;
  message: string;
}> {
  const token = process.env.DISCORD_BOT_TOKEN;
  if (!token) {
    return { success: false, message: "Token do bot não configurado." };
  }

  if (!client || !client.isReady()) {
    return {
      success: false,
      message: "Bot precisa estar online para registrar comandos.",
    };
  }

  try {
    const rest = new REST({ version: "10" }).setToken(token);
    const appId = client.application?.id;
    if (!appId) {
      return { success: false, message: "ID da aplicação não disponível." };
    }

    const commandsJson = await getCommandsJson();

    const guildIds = [...client.guilds.cache.keys()];
    if (guildIds.length > 0) {
      addLog(
        "info",
        `Limpando comandos por servidor (evita duplicados) em ${guildIds.length} servidor(es)...`
      );
      await Promise.all(
        guildIds.map((guildId) =>
          rest
            .put(Routes.applicationGuildCommands(appId, guildId), { body: [] })
            .catch((err: unknown) => {
              const msg = err instanceof Error ? err.message : String(err);
              addLog("warn", `Falha ao limpar comandos do servidor ${guildId}`, msg);
            })
        )
      );
    }

    addLog("info", `Registrando ${commandsJson.length} comandos slash globalmente...`);
    await rest.put(Routes.applicationCommands(appId), {
      body: commandsJson,
    });
    addLog("info", `${commandsJson.length} comandos slash registrados com sucesso`);
    return {
      success: true,
      message: `${commandsJson.length} comandos registrados globalmente com sucesso!`,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    addLog("error", "Falha ao registrar comandos", msg);
    return { success: false, message: `Erro ao registrar: ${msg}` };
  }
}

// ── Helpers ──────────────────────────────────────────────────────────────────

const DISCORD_BUTTON_STYLES: Record<string, ButtonStyle> = {
  primary: ButtonStyle.Primary,
  secondary: ButtonStyle.Secondary,
  success: ButtonStyle.Success,
  danger: ButtonStyle.Danger,
};

/**
 * Builds a button ActionRow.
 * Each button's customId is stamped as `{uuid}:{ownerId}` so only the
 * original command user can interact.
 */
function buildButtonRow(
  buttons: Array<CommandButton | CommandOptionButton>,
  ownerId?: string,
): ActionRowBuilder<ButtonBuilder> | null {
  if (!buttons.length) return null;
  const row = new ActionRowBuilder<ButtonBuilder>();
  for (const btn of buttons.slice(0, 5)) {
    const customId = ownerId ? `${btn.customId}:${ownerId}` : btn.customId;
    row.addComponents(
      new ButtonBuilder()
        .setCustomId(customId)
        .setLabel(btn.label)
        .setStyle(DISCORD_BUTTON_STYLES[btn.style] ?? ButtonStyle.Primary)
    );
  }
  return row;
}

/**
 * Builds a StringSelectMenu ActionRow.
 * The menu's customId is stamped as `{uuid}:{ownerId}` for owner-exclusivity.
 */
function buildSelectMenuRow(
  menu: SelectMenuWithOptions,
  ownerId?: string,
): ActionRowBuilder<StringSelectMenuBuilder> | null {
  if (!menu.options.length) return null;
  const customId = ownerId ? `${menu.customId}:${ownerId}` : menu.customId;
  const selectMenu = new StringSelectMenuBuilder()
    .setCustomId(customId);

  if (menu.placeholder) {
    selectMenu.setPlaceholder(menu.placeholder);
  }

  for (const opt of menu.options.slice(0, 25)) {
    const option = new StringSelectMenuOptionBuilder()
      .setLabel(opt.label)
      .setValue(opt.value);
    if (opt.description) option.setDescription(opt.description);
    if (opt.emoji) {
      try { option.setEmoji(opt.emoji); } catch { /* ignore invalid emojis */ }
    }
    selectMenu.addOptions(option);
  }

  const row = new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(selectMenu);
  return row;
}

function buildEmbedFromFields(
  title: string | null,
  description: string | null,
  color: string | null,
  imageUrl: string | null,
  thumbnailUrl: string | null,
): EmbedBuilder {
  const embed = new EmbedBuilder();
  if (title) embed.setTitle(title);
  if (description) embed.setDescription(description);
  if (color) {
    const hex = color.startsWith("#") ? color.slice(1) : color;
    const parsed = parseInt(hex, 16);
    if (!Number.isNaN(parsed)) embed.setColor(parsed);
  }
  if (imageUrl) embed.setImage(imageUrl);
  if (thumbnailUrl) embed.setThumbnail(thumbnailUrl);
  return embed;
}

function resolveTemplate(value: string | null | undefined, values: Record<string, string>): string | null {
  if (value == null) return null;
  return value.replace(/\{\{\s*([a-z0-9_-]+)\s*\}\}/gi, (_, name: string) => values[name] ?? "");
}

type SequenceConfig = {
  msg2Text: string | null;
  msg2DelaySeconds: number;
  msg2ReplyType: string | null;
  msg2EmbedTitle: string | null;
  msg2EmbedDescription: string | null;
  msg2EmbedColor: string | null;
  msg2EmbedImageUrl: string | null;
  msg2EmbedThumbnailUrl: string | null;
  msg3Text: string | null;
  msg3DelaySeconds: number;
  msg3ReplyType: string | null;
  msg3EmbedTitle: string | null;
  msg3EmbedDescription: string | null;
  msg3EmbedColor: string | null;
  msg3EmbedImageUrl: string | null;
  msg3EmbedThumbnailUrl: string | null;
};

function hasSequenceMessage(
  text: string | null | undefined,
  replyType: string | null | undefined,
  title: string | null | undefined,
  description: string | null | undefined,
  imageUrl: string | null | undefined,
  thumbnailUrl: string | null | undefined,
): boolean {
  return Boolean(
    text ||
      replyType === "embed" &&
        (title || description || imageUrl || thumbnailUrl),
  );
}

function hasSequence(config: SequenceConfig): boolean {
  return hasSequenceMessage(
    config.msg2Text,
    config.msg2ReplyType,
    config.msg2EmbedTitle,
    config.msg2EmbedDescription,
    config.msg2EmbedImageUrl,
    config.msg2EmbedThumbnailUrl,
  ) || hasSequenceMessage(
    config.msg3Text,
    config.msg3ReplyType,
    config.msg3EmbedTitle,
    config.msg3EmbedDescription,
    config.msg3EmbedImageUrl,
    config.msg3EmbedThumbnailUrl,
  );
}

function commandSequence(command: CommandWithButtons): SequenceConfig {
  return {
    msg2Text: command.msg2Text,
    msg2DelaySeconds: command.msg2DelaySeconds,
    msg2ReplyType: command.msg2ReplyType,
    msg2EmbedTitle: command.msg2EmbedTitle,
    msg2EmbedDescription: command.msg2EmbedDescription,
    msg2EmbedColor: command.msg2EmbedColor,
    msg2EmbedImageUrl: command.msg2EmbedImageUrl,
    msg2EmbedThumbnailUrl: command.msg2EmbedThumbnailUrl,
    msg3Text: command.msg3Text,
    msg3DelaySeconds: command.msg3DelaySeconds,
    msg3ReplyType: command.msg3ReplyType,
    msg3EmbedTitle: command.msg3EmbedTitle,
    msg3EmbedDescription: command.msg3EmbedDescription,
    msg3EmbedColor: command.msg3EmbedColor,
    msg3EmbedImageUrl: command.msg3EmbedImageUrl,
    msg3EmbedThumbnailUrl: command.msg3EmbedThumbnailUrl,
  };
}

function variationSequence(
  variation: {
    allowSequence?: boolean;
    msg2Text?: string | null;
    msg2DelaySeconds?: number;
    msg2ReplyType?: string | null;
    msg2EmbedTitle?: string | null;
    msg2EmbedDescription?: string | null;
    msg2EmbedColor?: string | null;
    msg2EmbedImageUrl?: string | null;
    msg2EmbedThumbnailUrl?: string | null;
    msg3Text?: string | null;
    msg3DelaySeconds?: number;
    msg3ReplyType?: string | null;
    msg3EmbedTitle?: string | null;
    msg3EmbedDescription?: string | null;
    msg3EmbedColor?: string | null;
    msg3EmbedImageUrl?: string | null;
    msg3EmbedThumbnailUrl?: string | null;
  },
): SequenceConfig | null {
  if (variation.allowSequence === false) return null;
  const config: SequenceConfig = {
    msg2Text: variation.msg2Text ?? null,
    msg2DelaySeconds: variation.msg2DelaySeconds ?? 0,
    msg2ReplyType: variation.msg2ReplyType ?? "text",
    msg2EmbedTitle: variation.msg2EmbedTitle ?? null,
    msg2EmbedDescription: variation.msg2EmbedDescription ?? null,
    msg2EmbedColor: variation.msg2EmbedColor ?? null,
    msg2EmbedImageUrl: variation.msg2EmbedImageUrl ?? null,
    msg2EmbedThumbnailUrl: variation.msg2EmbedThumbnailUrl ?? null,
    msg3Text: variation.msg3Text ?? null,
    msg3DelaySeconds: variation.msg3DelaySeconds ?? 0,
    msg3ReplyType: variation.msg3ReplyType ?? "text",
    msg3EmbedTitle: variation.msg3EmbedTitle ?? null,
    msg3EmbedDescription: variation.msg3EmbedDescription ?? null,
    msg3EmbedColor: variation.msg3EmbedColor ?? null,
    msg3EmbedImageUrl: variation.msg3EmbedImageUrl ?? null,
    msg3EmbedThumbnailUrl: variation.msg3EmbedThumbnailUrl ?? null,
  };
  return hasSequence(config) ? config : null;
}

function appendMentionToEmbedDescription(
  description: string | null,
  userId: string,
): string {
  const mention = `<@${userId}>`;
  return description ? `${description}\n\n${mention}` : mention;
}

function buildFollowUpPayload(
  text: string | null,
  replyType: string | null,
  embedTitle: string | null,
  embedDescription: string | null,
  embedColor: string | null,
  embedImageUrl: string | null,
  embedThumbnailUrl: string | null,
  buttons: CommandButton[] = [],
  selectMenu?: SelectMenuWithOptions,
  ownerId?: string,
): InteractionReplyOptions {
  const components: ActionRowBuilder<ButtonBuilder | StringSelectMenuBuilder>[] = [];
  const btnRow = buildButtonRow(buttons, ownerId);
  if (btnRow) components.push(btnRow as ActionRowBuilder<ButtonBuilder>);
  if (selectMenu) {
    const selRow = buildSelectMenuRow(selectMenu, ownerId);
    if (selRow) components.push(selRow as ActionRowBuilder<StringSelectMenuBuilder>);
  }

  if (replyType === "embed") {
    const embed = buildEmbedFromFields(embedTitle, embedDescription, embedColor, embedImageUrl, embedThumbnailUrl);
    return {
      content: text || undefined,
      embeds: [embed],
      components: components as ActionRowBuilder<ButtonBuilder>[],
    };
  }
  return { content: text || "\u200b", components: components as ActionRowBuilder<ButtonBuilder>[] };
}

function formatDuration(totalSeconds: number): string {
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const parts: string[] = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0) parts.push(`${minutes}m`);
  if (seconds > 0 && days === 0) parts.push(`${seconds}s`);
  return parts.join(" ") || "0s";
}

// ── Button click handler ──────────────────────────────────────────────────────

async function handleButtonInteraction(interaction: Exclude<Interaction, { isChatInputCommand(): true }>) {
  if (!interaction.isMessageComponent() || !interaction.isButton()) return;

  try {
    // customId format: "{uuid}:{ownerId}"
    const lastColon = interaction.customId.lastIndexOf(":");
    const uuid = lastColon !== -1 ? interaction.customId.slice(0, lastColon) : interaction.customId;
    const ownerId = lastColon !== -1 ? interaction.customId.slice(lastColon + 1) : null;

    const btn = await getButtonByCustomId(uuid) ?? await getOptionButtonByCustomId(uuid);
    if (!btn) {
      const allowed = await isAllowed(interaction.user.id);
      if (!allowed) {
        await interaction.reply({
          content: "🔒 Você não tem permissão para usar este bot.",
          flags: MessageFlags.Ephemeral,
        });
        return;
      }
      await interaction.reply({ content: "Botão não configurado.", flags: MessageFlags.Ephemeral });
      return;
    }

    const blockedEntry = await getCommandBlock(btn.commandId, interaction.user.id);
    if (blockedEntry) {
      await interaction.reply({
        content: blockedEntry.reason,
        allowedMentions: { parse: [] },
      });
      return;
    }

    const allowed = await isAllowed(interaction.user.id);
    if (!allowed) {
      await interaction.reply({
        content: "🔒 Você não tem permissão para usar este bot.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    if (ownerId && interaction.user.id !== ownerId) {
      await interaction.reply({
        content: "🔒 Esse botão é exclusivo para quem usou o comando.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const remaining = await getButtonRemainingCooldown(uuid, interaction.user.id, btn.cooldownSeconds);
    if (remaining > 0) {
      await interaction.reply({
        content: `⏳ Aguarde ${formatDuration(remaining)} para clicar nesse botão novamente.`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const flags = btn.ephemeral ? MessageFlags.Ephemeral : undefined;

    if (btn.replyType === "embed") {
      const embed = buildEmbedFromFields(
        btn.embedTitle,
        btn.embedDescription,
        btn.embedColor,
        btn.embedImageUrl,
        btn.embedThumbnailUrl,
      );
      await interaction.reply({
        content: btn.replyText || undefined,
        embeds: [embed],
        flags,
      });
    } else {
      await interaction.reply({
        content: btn.replyText || "\u200b",
        flags,
      });
    }

    if (btn.cooldownSeconds > 0) {
      await recordButtonUsage(uuid, interaction.user.id);
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    addLog("error", `Erro ao processar clique no botão ${interaction.customId}`, msg);
    if (!interaction.replied && !interaction.deferred) {
      await interaction.reply({ content: "Erro ao processar o botão.", flags: MessageFlags.Ephemeral }).catch(() => {});
    }
  }
}

// ── Select menu handler ───────────────────────────────────────────────────────

async function handleSelectInteraction(interaction: StringSelectMenuInteraction) {
  try {
    // customId format: "{uuid}:{ownerId}"
    const lastColon = interaction.customId.lastIndexOf(":");
    const menuUuid = lastColon !== -1 ? interaction.customId.slice(0, lastColon) : interaction.customId;
    const ownerId = lastColon !== -1 ? interaction.customId.slice(lastColon + 1) : null;

    const menu = await getSelectMenuByCustomId(menuUuid);
    if (!menu) {
      const allowed = await isAllowed(interaction.user.id);
      if (!allowed) {
        await interaction.reply({
          content: "🔒 Você não tem permissão para usar este bot.",
          flags: MessageFlags.Ephemeral,
        });
        return;
      }
      await interaction.reply({
        content: "Menu não configurado.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const blockedEntry = await getCommandBlock(menu.commandId, interaction.user.id);
    if (blockedEntry) {
      await interaction.reply({
        content: blockedEntry.reason,
        allowedMentions: { parse: [] },
      });
      return;
    }

    const allowed = await isAllowed(interaction.user.id);
    if (!allowed) {
      await interaction.reply({
        content: "🔒 Você não tem permissão para usar este bot.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    if (ownerId && interaction.user.id !== ownerId) {
      await interaction.reply({
        content: "🔒 Esse menu é exclusivo para quem usou o comando.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const selectedValue = interaction.values[0];
    if (!selectedValue) {
      await interaction.reply({ content: "Nenhuma opção selecionada.", flags: MessageFlags.Ephemeral });
      return;
    }

    const option = await getSelectOptionByValue(selectedValue);
    if (!option) {
      await interaction.reply({ content: "Opção não configurada.", flags: MessageFlags.Ephemeral });
      return;
    }

    const remaining = await getSelectOptionRemainingCooldown(selectedValue, interaction.user.id, option.cooldownSeconds);
    if (remaining > 0) {
      await interaction.reply({
        content: `⏳ Aguarde ${formatDuration(remaining)} para selecionar essa opção novamente.`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const flags = option.ephemeral ? MessageFlags.Ephemeral : undefined;

    if (option.replyType === "embed") {
      const embed = buildEmbedFromFields(
        option.embedTitle,
        option.embedDescription,
        option.embedColor,
        option.embedImageUrl,
        option.embedThumbnailUrl,
      );
      await interaction.reply({
        content: option.replyText || undefined,
        embeds: [embed],
        flags,
      });
    } else {
      await interaction.reply({
        content: option.replyText || "\u200b",
        flags,
      });
    }

    if (option.cooldownSeconds > 0) {
      await recordSelectOptionUsage(selectedValue, interaction.user.id);
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    addLog("error", `Erro ao processar seleção no menu ${interaction.customId}`, msg);
    if (!interaction.replied && !interaction.deferred) {
      await interaction.reply({ content: "Erro ao processar a seleção.", flags: MessageFlags.Ephemeral }).catch(() => {});
    }
  }
}

// ── Main interaction handler ──────────────────────────────────────────────────

async function handleInteraction(interaction: Interaction) {
  // Button click
  if (interaction.isMessageComponent() && interaction.isButton()) {
    await handleButtonInteraction(interaction);
    return;
  }

  // Select menu
  if (interaction.isStringSelectMenu()) {
    await handleSelectInteraction(interaction);
    return;
  }

  if (!interaction.isChatInputCommand()) return;

  const { commandName } = interaction;
  addLog("info", `Comando /${commandName} usado por ${interaction.user.tag}`);

  try {
    const command = await getCommandByName(commandName);
    if (!command) {
      const allowed = await isAllowed(interaction.user.id);
      if (!allowed) {
        await interaction.reply({
          content: "🔒 Você não tem permissão para usar este bot.",
          flags: MessageFlags.Ephemeral,
        });
        return;
      }
      await interaction.reply({ content: "Comando desconhecido.", flags: MessageFlags.Ephemeral });
      return;
    }

    const blockedEntry = await getCommandBlock(command.id, interaction.user.id);
    if (blockedEntry) {
      await interaction.reply({
        content: blockedEntry.reason,
        allowedMentions: { parse: [] },
      });
      return;
    }

    const allowed = await isAllowed(interaction.user.id);
    if (!allowed) {
      await interaction.reply({
        content: "🔒 Você não tem permissão para usar este bot.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    if (command.prerequisiteCommandName) {
      const prerequisiteRemaining = await getPrerequisiteRemainingSeconds(
        command.prerequisiteCommandName,
        interaction.user.id,
      );
      if (prerequisiteRemaining <= 0) {
        await interaction.reply({
          content: `🔒 Você precisa executar /${command.prerequisiteCommandName} novamente para liberar este comando. A liberação dura 1 hora.`,
          flags: MessageFlags.Ephemeral,
        });
        return;
      }
    }

    const remaining = await getRemainingCooldownSeconds(
      commandName,
      interaction.user.id,
      command.cooldownSeconds
    );
    if (remaining > 0) {
      await interaction.reply({
        content: `⏳ Esse comando está em cooldown. Tente novamente em ${formatDuration(remaining)}.`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const componentRemaining = await getCommandComponentCooldownRemaining(command, interaction.user.id);
    if (componentRemaining > 0) {
      await interaction.reply({
        content: `⏳ Você já usou um botão ou uma seleção deste comando. Aguarde ${formatDuration(componentRemaining)} para executar /${commandName} novamente.`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const optionValues: Record<string, string> = {};
    let selectedSlashChoice: CommandWithButtons["options"][number]["choices"][number] | undefined;
    for (const option of command.options) {
      if (option.type === "user") {
        const user = interaction.options.getUser(option.name);
        if (user) {
          optionValues[option.name] = `<@${user.id}>`;
          optionValues[`${option.name}_id`] = user.id;
          optionValues[`${option.name}_name`] = user.globalName ?? user.username;
        }
      } else {
        const value = interaction.options.getString(option.name);
        if (value !== null) {
          optionValues[option.name] = value;
          selectedSlashChoice ??= option.choices.find((choice) => choice.value === value);
        }
      }
    }
    const selectedUserOption = command.options.find(
      (option) => option.type === "user" && interaction.options.getUser(option.name),
    );
    const selectedUser = selectedUserOption
      ? interaction.options.getUser(selectedUserOption.name)
      : null;
    const optionReply = selectedUserOption && selectedUser
      ? selectedUserOption
      : undefined;
    const optionReplyConfigured = !!optionReply && (
      !!optionReply.replyText ||
      optionReply.replyType === "embed" && !!(
        optionReply.embedTitle ||
        optionReply.embedDescription ||
        optionReply.embedImageUrl ||
        optionReply.embedThumbnailUrl
      )
    );
    const hasSelectedChoiceReply = !!selectedSlashChoice && (
      !!selectedSlashChoice.replyText ||
      selectedSlashChoice.replyType === "embed" && !!(
        selectedSlashChoice.embedTitle ||
        selectedSlashChoice.embedDescription ||
        selectedSlashChoice.embedImageUrl ||
        selectedSlashChoice.embedThumbnailUrl
      ) ||
      selectedSlashChoice.buttons.length > 0
    );
    const selectedVariation = optionReply ?? selectedSlashChoice;
    const variationSequenceConfig = selectedVariation
      ? variationSequence(selectedVariation)
      : undefined;
    const activeSequence = selectedVariation
      ? variationSequenceConfig ??
        // A choice selected while sending the command replaces the
        // command's main response. Do not append the generic sequence to it.
        // A sequence explicitly configured on the choice still applies.
        (selectedSlashChoice
          ? null
          : selectedVariation.allowSequence === false
            ? null
            : commandSequence(command))
      : commandSequence(command);

    // Components by messageIndex
    const mainButtons = command.buttons.filter((b) => b.messageIndex === 0);
    const msg2Buttons = command.buttons.filter((b) => b.messageIndex === 1);
    const msg3Buttons = command.buttons.filter((b) => b.messageIndex === 2);
    const mainMenu = command.selectMenus.find((m) => m.messageIndex === 0);
    const msg2Menu = command.selectMenus.find((m) => m.messageIndex === 1);
    const msg3Menu = command.selectMenus.find((m) => m.messageIndex === 2);

    const userId = interaction.user.id;

    // A selected variation can opt into its own sequence, fall back to the
    // command sequence, or explicitly disable sequences.
    const hasMsg2 = !!activeSequence && (
      hasSequenceMessage(
        activeSequence.msg2Text,
        activeSequence.msg2ReplyType,
        activeSequence.msg2EmbedTitle,
        activeSequence.msg2EmbedDescription,
        activeSequence.msg2EmbedImageUrl,
        activeSequence.msg2EmbedThumbnailUrl,
      ) ||
      msg2Buttons.length > 0 ||
      !!msg2Menu?.options.length
    );
    const hasMsg3 = !!activeSequence && (
      hasSequenceMessage(
        activeSequence.msg3Text,
        activeSequence.msg3ReplyType,
        activeSequence.msg3EmbedTitle,
        activeSequence.msg3EmbedDescription,
        activeSequence.msg3EmbedImageUrl,
        activeSequence.msg3EmbedThumbnailUrl,
      ) ||
      msg3Buttons.length > 0 ||
      !!msg3Menu?.options.length
    );
    // When a sequence exists, buttons configured for the primary response belong
    // with the second message's embed instead of the short first message.
    const initialButtons = hasMsg2 ? [] : mainButtons;
    const sequenceButtons = hasMsg2 ? [...mainButtons, ...msg2Buttons] : msg2Buttons;
    // A menu configured for the main response follows the sequence to its
    // final message instead of remaining attached to the first message.
    const initialMenu = hasMsg2 ? undefined : mainMenu;
    const sequenceMsg2Menu = hasMsg2 && !hasMsg3 ? (msg2Menu ?? mainMenu) : msg2Menu;
    const sequenceMsg3Menu = hasMsg3 ? (msg3Menu ?? mainMenu) : msg3Menu;

    // Alt text probability roll (only when sequence exists and alt is configured)
    const altProb = command.altProbability ?? 0;
    const hasAlt = !selectedVariation && hasMsg2 && !!command.altText && altProb > 0;
    const altFired = hasAlt && Math.random() * 100 < altProb;

    if (altFired) {
      addLog("info", `/${commandName}: texto alternativo sorteado (${altProb}% de chance)`);
    }

    // Build components for main reply
    const buildComponents = (
      buttons: CommandButton[],
      menu?: SelectMenuWithOptions,
    ): ActionRowBuilder<ButtonBuilder | StringSelectMenuBuilder>[] => {
      const rows: ActionRowBuilder<ButtonBuilder | StringSelectMenuBuilder>[] = [];
      const btnRow = buildButtonRow(buttons, userId);
      if (btnRow) rows.push(btnRow as ActionRowBuilder<ButtonBuilder>);
      if (menu) {
        const selRow = buildSelectMenuRow(menu, userId);
        if (selRow) rows.push(selRow as ActionRowBuilder<StringSelectMenuBuilder>);
      }
      return rows;
    };

    // A configured member option response takes precedence over a text choice and the generic response.
    if (optionReplyConfigured && optionReply && selectedUserOption && selectedUser) {
      const optionCooldownKey = `${commandName}:${selectedUserOption.name}`;
      const optionRemaining = await getRemainingCooldownSeconds(
        optionCooldownKey,
        interaction.user.id,
        optionReply.cooldownSeconds,
      );
      if (optionRemaining > 0) {
        await interaction.reply({
          content: `⏳ Essa opção está em cooldown. Tente novamente em ${formatDuration(optionRemaining)}.`,
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      const optionFlags = optionReply.ephemeral ? MessageFlags.Ephemeral : undefined;
      if (optionReply.replyType === "embed") {
        const embed = buildEmbedFromFields(
          resolveTemplate(optionReply.embedTitle, optionValues),
          appendMentionToEmbedDescription(
            resolveTemplate(optionReply.embedDescription, optionValues),
            selectedUser.id,
          ),
          optionReply.embedColor,
          resolveTemplate(optionReply.embedImageUrl, optionValues),
          resolveTemplate(optionReply.embedThumbnailUrl, optionValues),
        );
        await interaction.reply({
          content: resolveTemplate(optionReply.replyText, optionValues) || undefined,
          embeds: [embed],
          flags: optionFlags,
        });
      } else {
        await interaction.reply({
          content: resolveTemplate(optionReply.replyText, optionValues) || "\u200b",
          flags: optionFlags,
        });
      }
      if (optionReply.cooldownSeconds > 0) {
        await recordCommandUsage(optionCooldownKey, interaction.user.id);
      }
    } else if (hasSelectedChoiceReply && selectedSlashChoice) {
      const choiceButtons = selectedSlashChoice.buttons;
      const choiceComponents = buildButtonRow(choiceButtons, userId);
      if (selectedSlashChoice.replyType === "embed") {
        const embed = buildEmbedFromFields(
          resolveTemplate(selectedSlashChoice.embedTitle, optionValues),
          resolveTemplate(selectedSlashChoice.embedDescription, optionValues),
          selectedSlashChoice.embedColor,
          resolveTemplate(selectedSlashChoice.embedImageUrl, optionValues),
          resolveTemplate(selectedSlashChoice.embedThumbnailUrl, optionValues),
        );
        await interaction.reply({
          content: resolveTemplate(selectedSlashChoice.replyText, optionValues) || undefined,
          embeds: [embed],
          components: choiceComponents ? [choiceComponents] : [],
        });
      } else {
        await interaction.reply({
          content: resolveTemplate(selectedSlashChoice.replyText, optionValues) || "\u200b",
          components: choiceComponents ? [choiceComponents] : [],
        });
      }
    } else if (altFired) {
      if (command.altReplyType === "embed") {
        const embed = buildEmbedFromFields(
          resolveTemplate(command.altEmbedTitle, optionValues),
          resolveTemplate(command.altEmbedDescription, optionValues),
          command.altEmbedColor,
          resolveTemplate(command.altEmbedImageUrl, optionValues),
          resolveTemplate(command.altEmbedThumbnailUrl, optionValues),
        );
        await interaction.reply({
          content: resolveTemplate(command.altText, optionValues) || undefined,
          embeds: [embed],
          components: buildComponents(initialButtons, initialMenu) as ActionRowBuilder<ButtonBuilder>[],
        });
      } else {
        await interaction.reply({
          content: resolveTemplate(command.altText, optionValues) || "\u200b",
          components: buildComponents(initialButtons, initialMenu) as ActionRowBuilder<ButtonBuilder>[],
        });
      }
    } else if (command.replyType === "embed") {
      const embed = buildEmbedFromFields(
        resolveTemplate(command.embedTitle, optionValues),
        resolveTemplate(command.embedDescription, optionValues),
        command.embedColor,
        resolveTemplate(command.embedImageUrl, optionValues),
        resolveTemplate(command.embedThumbnailUrl, optionValues),
      );
      await interaction.reply({
        content: resolveTemplate(command.replyText, optionValues) || undefined,
        embeds: [embed],
          components: buildComponents(initialButtons, initialMenu) as ActionRowBuilder<ButtonBuilder>[],
      });
    } else {
      await interaction.reply({
        content: resolveTemplate(command.replyText, optionValues) || "\u200b",
          components: buildComponents(initialButtons, initialMenu) as ActionRowBuilder<ButtonBuilder>[],
      });
    }

    // Keep an execution history for both cooldowns and prerequisite commands.
    await recordCommandUsage(commandName, interaction.user.id);

    // Sequential messages
    const MAX_SAFE_CUMULATIVE_MS = 14 * 60 * 1000;
    const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

    if (hasMsg2 && activeSequence) {
      const delay2 = Math.max(0, (activeSequence.msg2DelaySeconds ?? 0)) * 1000;
      let cumulativeMs = delay2;

      if (cumulativeMs >= MAX_SAFE_CUMULATIVE_MS) {
        addLog("warn", `/${commandName}: delay da 2ª mensagem excede limite seguro, ignorando sequência`);
      } else {
        if (delay2 > 0) await sleep(delay2);
        try {
          await interaction.followUp(buildFollowUpPayload(
            resolveTemplate(activeSequence.msg2Text, optionValues),
            activeSequence.msg2ReplyType,
            resolveTemplate(activeSequence.msg2EmbedTitle, optionValues),
            resolveTemplate(activeSequence.msg2EmbedDescription, optionValues),
            activeSequence.msg2EmbedColor,
            resolveTemplate(activeSequence.msg2EmbedImageUrl, optionValues),
            resolveTemplate(activeSequence.msg2EmbedThumbnailUrl, optionValues),
            sequenceButtons,
            sequenceMsg2Menu,
            userId,
          ) as InteractionReplyOptions);
        } catch (followUpErr: unknown) {
          const msg = followUpErr instanceof Error ? followUpErr.message : String(followUpErr);
          addLog("error", `/${commandName}: falha ao enviar 2ª mensagem`, msg);
        }

        // msg3 is suppressed when the alt text fired
        if (!altFired) {
          if (hasMsg3) {
            const delay3 = Math.max(0, (activeSequence.msg3DelaySeconds ?? 0)) * 1000;
            cumulativeMs += delay3;

            if (cumulativeMs >= MAX_SAFE_CUMULATIVE_MS) {
              addLog("warn", `/${commandName}: delay acumulado da 3ª mensagem excede limite seguro, ignorando`);
            } else {
              if (delay3 > 0) await sleep(delay3);
              try {
                await interaction.followUp(buildFollowUpPayload(
                  resolveTemplate(activeSequence.msg3Text, optionValues),
                  activeSequence.msg3ReplyType,
                  resolveTemplate(activeSequence.msg3EmbedTitle, optionValues),
                  resolveTemplate(activeSequence.msg3EmbedDescription, optionValues),
                  activeSequence.msg3EmbedColor,
                  resolveTemplate(activeSequence.msg3EmbedImageUrl, optionValues),
                  resolveTemplate(activeSequence.msg3EmbedThumbnailUrl, optionValues),
                  msg3Buttons,
                  sequenceMsg3Menu,
                  userId,
                ) as InteractionReplyOptions);
              } catch (followUpErr: unknown) {
                const msg = followUpErr instanceof Error ? followUpErr.message : String(followUpErr);
                addLog("error", `/${commandName}: falha ao enviar 3ª mensagem`, msg);
              }
            }
          }
        } else {
          addLog("info", `/${commandName}: msg3 suprimida (texto alternativo foi sorteado)`);
        }
      }
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    addLog("error", `Erro ao processar /${commandName}`, msg);
    if (!interaction.replied && !interaction.deferred) {
      await interaction.reply({ content: "Erro ao processar o comando.", flags: MessageFlags.Ephemeral }).catch(() => {});
    }
  }
}
