import {
	SlashCommandBuilder,
	EmbedBuilder,
	InteractionContextType,
} from "discord.js";
import type { Command, HetznerConfig } from "../types/index.js";
import appConfig from "../config.js";

const buildSummaryTitle = (config: HetznerConfig): string => {
	const parts: string[] = [];
	const currency = config.currency ?? "EUR";
	if (config.price && config.price > 0)
		parts.push(`≤${config.price} ${currency}`);
	if (config.location && config.location !== "All")
		parts.push(config.location);
	if (config.cpu && config.cpu !== "Any") parts.push(config.cpu);
	if (config.ram_size && config.ram_size > 0)
		parts.push(`${config.ram_size}GB RAM`);
	if (config.hdd_type && config.hdd_type !== "Any")
		parts.push(config.hdd_type);
	return parts.length > 0 ? parts.join(", ") : "Any server";
};

const command: Command = {
	data: new SlashCommandBuilder()
		.setName("hetzner_list")
		.setDescription(
			"Lists all of your active Hetzner auction alert configurations.",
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
			const configs = await hetznerCollection
				.find({ user_id: interaction.user.id })
				.sort({ timestamp: 1 })
				.toArray();

			if (configs.length === 0) {
				return interaction.editReply({
					embeds: [
						new EmbedBuilder()
							.setTitle("ℹ️ No Active Configurations")
							.setDescription(
								"You have no active Hetzner auction alert configurations.\nUse `/hetzner` to set one up!",
							)
							.setColor(0x5865f2),
					],
				});
			}

			const embed = new EmbedBuilder()
				.setTitle(`🔔 Your Hetzner Alerts (${configs.length}/10)`)
				.setColor(0xd50000)
				.setFooter({
					text: "Configs expire 90 days after creation • Use /hetzner_remove to delete one",
				});

			for (const [index, config] of configs.entries()) {
				const currency = config.currency ?? "EUR";
				const lines: string[] = [];

				if (config.price && config.price > 0) {
					let priceStr = `**Price:** ≤${config.price} ${currency}`;
					if (config.vat_percentage && config.vat_percentage > 0)
						priceStr += ` (incl. ${config.vat_percentage}% VAT)`;
					lines.push(priceStr);
				} else {
					lines.push("**Price:** Any");
				}

				lines.push(`**Location:** ${config.location ?? "All"}`);
				lines.push(`**CPU:** ${config.cpu ?? "Any"}`);

				let ramStr =
					config.ram_size && config.ram_size > 0
						? `${config.ram_size}GB+`
						: "Any";
				if (config.ram_ecc) ramStr += " (ECC required)";
				lines.push(`**RAM:** ${ramStr}`);

				const driveParts: string[] = [];
				if (config.hdd_type && config.hdd_type !== "Any")
					driveParts.push(config.hdd_type);
				if (config.hdd_size && config.hdd_size > 0)
					driveParts.push(`≥${config.hdd_size}GB`);
				if (config.hdd_count && config.hdd_count > 0)
					driveParts.push(`${config.hdd_count}+ drives`);
				lines.push(
					`**Drives:** ${driveParts.length > 0 ? driveParts.join(", ") : "Any"}`,
				);

				if (config.timestamp) {
					const expiresTs = config.timestamp + 90 * 24 * 60 * 60;
					lines.push(`**Expires:** <t:${expiresTs}:R>`);
				}

				embed.addFields({
					name: `#${index + 1} — ${buildSummaryTitle(config)}`,
					value: lines.join("\n"),
					inline: false,
				});
			}

			return interaction.editReply({ embeds: [embed] });
		} catch (error) {
			console.error("[HetznerList] Error fetching configs:", error);
			return interaction.editReply({
				content:
					":x: There was an error fetching your configurations. Please try again.",
			});
		}
	},
};

export default command;
