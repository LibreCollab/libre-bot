import { Events, type RepliableInteraction } from "discord.js";
import type { Event } from "../types/index.js";

const replyWithError = async (
  interaction: RepliableInteraction,
  message = "There was an error while processing this interaction."
): Promise<void> => {
  const payload = { content: message, ephemeral: true } as const;
  try {
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp(payload);
    } else {
      await interaction.reply(payload);
    }
  } catch (err) {
    console.error("[InteractionCreate] Failed to send error reply:", err);
  }
};

const event: Event<typeof Events.InteractionCreate> = {
  name: Events.InteractionCreate,

  async execute(interaction) {
    const { client } = interaction;

    if (interaction.isAutocomplete()) {
      const command = client.commands.get(interaction.commandName);
      if (!command?.autocomplete) return;
      try {
        await command.autocomplete(interaction);
      } catch (error) {
        console.error(
          `[Autocomplete] Error in "${interaction.commandName}":`,
          error
        );
      }
      return;
    }

    if (interaction.isChatInputCommand()) {
      const command = client.commands.get(interaction.commandName);

      if (!command?.execute) {
        console.error(
          `[SlashCommand] No handler for "${interaction.commandName}".`
        );
        await replyWithError(
          interaction,
          `Unknown command: \`/${interaction.commandName}\``
        );
        return;
      }

      try {
        await command.execute(interaction);
      } catch (error) {
        console.error(
          `[SlashCommand] Error in "${interaction.commandName}":`,
          error
        );
        await replyWithError(interaction);
      }
      return;
    }

    if (interaction.isUserContextMenuCommand()) {
      const command = client.commands.get(interaction.commandName);
      if (!command?.userContextMenu) return;
      try {
        await command.userContextMenu(interaction);
      } catch (error) {
        console.error(
          `[UserContextMenu] Error in "${interaction.commandName}":`,
          error
        );
        await replyWithError(interaction);
      }
      return;
    }

    if (interaction.isMessageContextMenuCommand()) {
      const command = client.commands.get(interaction.commandName);
      if (!command?.messageContextMenu) return;
      try {
        await command.messageContextMenu(interaction);
      } catch (error) {
        console.error(
          `[MessageContextMenu] Error in "${interaction.commandName}":`,
          error
        );
        await replyWithError(interaction);
      }
      return;
    }
  },
};

export default event;
