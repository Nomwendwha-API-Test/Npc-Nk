import {
  SlashCommandBuilder,
  ApplicationIntegrationType,
  InteractionContextType,
} from "discord.js";
import { listCommands } from "./commandsRepo";

const GLOBAL_INTEGRATION_TYPES = [
  ApplicationIntegrationType.GuildInstall,
  ApplicationIntegrationType.UserInstall,
];

const GLOBAL_CONTEXTS = [
  InteractionContextType.Guild,
  InteractionContextType.BotDM,
  InteractionContextType.PrivateChannel,
];

export async function getCommandsJson() {
  const rows = await listCommands();
  return rows.map((cmd) =>
    (() => {
      const builder = new SlashCommandBuilder()
      .setName(cmd.name)
      .setDescription(cmd.description)
      .setIntegrationTypes(GLOBAL_INTEGRATION_TYPES)
      .setContexts(GLOBAL_CONTEXTS);

      for (const option of cmd.options.slice(0, 25)) {
        if (option.type === "user") {
          builder.addUserOption((input) =>
            input
              .setName(option.name)
              .setDescription(option.description)
              .setRequired(option.required),
          );
        } else {
          builder.addStringOption((input) => {
            input
              .setName(option.name)
              .setDescription(option.description)
              .setRequired(option.required);
            if (option.choices.length > 0) {
              input.addChoices(
                ...option.choices.slice(0, 25).map((choice) => ({
                  name: choice.name,
                  value: choice.value,
                })),
              );
            }
            return input;
          });
        }
      }

      return builder.toJSON();
    })()
  );
}
