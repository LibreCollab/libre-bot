import {
	SlashCommandBuilder,
	EmbedBuilder,
	InteractionContextType,
} from "discord.js";
import { ObjectId } from "mongodb";
import type { Command, HetznerConfig } from "../types/index.js";
import appConfig from "../config.js";

const buildAutocompleteSummary = (
	config: HetznerConfig,
	index: number,
): string => {
	const parts: string[] = [];
	const currency = config.currency ?? "EUR";
	if (config.price && config.price > 0)
		parts.push(`≤${config.price} ${currency}`);
	if (config.location && config.location !== "All")
		parts.push(config.location);
	if (config.cpu && config.cpu !== "Any") parts.push(config.cpu);
	if (config.ram_size && config.ram_size > 0) {
		let ram = `${config.ram_size}GB RAM`;
		if (config.ram_ecc) ram += " ECC";
		parts.push(ram);
	}
	if (config.hdd_type && config.hdd_type !== "Any")
		parts.push(config.hdd_type);
	if (config.hdd_size && config.hdd_size > 0)
		parts.push(`${config.hdd_size}GB drive`);
	const summary = parts.length > 0 ? parts.join(", ") : "Any server";
	return `#${index + 1} | ${summary}`.substring(0, 100);
};

const command: Command = {
	data: new SlashCommandBuilder()
		.setName("hetzner_remove")
		.setDescription(
			"Removes one of your active Hetzner auction alert configurations.",
		)
		.setContexts(InteractionContextType.Guild)

		.addStringOption((option) =>
			option
				.setName("config")
				.setDescription("The configuration to remove.")
				.setRequired(true)
				.setAutocomplete(true),
		),

	async autocomplete(interaction) {
		if (!interaction.client.db) return interaction.respond([]);

		try {
			const configs = await interaction.client.db
				.collection<HetznerConfig>(appConfig.hetznerCollectionName)
				.find({ user_id: interaction.user.id })
				.sort({ timestamp: 1 })
				.toArray();

			await interaction.respond(
				configs.map((config, index) => ({
					name: buildAutocompleteSummary(config, index),
					value: config._id?.toString() ?? "",
				})),
			);
		} catch (error) {
			console.error("[HetznerRemove] Autocomplete error:", error);
			await interaction.respond([]);
		}
	},

	async execute(interaction) {
		if (!interaction.client.db) {
			return interaction.reply({
				content:
					"Database connection is not available. Please try again later.",
				ephemeral: true,
			});
		}

		await interaction.deferReply({ ephemeral: true });

		const configIdStr = interaction.options.getString("config", true);
		const hetznerCollection =
			interaction.client.db.collection<HetznerConfig>(
				appConfig.hetznerCollectionName,
			);

		let objectId: ObjectId;
		try {
			objectId = new ObjectId(configIdStr);
		} catch {
			return interaction.editReply({
				content:
					":x: Invalid configuration selected. Please choose from the autocomplete list.",
			});
		}

		try {
			const config = await hetznerCollection.findOne({
				_id: objectId,
				user_id: interaction.user.id,
			});

			if (!config) {
				return interaction.editReply({
					content:
						":x: Configuration not found, or you don't have permission to remove it.",
				});
			}

			await hetznerCollection.deleteOne({ _id: objectId });

			const currency = config.currency ?? "EUR";
			const lines: string[] = [];

			if (config.price && config.price > 0) {
				let priceStr = `**Price:** ≤${config.price} ${currency}`;
				if (config.vat_percentage && config.vat_percentage > 0)
					priceStr += ` (incl. ${config.vat_percentage}% VAT)`;
				lines.push(priceStr);
			}
			if (config.location && config.location !== "All")
				lines.push(`**Location:** ${config.location}`);
			if (config.cpu && config.cpu !== "Any")
				lines.push(`**CPU:** ${config.cpu}`);
			if (config.ram_size && config.ram_size > 0) {
				let ramStr = `${config.ram_size}GB+`;
				if (config.ram_ecc) ramStr += " (ECC)";
				lines.push(`**RAM:** ${ramStr}`);
			}
			if (config.hdd_type && config.hdd_type !== "Any")
				lines.push(`**Drive Type:** ${config.hdd_type}`);
			if (config.hdd_size && config.hdd_size > 0)
				lines.push(`**Min Drive Size:** ${config.hdd_size}GB`);
			if (config.hdd_count && config.hdd_count > 0)
				lines.push(`**Min Drive Count:** ${config.hdd_count}`);

			const embed = new EmbedBuilder()
				.setTitle("✅ Configuration Removed")
				.setDescription("The following Hetzner alert has been deleted:")
				.setColor(0xff6b35)
				.addFields({
					name: "Removed Alert",
					value:
						lines.length > 0
							? lines.join("\n")
							: "Any server (no specific criteria)",
				});

			return interaction.editReply({ embeds: [embed] });
		} catch (error) {
			console.error("[HetznerRemove] Error removing config:", error);
			return interaction.editReply({
				content:
					":x: There was an error removing your configuration. Please try again.",
			});
		}
	},
};

export default command;
