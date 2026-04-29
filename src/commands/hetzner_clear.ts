import { SlashCommandBuilder, EmbedBuilder, InteractionContextType } from "discord.js";
import type { Command, HetznerConfig } from "../types/index.js";
import appConfig from "../config.js";

const command: Command = {
	data: new SlashCommandBuilder()
		.setName("hetzner_clear")
		.setDescription(
			"Clears all of your active Hetzner auction alert configurations.",
		)
		.setContexts(InteractionContextType.Guild),

	async execute(interaction) {
		if (!interaction.client.db) {
			return interaction.reply({
				content:
					"Database connection is not available. Please try again later.",
				ephemeral: true,
			});
		}

		await interaction.deferReply({ ephemeral: true });

		const hetznerCollection =
			interaction.client.db.collection<HetznerConfig>(
				appConfig.hetznerCollectionName,
			);

		try {
			const result = await hetznerCollection.deleteMany({
				user_id: interaction.user.id,
			});

			const embed = new EmbedBuilder().setColor(0x00ff00);

			if (result.deletedCount > 0) {
				embed
					.setTitle("✅ Configurations Cleared!")
					.setDescription(
						`Successfully deleted ${result.deletedCount} of your Hetzner alert configuration(s).`,
					);
			} else {
				embed
					.setTitle("ℹ️ No Configurations Found")
					.setDescription(
						"You didn't have any active Hetzner alert configurations to clear.",
					);
			}

			return interaction.editReply({ embeds: [embed] });
		} catch (error) {
			console.error(
				"[HetznerClear] Error clearing configs from DB:",
				error,
			);
			return interaction.editReply({
				content:
					":x: There was an error trying to clear your configurations. Please try again.",
			});
		}
	},
};

export default command;
