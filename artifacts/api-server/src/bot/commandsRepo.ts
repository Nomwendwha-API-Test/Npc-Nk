import { eq, and, desc, inArray, sql } from "drizzle-orm";
import {
  db,
  botCommandsTable,
  commandCooldownsTable,
  commandButtonsTable,
  buttonCooldownsTable,
  commandSelectMenusTable,
  commandSelectOptionsTable,
  selectCooldownsTable,
  commandOptionsTable,
  commandOptionChoicesTable,
  commandOptionButtonsTable,
  type BotCommand,
  type CommandButton,
  type CommandSelectMenu,
  type CommandSelectOption,
  type CommandOption,
  type CommandOptionChoice,
  type CommandOptionButton,
} from "@workspace/db";
import { randomUUID } from "crypto";

export type { BotCommand, CommandButton, CommandSelectMenu, CommandSelectOption };

export interface SelectMenuWithOptions extends CommandSelectMenu {
  options: CommandSelectOption[];
}

export interface SlashOptionWithChoices extends CommandOption {
  choices: SlashChoiceWithButtons[];
}

export interface SlashChoiceWithButtons extends CommandOptionChoice {
  buttons: CommandOptionButton[];
}

export type { CommandOptionButton };

export interface CommandWithButtons extends BotCommand {
  buttons: CommandButton[];
  selectMenus: SelectMenuWithOptions[];
  options: SlashOptionWithChoices[];
}

// ── Read ─────────────────────────────────────────────────────────────────────

export async function listCommands(): Promise<CommandWithButtons[]> {
  const [cmds, btns, menus, opts, slashOptions, slashChoices, slashChoiceButtons] = await Promise.all([
    db.select().from(botCommandsTable).orderBy(botCommandsTable.id),
    db.select().from(commandButtonsTable).orderBy(
      commandButtonsTable.commandId,
      commandButtonsTable.messageIndex,
      commandButtonsTable.sortOrder,
    ),
    db.select().from(commandSelectMenusTable).orderBy(
      commandSelectMenusTable.commandId,
      commandSelectMenusTable.messageIndex,
    ),
    db.select().from(commandSelectOptionsTable).orderBy(
      commandSelectOptionsTable.menuId,
      commandSelectOptionsTable.sortOrder,
    ),
    db.select().from(commandOptionsTable).orderBy(
      commandOptionsTable.commandId,
      commandOptionsTable.sortOrder,
    ),
    db.select().from(commandOptionChoicesTable).orderBy(
      commandOptionChoicesTable.optionId,
      commandOptionChoicesTable.sortOrder,
    ),
    db.select().from(commandOptionButtonsTable).orderBy(
      commandOptionButtonsTable.choiceId,
      commandOptionButtonsTable.sortOrder,
    ),
  ]);

  // Index buttons by commandId
  const btnMap = new Map<number, CommandButton[]>();
  for (const btn of btns) {
    const arr = btnMap.get(btn.commandId) ?? [];
    arr.push(btn);
    btnMap.set(btn.commandId, arr);
  }

  // Index options by menuId
  const optMap = new Map<number, CommandSelectOption[]>();
  for (const opt of opts) {
    const arr = optMap.get(opt.menuId) ?? [];
    arr.push(opt);
    optMap.set(opt.menuId, arr);
  }

  // Index menus by commandId
  const menuMap = new Map<number, SelectMenuWithOptions[]>();
  for (const menu of menus) {
    const arr = menuMap.get(menu.commandId) ?? [];
    arr.push({ ...menu, options: optMap.get(menu.id) ?? [] });
    menuMap.set(menu.commandId, arr);
  }

  const choiceButtonMap = new Map<number, CommandOptionButton[]>();
  for (const button of slashChoiceButtons) {
    const arr = choiceButtonMap.get(button.choiceId) ?? [];
    arr.push(button);
    choiceButtonMap.set(button.choiceId, arr);
  }
  const choiceMap = new Map<number, SlashChoiceWithButtons[]>();
  for (const choice of slashChoices) {
    const arr = choiceMap.get(choice.optionId) ?? [];
    arr.push({ ...choice, buttons: choiceButtonMap.get(choice.id) ?? [] });
    choiceMap.set(choice.optionId, arr);
  }

  const optionMap = new Map<number, SlashOptionWithChoices[]>();
  for (const option of slashOptions) {
    const arr = optionMap.get(option.commandId) ?? [];
    arr.push({ ...option, choices: choiceMap.get(option.id) ?? [] });
    optionMap.set(option.commandId, arr);
  }

  return cmds.map((cmd) => ({
    ...cmd,
    buttons: btnMap.get(cmd.id) ?? [],
    selectMenus: menuMap.get(cmd.id) ?? [],
    options: optionMap.get(cmd.id) ?? [],
  }));
}

export async function getCommandById(id: number): Promise<CommandWithButtons | undefined> {
  const rows = await db.select().from(botCommandsTable).where(eq(botCommandsTable.id, id)).limit(1);
  const cmd = rows[0];
  if (!cmd) return undefined;

  const btns = await db
    .select()
    .from(commandButtonsTable)
    .where(eq(commandButtonsTable.commandId, cmd.id))
    .orderBy(commandButtonsTable.messageIndex, commandButtonsTable.sortOrder);

  const menus = await db
    .select()
    .from(commandSelectMenusTable)
    .where(eq(commandSelectMenusTable.commandId, cmd.id))
    .orderBy(commandSelectMenusTable.messageIndex);

  const menuIds = menus.map((m) => m.id);
  let opts: CommandSelectOption[] = [];
  if (menuIds.length > 0) {
    opts = await db
      .select()
      .from(commandSelectOptionsTable)
      .where(inArray(commandSelectOptionsTable.menuId, menuIds))
      .orderBy(commandSelectOptionsTable.menuId, commandSelectOptionsTable.sortOrder);
  }

  const optMap = new Map<number, CommandSelectOption[]>();
  for (const opt of opts) {
    const arr = optMap.get(opt.menuId) ?? [];
    arr.push(opt);
    optMap.set(opt.menuId, arr);
  }

  const slashOptions = await db
    .select()
    .from(commandOptionsTable)
    .where(eq(commandOptionsTable.commandId, cmd.id))
    .orderBy(commandOptionsTable.sortOrder);
  const slashChoices = slashOptions.length
    ? await Promise.all(
        slashOptions.map((option) =>
          db
            .select()
            .from(commandOptionChoicesTable)
            .where(eq(commandOptionChoicesTable.optionId, option.id))
            .orderBy(commandOptionChoicesTable.sortOrder),
        ),
      ).then((arrays) => arrays.flat())
    : [];
  const slashChoiceButtons = slashChoices.length
    ? await db
        .select()
        .from(commandOptionButtonsTable)
        .where(inArray(commandOptionButtonsTable.choiceId, slashChoices.map((choice) => choice.id)))
        .orderBy(commandOptionButtonsTable.choiceId, commandOptionButtonsTable.sortOrder)
    : [];
  const choiceButtonMap = new Map<number, CommandOptionButton[]>();
  for (const button of slashChoiceButtons) {
    const arr = choiceButtonMap.get(button.choiceId) ?? [];
    arr.push(button);
    choiceButtonMap.set(button.choiceId, arr);
  }
  const choiceMap = new Map<number, SlashChoiceWithButtons[]>();
  for (const choice of slashChoices) {
    const arr = choiceMap.get(choice.optionId) ?? [];
    arr.push({ ...choice, buttons: choiceButtonMap.get(choice.id) ?? [] });
    choiceMap.set(choice.optionId, arr);
  }

  return {
    ...cmd,
    buttons: btns,
    selectMenus: menus.map((m) => ({ ...m, options: optMap.get(m.id) ?? [] })),
    options: slashOptions.map((option) => ({ ...option, choices: choiceMap.get(option.id) ?? [] })),
  };
}

export async function getCommandByName(name: string): Promise<CommandWithButtons | undefined> {
  const rows = await db
    .select()
    .from(botCommandsTable)
    .where(eq(botCommandsTable.name, name))
    .limit(1);
  const cmd = rows[0];
  if (!cmd) return undefined;

  const btns = await db
    .select()
    .from(commandButtonsTable)
    .where(eq(commandButtonsTable.commandId, cmd.id))
    .orderBy(commandButtonsTable.messageIndex, commandButtonsTable.sortOrder);

  const menus = await db
    .select()
    .from(commandSelectMenusTable)
    .where(eq(commandSelectMenusTable.commandId, cmd.id))
    .orderBy(commandSelectMenusTable.messageIndex);

  const menuIds = menus.map((m) => m.id);
  let opts: CommandSelectOption[] = [];
  if (menuIds.length > 0) {
    // fetch options for all menus
    opts = await Promise.all(
      menuIds.map((id) =>
        db
          .select()
          .from(commandSelectOptionsTable)
          .where(eq(commandSelectOptionsTable.menuId, id))
          .orderBy(commandSelectOptionsTable.sortOrder)
      )
    ).then((arrays) => arrays.flat());
  }

  const optMap = new Map<number, CommandSelectOption[]>();
  for (const opt of opts) {
    const arr = optMap.get(opt.menuId) ?? [];
    arr.push(opt);
    optMap.set(opt.menuId, arr);
  }

  const selectMenus: SelectMenuWithOptions[] = menus.map((m) => ({
    ...m,
    options: optMap.get(m.id) ?? [],
  }));

  const slashOptions = await db
    .select()
    .from(commandOptionsTable)
    .where(eq(commandOptionsTable.commandId, cmd.id))
    .orderBy(commandOptionsTable.sortOrder);
  const slashChoices = slashOptions.length
    ? await Promise.all(
        slashOptions.map((option) =>
          db
            .select()
            .from(commandOptionChoicesTable)
            .where(eq(commandOptionChoicesTable.optionId, option.id))
            .orderBy(commandOptionChoicesTable.sortOrder),
        ),
      ).then((arrays) => arrays.flat())
    : [];
  const slashChoiceButtons = slashChoices.length
    ? await db
        .select()
        .from(commandOptionButtonsTable)
        .where(inArray(commandOptionButtonsTable.choiceId, slashChoices.map((choice) => choice.id)))
        .orderBy(commandOptionButtonsTable.choiceId, commandOptionButtonsTable.sortOrder)
    : [];
  const choiceButtonMap = new Map<number, CommandOptionButton[]>();
  for (const button of slashChoiceButtons) {
    const arr = choiceButtonMap.get(button.choiceId) ?? [];
    arr.push(button);
    choiceButtonMap.set(button.choiceId, arr);
  }
  const choiceMap = new Map<number, SlashChoiceWithButtons[]>();
  for (const choice of slashChoices) {
    const arr = choiceMap.get(choice.optionId) ?? [];
    arr.push({ ...choice, buttons: choiceButtonMap.get(choice.id) ?? [] });
    choiceMap.set(choice.optionId, arr);
  }

  return {
    ...cmd,
    buttons: btns,
    selectMenus,
    options: slashOptions.map((option) => ({ ...option, choices: choiceMap.get(option.id) ?? [] })),
  };
}

export async function getButtonByCustomId(customId: string): Promise<CommandButton | undefined> {
  const rows = await db
    .select()
    .from(commandButtonsTable)
    .where(eq(commandButtonsTable.customId, customId))
    .limit(1);
  return rows[0];
}

export async function getOptionButtonByCustomId(
  customId: string,
): Promise<(CommandOptionButton & { commandId: number }) | undefined> {
  const rows = await db
    .select({
      button: commandOptionButtonsTable,
      commandId: commandOptionsTable.commandId,
    })
    .from(commandOptionButtonsTable)
    .innerJoin(
      commandOptionChoicesTable,
      eq(commandOptionButtonsTable.choiceId, commandOptionChoicesTable.id),
    )
    .innerJoin(
      commandOptionsTable,
      eq(commandOptionChoicesTable.optionId, commandOptionsTable.id),
    )
    .where(eq(commandOptionButtonsTable.customId, customId))
    .limit(1);
  const row = rows[0];
  return row ? { ...row.button, commandId: row.commandId } : undefined;
}

export async function getSelectMenuByCustomId(customId: string): Promise<SelectMenuWithOptions | undefined> {
  const rows = await db
    .select()
    .from(commandSelectMenusTable)
    .where(eq(commandSelectMenusTable.customId, customId))
    .limit(1);
  const menu = rows[0];
  if (!menu) return undefined;
  const options = await db
    .select()
    .from(commandSelectOptionsTable)
    .where(eq(commandSelectOptionsTable.menuId, menu.id))
    .orderBy(commandSelectOptionsTable.sortOrder);
  return { ...menu, options };
}

export async function getSelectOptionByValue(value: string): Promise<CommandSelectOption | undefined> {
  const rows = await db
    .select()
    .from(commandSelectOptionsTable)
    .where(eq(commandSelectOptionsTable.value, value))
    .limit(1);
  return rows[0];
}

// ── Input types ───────────────────────────────────────────────────────────────

export interface ButtonInputData {
  messageIndex: number;
  sortOrder?: number;
  label: string;
  style?: string;
  replyType: string;
  replyText?: string;
  embedTitle?: string;
  embedDescription?: string;
  embedColor?: string;
  embedImageUrl?: string;
  embedThumbnailUrl?: string;
  ephemeral?: boolean;
  cooldownSeconds?: number;
}

export interface SelectOptionInputData {
  sortOrder?: number;
  label: string;
  description?: string;
  emoji?: string;
  replyType: string;
  replyText?: string;
  embedTitle?: string;
  embedDescription?: string;
  embedColor?: string;
  embedImageUrl?: string;
  embedThumbnailUrl?: string;
  ephemeral?: boolean;
  cooldownSeconds?: number;
}

export interface SelectMenuInputData {
  messageIndex: number;
  placeholder?: string;
  options: SelectOptionInputData[];
}

export interface SlashOptionChoiceInputData {
  sortOrder?: number;
  name: string;
  value: string;
  replyType?: string;
  replyText?: string;
  embedTitle?: string;
  embedDescription?: string;
  embedColor?: string;
  embedImageUrl?: string;
  embedThumbnailUrl?: string;
  ephemeral?: boolean;
  cooldownSeconds?: number;
  allowSequence?: boolean;
  msg2Text?: string;
  msg2DelaySeconds?: number;
  msg2ReplyType?: string;
  msg2EmbedTitle?: string;
  msg2EmbedDescription?: string;
  msg2EmbedColor?: string;
  msg2EmbedImageUrl?: string;
  msg2EmbedThumbnailUrl?: string;
  msg3Text?: string;
  msg3DelaySeconds?: number;
  msg3ReplyType?: string;
  msg3EmbedTitle?: string;
  msg3EmbedDescription?: string;
  msg3EmbedColor?: string;
  msg3EmbedImageUrl?: string;
  msg3EmbedThumbnailUrl?: string;
  buttons?: OptionButtonInputData[];
}

export interface OptionButtonInputData {
  sortOrder?: number;
  label: string;
  style?: string;
  replyType: string;
  replyText?: string;
  embedTitle?: string;
  embedDescription?: string;
  embedColor?: string;
  embedImageUrl?: string;
  embedThumbnailUrl?: string;
  ephemeral?: boolean;
  cooldownSeconds?: number;
}

export interface SlashOptionInputData {
  sortOrder?: number;
  name: string;
  description: string;
  type?: "string" | "user";
  required?: boolean;
  replyType?: string;
  replyText?: string;
  embedTitle?: string;
  embedDescription?: string;
  embedColor?: string;
  embedImageUrl?: string;
  embedThumbnailUrl?: string;
  ephemeral?: boolean;
  cooldownSeconds?: number;
  allowSequence?: boolean;
  msg2Text?: string;
  msg2DelaySeconds?: number;
  msg2ReplyType?: string;
  msg2EmbedTitle?: string;
  msg2EmbedDescription?: string;
  msg2EmbedColor?: string;
  msg2EmbedImageUrl?: string;
  msg2EmbedThumbnailUrl?: string;
  msg3Text?: string;
  msg3DelaySeconds?: number;
  msg3ReplyType?: string;
  msg3EmbedTitle?: string;
  msg3EmbedDescription?: string;
  msg3EmbedColor?: string;
  msg3EmbedImageUrl?: string;
  msg3EmbedThumbnailUrl?: string;
  choices: SlashOptionChoiceInputData[];
}

export interface CommandInputData {
  name: string;
  description: string;
  prerequisiteCommandName?: string;
  replyType: string;
  replyText?: string;
  embedTitle?: string;
  embedDescription?: string;
  embedColor?: string;
  embedImageUrl?: string;
  embedThumbnailUrl?: string;
  cooldownSeconds: number;
  msg2Text?: string;
  msg2DelaySeconds?: number;
  msg2ReplyType?: string;
  msg2EmbedTitle?: string;
  msg2EmbedDescription?: string;
  msg2EmbedColor?: string;
  msg2EmbedImageUrl?: string;
  msg2EmbedThumbnailUrl?: string;
  msg3Text?: string;
  msg3DelaySeconds?: number;
  msg3ReplyType?: string;
  msg3EmbedTitle?: string;
  msg3EmbedDescription?: string;
  msg3EmbedColor?: string;
  msg3EmbedImageUrl?: string;
  msg3EmbedThumbnailUrl?: string;
  altText?: string;
  altReplyType?: string;
  altEmbedTitle?: string;
  altEmbedDescription?: string;
  altEmbedColor?: string;
  altEmbedImageUrl?: string;
  altEmbedThumbnailUrl?: string;
  altProbability?: number;
  buttons?: ButtonInputData[];
  selectMenus?: SelectMenuInputData[];
  options?: SlashOptionInputData[];
}

// ── Write ─────────────────────────────────────────────────────────────────────

async function upsertButtons(commandId: number, buttons: ButtonInputData[]): Promise<CommandButton[]> {
  await db.delete(commandButtonsTable).where(eq(commandButtonsTable.commandId, commandId));
  if (!buttons.length) return [];
  const rows = await db
    .insert(commandButtonsTable)
    .values(
      buttons.map((btn, i) => ({
        commandId,
        messageIndex: btn.messageIndex,
        sortOrder: btn.sortOrder ?? i,
        label: btn.label,
        style: btn.style ?? "primary",
        customId: `btn_${randomUUID().replace(/-/g, "").slice(0, 20)}`,
        replyType: btn.replyType,
        replyText: btn.replyText ?? null,
        embedTitle: btn.embedTitle ?? null,
        embedDescription: btn.embedDescription ?? null,
        embedColor: btn.embedColor ?? null,
        embedImageUrl: btn.embedImageUrl ?? null,
        embedThumbnailUrl: btn.embedThumbnailUrl ?? null,
        ephemeral: btn.ephemeral ?? true,
        cooldownSeconds: Math.max(0, btn.cooldownSeconds ?? 0),
      }))
    )
    .returning();
  return rows;
}

async function upsertMenus(commandId: number, menus: SelectMenuInputData[]): Promise<SelectMenuWithOptions[]> {
  // Delete existing menus (cascade deletes their options)
  await db.delete(commandSelectMenusTable).where(eq(commandSelectMenusTable.commandId, commandId));
  if (!menus.length) return [];

  const result: SelectMenuWithOptions[] = [];

  for (const menu of menus) {
    const [insertedMenu] = await db
      .insert(commandSelectMenusTable)
      .values({
        commandId,
        messageIndex: menu.messageIndex,
        placeholder: menu.placeholder ?? null,
        customId: `sel_${randomUUID().replace(/-/g, "").slice(0, 20)}`,
      })
      .returning();

    if (!insertedMenu) continue;

    const validOptions = menu.options.filter((o) => o.label.trim().length > 0);
    if (!validOptions.length) {
      result.push({ ...insertedMenu, options: [] });
      continue;
    }

    const insertedOptions = await db
      .insert(commandSelectOptionsTable)
      .values(
        validOptions.map((opt, i) => ({
          menuId: insertedMenu.id,
          sortOrder: opt.sortOrder ?? i,
          label: opt.label.trim(),
          description: opt.description?.trim() || null,
          emoji: opt.emoji?.trim() || null,
          value: `opt_${randomUUID().replace(/-/g, "").slice(0, 20)}`,
          replyType: opt.replyType,
          replyText: opt.replyText ?? null,
          embedTitle: opt.embedTitle ?? null,
          embedDescription: opt.embedDescription ?? null,
          embedColor: opt.embedColor ?? null,
          embedImageUrl: opt.embedImageUrl ?? null,
          embedThumbnailUrl: opt.embedThumbnailUrl ?? null,
          ephemeral: opt.ephemeral ?? true,
          cooldownSeconds: Math.max(0, opt.cooldownSeconds ?? 0),
        }))
      )
      .returning();

    result.push({ ...insertedMenu, options: insertedOptions });
  }

  return result;
}

async function upsertSlashOptions(commandId: number, options: SlashOptionInputData[]): Promise<SlashOptionWithChoices[]> {
  await db.delete(commandOptionsTable).where(eq(commandOptionsTable.commandId, commandId));
  if (!options.length) return [];

  const result: SlashOptionWithChoices[] = [];
  for (const option of options.slice(0, 25)) {
    const [insertedOption] = await db
      .insert(commandOptionsTable)
      .values({
        commandId,
        sortOrder: option.sortOrder ?? result.length,
        name: option.name.trim(),
        description: option.description.trim(),
        type: option.type ?? "string",
        required: option.required ?? false,
        replyType: option.replyType ?? "text",
        replyText: option.replyText ?? null,
        embedTitle: option.embedTitle ?? null,
        embedDescription: option.embedDescription ?? null,
        embedColor: option.embedColor ?? null,
        embedImageUrl: option.embedImageUrl ?? null,
        embedThumbnailUrl: option.embedThumbnailUrl ?? null,
        ephemeral: option.ephemeral ?? true,
        cooldownSeconds: Math.max(0, option.cooldownSeconds ?? 0),
        allowSequence: option.allowSequence ?? true,
        msg2Text: option.msg2Text ?? null,
        msg2DelaySeconds: option.msg2DelaySeconds ?? 0,
        msg2ReplyType: option.msg2ReplyType ?? "text",
        msg2EmbedTitle: option.msg2EmbedTitle ?? null,
        msg2EmbedDescription: option.msg2EmbedDescription ?? null,
        msg2EmbedColor: option.msg2EmbedColor ?? null,
        msg2EmbedImageUrl: option.msg2EmbedImageUrl ?? null,
        msg2EmbedThumbnailUrl: option.msg2EmbedThumbnailUrl ?? null,
        msg3Text: option.msg3Text ?? null,
        msg3DelaySeconds: option.msg3DelaySeconds ?? 0,
        msg3ReplyType: option.msg3ReplyType ?? "text",
        msg3EmbedTitle: option.msg3EmbedTitle ?? null,
        msg3EmbedDescription: option.msg3EmbedDescription ?? null,
        msg3EmbedColor: option.msg3EmbedColor ?? null,
        msg3EmbedImageUrl: option.msg3EmbedImageUrl ?? null,
        msg3EmbedThumbnailUrl: option.msg3EmbedThumbnailUrl ?? null,
      })
      .returning();
    if (!insertedOption) continue;

    const choices = option.type === "user" ? [] : option.choices
      .filter((choice) => choice.name.trim() && choice.value.trim())
      .slice(0, 25);
    const insertedChoices = choices.length
      ? await db
          .insert(commandOptionChoicesTable)
          .values(
            choices.map((choice, index) => ({
              optionId: insertedOption.id,
              sortOrder: choice.sortOrder ?? index,
              name: choice.name.trim(),
              value: choice.value.trim(),
              replyType: choice.replyType ?? "text",
              replyText: choice.replyText ?? null,
              embedTitle: choice.embedTitle ?? null,
              embedDescription: choice.embedDescription ?? null,
              embedColor: choice.embedColor ?? null,
              embedImageUrl: choice.embedImageUrl ?? null,
              embedThumbnailUrl: choice.embedThumbnailUrl ?? null,
              ephemeral: choice.ephemeral ?? true,
              cooldownSeconds: Math.max(0, choice.cooldownSeconds ?? 0),
              allowSequence: choice.allowSequence ?? true,
              msg2Text: choice.msg2Text ?? null,
              msg2DelaySeconds: choice.msg2DelaySeconds ?? 0,
              msg2ReplyType: choice.msg2ReplyType ?? "text",
              msg2EmbedTitle: choice.msg2EmbedTitle ?? null,
              msg2EmbedDescription: choice.msg2EmbedDescription ?? null,
              msg2EmbedColor: choice.msg2EmbedColor ?? null,
              msg2EmbedImageUrl: choice.msg2EmbedImageUrl ?? null,
              msg2EmbedThumbnailUrl: choice.msg2EmbedThumbnailUrl ?? null,
              msg3Text: choice.msg3Text ?? null,
              msg3DelaySeconds: choice.msg3DelaySeconds ?? 0,
              msg3ReplyType: choice.msg3ReplyType ?? "text",
              msg3EmbedTitle: choice.msg3EmbedTitle ?? null,
              msg3EmbedDescription: choice.msg3EmbedDescription ?? null,
              msg3EmbedColor: choice.msg3EmbedColor ?? null,
              msg3EmbedImageUrl: choice.msg3EmbedImageUrl ?? null,
              msg3EmbedThumbnailUrl: choice.msg3EmbedThumbnailUrl ?? null,
            })),
          )
          .returning()
      : [];
    const choiceButtons = choices.length
      ? await Promise.all(insertedChoices.map(async (insertedChoice, index) => {
          const inputButtons = choices[index]?.buttons ?? [];
          if (!inputButtons.length) return [];
          return db.insert(commandOptionButtonsTable).values(
            inputButtons.filter((button) => button.label.trim()).slice(0, 5).map((button, buttonIndex) => ({
              choiceId: insertedChoice.id,
              sortOrder: button.sortOrder ?? buttonIndex,
              label: button.label.trim(),
              style: button.style ?? "primary",
              customId: `optbtn_${randomUUID().replace(/-/g, "").slice(0, 20)}`,
              replyType: button.replyType ?? "text",
              replyText: button.replyText ?? null,
              embedTitle: button.embedTitle ?? null,
              embedDescription: button.embedDescription ?? null,
              embedColor: button.embedColor ?? null,
              embedImageUrl: button.embedImageUrl ?? null,
              embedThumbnailUrl: button.embedThumbnailUrl ?? null,
              ephemeral: button.ephemeral ?? true,
              cooldownSeconds: Math.max(0, button.cooldownSeconds ?? 0),
            })),
          ).returning();
        })).then((arrays) => arrays.flat())
      : [];
    const buttonMap = new Map<number, CommandOptionButton[]>();
    for (const button of choiceButtons) {
      const arr = buttonMap.get(button.choiceId) ?? [];
      arr.push(button);
      buttonMap.set(button.choiceId, arr);
    }
    result.push({
      ...insertedOption,
      choices: insertedChoices.map((choice) => ({ ...choice, buttons: buttonMap.get(choice.id) ?? [] })),
    });
  }
  return result;
}

export async function createCommand(data: CommandInputData): Promise<CommandWithButtons> {
  const rows = await db
    .insert(botCommandsTable)
    .values({
      name: data.name,
      description: data.description,
      prerequisiteCommandName: data.prerequisiteCommandName?.trim() || null,
      replyType: data.replyType,
      replyText: data.replyText ?? null,
      embedTitle: data.embedTitle ?? null,
      embedDescription: data.embedDescription ?? null,
      embedColor: data.embedColor ?? null,
      embedImageUrl: data.embedImageUrl ?? null,
      embedThumbnailUrl: data.embedThumbnailUrl ?? null,
      cooldownSeconds: data.cooldownSeconds,
      msg2Text: data.msg2Text ?? null,
      msg2DelaySeconds: data.msg2DelaySeconds ?? 0,
      msg2ReplyType: data.msg2ReplyType ?? "text",
      msg2EmbedTitle: data.msg2EmbedTitle ?? null,
      msg2EmbedDescription: data.msg2EmbedDescription ?? null,
      msg2EmbedColor: data.msg2EmbedColor ?? null,
      msg2EmbedImageUrl: data.msg2EmbedImageUrl ?? null,
      msg2EmbedThumbnailUrl: data.msg2EmbedThumbnailUrl ?? null,
      msg3Text: data.msg3Text ?? null,
      msg3DelaySeconds: data.msg3DelaySeconds ?? 0,
      msg3ReplyType: data.msg3ReplyType ?? "text",
      msg3EmbedTitle: data.msg3EmbedTitle ?? null,
      msg3EmbedDescription: data.msg3EmbedDescription ?? null,
      msg3EmbedColor: data.msg3EmbedColor ?? null,
      msg3EmbedImageUrl: data.msg3EmbedImageUrl ?? null,
      msg3EmbedThumbnailUrl: data.msg3EmbedThumbnailUrl ?? null,
      altText: data.altText ?? null,
      altReplyType: data.altReplyType ?? "text",
      altEmbedTitle: data.altEmbedTitle ?? null,
      altEmbedDescription: data.altEmbedDescription ?? null,
      altEmbedColor: data.altEmbedColor ?? null,
      altEmbedImageUrl: data.altEmbedImageUrl ?? null,
      altEmbedThumbnailUrl: data.altEmbedThumbnailUrl ?? null,
      altProbability: Math.min(100, Math.max(0, data.altProbability ?? 0)),
    })
    .returning();
  const cmd = rows[0]!;
  const buttons = await upsertButtons(cmd.id, data.buttons ?? []);
  const selectMenus = await upsertMenus(cmd.id, data.selectMenus ?? []);
  const options = await upsertSlashOptions(cmd.id, data.options ?? []);
  return { ...cmd, buttons, selectMenus, options };
}

export async function updateCommand(
  id: number,
  data: Partial<CommandInputData>
): Promise<CommandWithButtons | undefined> {
  const rows = await db
    .update(botCommandsTable)
    .set({
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.description !== undefined ? { description: data.description } : {}),
      ...(data.prerequisiteCommandName !== undefined
        ? { prerequisiteCommandName: data.prerequisiteCommandName.trim() || null }
        : {}),
      ...(data.replyType !== undefined ? { replyType: data.replyType } : {}),
      ...(data.replyText !== undefined ? { replyText: data.replyText || null } : {}),
      ...(data.embedTitle !== undefined ? { embedTitle: data.embedTitle || null } : {}),
      ...(data.embedDescription !== undefined ? { embedDescription: data.embedDescription || null } : {}),
      ...(data.embedColor !== undefined ? { embedColor: data.embedColor || null } : {}),
      ...(data.embedImageUrl !== undefined ? { embedImageUrl: data.embedImageUrl || null } : {}),
      ...(data.embedThumbnailUrl !== undefined ? { embedThumbnailUrl: data.embedThumbnailUrl || null } : {}),
      ...(data.cooldownSeconds !== undefined ? { cooldownSeconds: data.cooldownSeconds } : {}),
      ...(data.msg2Text !== undefined ? { msg2Text: data.msg2Text || null } : {}),
      ...(data.msg2DelaySeconds !== undefined ? { msg2DelaySeconds: data.msg2DelaySeconds } : {}),
      ...(data.msg2ReplyType !== undefined ? { msg2ReplyType: data.msg2ReplyType } : {}),
      ...(data.msg2EmbedTitle !== undefined ? { msg2EmbedTitle: data.msg2EmbedTitle || null } : {}),
      ...(data.msg2EmbedDescription !== undefined ? { msg2EmbedDescription: data.msg2EmbedDescription || null } : {}),
      ...(data.msg2EmbedColor !== undefined ? { msg2EmbedColor: data.msg2EmbedColor || null } : {}),
      ...(data.msg2EmbedImageUrl !== undefined ? { msg2EmbedImageUrl: data.msg2EmbedImageUrl || null } : {}),
      ...(data.msg2EmbedThumbnailUrl !== undefined ? { msg2EmbedThumbnailUrl: data.msg2EmbedThumbnailUrl || null } : {}),
      ...(data.msg3Text !== undefined ? { msg3Text: data.msg3Text || null } : {}),
      ...(data.msg3DelaySeconds !== undefined ? { msg3DelaySeconds: data.msg3DelaySeconds } : {}),
      ...(data.msg3ReplyType !== undefined ? { msg3ReplyType: data.msg3ReplyType } : {}),
      ...(data.msg3EmbedTitle !== undefined ? { msg3EmbedTitle: data.msg3EmbedTitle || null } : {}),
      ...(data.msg3EmbedDescription !== undefined ? { msg3EmbedDescription: data.msg3EmbedDescription || null } : {}),
      ...(data.msg3EmbedColor !== undefined ? { msg3EmbedColor: data.msg3EmbedColor || null } : {}),
      ...(data.msg3EmbedImageUrl !== undefined ? { msg3EmbedImageUrl: data.msg3EmbedImageUrl || null } : {}),
      ...(data.msg3EmbedThumbnailUrl !== undefined ? { msg3EmbedThumbnailUrl: data.msg3EmbedThumbnailUrl || null } : {}),
      ...(data.altText !== undefined ? { altText: data.altText || null } : {}),
      ...(data.altReplyType !== undefined ? { altReplyType: data.altReplyType } : {}),
      ...(data.altEmbedTitle !== undefined ? { altEmbedTitle: data.altEmbedTitle || null } : {}),
      ...(data.altEmbedDescription !== undefined ? { altEmbedDescription: data.altEmbedDescription || null } : {}),
      ...(data.altEmbedColor !== undefined ? { altEmbedColor: data.altEmbedColor || null } : {}),
      ...(data.altEmbedImageUrl !== undefined ? { altEmbedImageUrl: data.altEmbedImageUrl || null } : {}),
      ...(data.altEmbedThumbnailUrl !== undefined ? { altEmbedThumbnailUrl: data.altEmbedThumbnailUrl || null } : {}),
      ...(data.altProbability !== undefined ? { altProbability: Math.min(100, Math.max(0, data.altProbability)) } : {}),
    })
    .where(eq(botCommandsTable.id, id))
    .returning();
  const cmd = rows[0];
  if (!cmd) return undefined;

  const buttons = data.buttons !== undefined
    ? await upsertButtons(id, data.buttons)
    : await db.select().from(commandButtonsTable).where(eq(commandButtonsTable.commandId, id))
        .orderBy(commandButtonsTable.messageIndex, commandButtonsTable.sortOrder);

  const selectMenus = data.selectMenus !== undefined
    ? await upsertMenus(id, data.selectMenus)
    : await (async () => {
        const menus = await db.select().from(commandSelectMenusTable)
          .where(eq(commandSelectMenusTable.commandId, id))
          .orderBy(commandSelectMenusTable.messageIndex);
        const result: SelectMenuWithOptions[] = [];
        for (const menu of menus) {
          const options = await db.select().from(commandSelectOptionsTable)
            .where(eq(commandSelectOptionsTable.menuId, menu.id))
            .orderBy(commandSelectOptionsTable.sortOrder);
          result.push({ ...menu, options });
        }
        return result;
      })();

  const options = data.options !== undefined
    ? await upsertSlashOptions(id, data.options)
    : await (async () => {
        const rows = await db
          .select()
          .from(commandOptionsTable)
          .where(eq(commandOptionsTable.commandId, id))
          .orderBy(commandOptionsTable.sortOrder);
        const choices = rows.length
          ? await Promise.all(
              rows.map((option) =>
                db
                  .select()
                  .from(commandOptionChoicesTable)
                  .where(eq(commandOptionChoicesTable.optionId, option.id))
                  .orderBy(commandOptionChoicesTable.sortOrder),
              ),
            ).then((arrays) => arrays.flat())
          : [];
        const choiceIds = choices.map((choice) => choice.id);
        const choiceButtons = choiceIds.length
          ? await db
              .select()
              .from(commandOptionButtonsTable)
              .where(inArray(commandOptionButtonsTable.choiceId, choiceIds))
              .orderBy(commandOptionButtonsTable.choiceId, commandOptionButtonsTable.sortOrder)
          : [];
        const choiceButtonMap = new Map<number, CommandOptionButton[]>();
        for (const button of choiceButtons) {
          const arr = choiceButtonMap.get(button.choiceId) ?? [];
          arr.push(button);
          choiceButtonMap.set(button.choiceId, arr);
        }
        const choiceMap = new Map<number, SlashChoiceWithButtons[]>();
        for (const choice of choices) {
          const arr = choiceMap.get(choice.optionId) ?? [];
          arr.push({ ...choice, buttons: choiceButtonMap.get(choice.id) ?? [] });
          choiceMap.set(choice.optionId, arr);
        }
        return rows.map((option) => ({ ...option, choices: choiceMap.get(option.id) ?? [] }));
      })();

  return { ...cmd, buttons, selectMenus, options };
}

export async function deleteCommand(id: number): Promise<boolean> {
  const rows = await db.delete(botCommandsTable).where(eq(botCommandsTable.id, id)).returning();
  return rows.length > 0;
}

export async function getRemainingCooldownSeconds(
  commandName: string,
  userId: string,
  cooldownSeconds: number
): Promise<number> {
  if (cooldownSeconds <= 0) return 0;

  const rows = await db
    .select()
    .from(commandCooldownsTable)
    .where(
      and(
        eq(commandCooldownsTable.commandName, commandName),
        eq(commandCooldownsTable.userId, userId)
      )
    )
    .orderBy(desc(commandCooldownsTable.usedAt))
    .limit(1);

  const last = rows[0];
  if (!last) return 0;

  const elapsedMs = Date.now() - last.usedAt.getTime();
  const remainingMs = cooldownSeconds * 1000 - elapsedMs;
  return remainingMs > 0 ? Math.ceil(remainingMs / 1000) : 0;
}

export async function recordCommandUsage(commandName: string, userId: string): Promise<void> {
  await db.insert(commandCooldownsTable).values({ commandName, userId });
}

export async function getPrerequisiteRemainingSeconds(
  commandName: string,
  userId: string,
  windowSeconds = 3600,
): Promise<number> {
  const rows = await db
    .select()
    .from(commandCooldownsTable)
    .where(
      and(
        eq(commandCooldownsTable.commandName, commandName),
        eq(commandCooldownsTable.userId, userId),
      ),
    )
    .orderBy(desc(commandCooldownsTable.usedAt))
    .limit(1);

  const last = rows[0];
  if (!last) return 0;
  const remainingMs = windowSeconds * 1000 - (Date.now() - last.usedAt.getTime());
  return remainingMs > 0 ? Math.ceil(remainingMs / 1000) : 0;
}

/**
 * Prevents a command from being re-executed to obtain fresh components while
 * one of the components from the previous execution is still on cooldown.
 * Component cooldowns are stored in separate tables, so this check has to
 * inspect every component configured for the command.
 */
export async function getCommandComponentCooldownRemaining(
  command: CommandWithButtons,
  userId: string,
): Promise<number> {
  const remaining = await Promise.all([
    ...command.buttons
      .filter((button) => button.cooldownSeconds > 0)
      .map((button) => getButtonRemainingCooldown(button.customId, userId, button.cooldownSeconds)),
    ...command.selectMenus.flatMap((menu) =>
      menu.options
        .filter((option) => option.cooldownSeconds > 0)
        .map((option) => getSelectOptionRemainingCooldown(option.value, userId, option.cooldownSeconds)),
    ),
    ...command.options.flatMap((option) =>
      option.choices.flatMap((choice) =>
        choice.buttons
          .filter((button) => button.cooldownSeconds > 0)
          .map((button) => getButtonRemainingCooldown(button.customId, userId, button.cooldownSeconds)),
      ),
    ),
  ]);

  return Math.max(0, ...remaining);
}

// ── Button cooldowns ─────────────────────────────────────────────────────────

export async function getButtonRemainingCooldown(
  customId: string,
  userId: string,
  cooldownSeconds: number
): Promise<number> {
  if (cooldownSeconds <= 0) return 0;

  const rows = await db
    .select()
    .from(buttonCooldownsTable)
    .where(
      and(
        eq(buttonCooldownsTable.customId, customId),
        eq(buttonCooldownsTable.userId, userId)
      )
    )
    .orderBy(desc(buttonCooldownsTable.usedAt))
    .limit(1);

  const last = rows[0];
  if (!last) return 0;

  const elapsedMs = Date.now() - last.usedAt.getTime();
  const remainingMs = cooldownSeconds * 1000 - elapsedMs;
  return remainingMs > 0 ? Math.ceil(remainingMs / 1000) : 0;
}

export async function recordButtonUsage(customId: string, userId: string): Promise<void> {
  await db.insert(buttonCooldownsTable).values({ customId, userId });
}

// ── Select menu cooldowns ─────────────────────────────────────────────────────

export async function getSelectOptionRemainingCooldown(
  optionValue: string,
  userId: string,
  cooldownSeconds: number
): Promise<number> {
  if (cooldownSeconds <= 0) return 0;

  const rows = await db
    .select()
    .from(selectCooldownsTable)
    .where(
      and(
        eq(selectCooldownsTable.optionValue, optionValue),
        eq(selectCooldownsTable.userId, userId)
      )
    )
    .orderBy(desc(selectCooldownsTable.usedAt))
    .limit(1);

  const last = rows[0];
  if (!last) return 0;

  const elapsedMs = Date.now() - last.usedAt.getTime();
  const remainingMs = cooldownSeconds * 1000 - elapsedMs;
  return remainingMs > 0 ? Math.ceil(remainingMs / 1000) : 0;
}

export async function recordSelectOptionUsage(optionValue: string, userId: string): Promise<void> {
  await db.insert(selectCooldownsTable).values({ optionValue, userId });
}
