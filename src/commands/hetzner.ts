import {
	SlashCommandBuilder,
	EmbedBuilder,
	PermissionFlagsBits,
	InteractionContextType,
} from "discord.js";
import type { Command, HetznerConfig } from "../types/index.js";
import appConfig from "../config.js";

const userCooldowns = new Map<string, number>();
const COOLDOWN_SECONDS = 5;

const command: Command = {
	data: new SlashCommandBuilder()
		.setName("hetzner")
		.setDescription(
			"Set requirements for Hetzner server auction notifications.",
		)
		.setContexts(InteractionContextType.Guild)
		.setDefaultMemberPermissions(PermissionFlagsBits.SendMessages)
		.addIntegerOption((option) =>
			option
				.setName("price")
				.setDescription(
					"Maximum price (e.g., 50). Default: 0 (any price)",
				)
				.setMinValue(0)
				.setMaxValue(1000)
				.setRequired(false),
		)
		.addIntegerOption((option) =>
			option
				.setName("vat_percentage")
				.setDescription("VAT percentage (0-100). Default: 0")
				.setMinValue(0)
				.setMaxValue(100)
				.setRequired(false),
		)
		.addStringOption((option) =>
			option
				.setName("currency")
				.setDescription("Currency for the price. Default: EUR")
				.addChoices(
					{ name: "EUR", value: "EUR" },
					{ name: "USD", value: "USD" },
				)
				.setRequired(false),
		)
		.addStringOption((option) =>
			option
				.setName("location")
				.setDescription("Server location. Default: All Datacenters")
				.addChoices(
					{ name: "All Datacenters", value: "All" },
					{ name: "Nuremberg (NBG)", value: "NBG" },
					{ name: "Falkenstein (FSN)", value: "FSN" },
					{ name: "Helsinki (HEL)", value: "HEL" },
				)
				.setRequired(false),
		)
		.addStringOption((option) =>
			option
				.setName("cpu_type")
				.setDescription("CPU type. Default: Any")
				.addChoices(
					{ name: "Any", value: "Any" },
					{ name: "AMD", value: "AMD" },
					{ name: "Intel", value: "Intel" },
				)
				.setRequired(false),
		)
		.addIntegerOption((option) =>
			option
				.setName("ram_size")
				.setDescription(
					"Minimum RAM in GB (e.g., 32). Default: 0 (any)",
				)
				.setMinValue(0)
				.setMaxValue(1024)
				.setRequired(false),
		)
		.addBooleanOption((option) =>
			option
				.setName("ram_ecc")
				.setDescription("Does RAM need to be ECC? Default: false (any)")
				.setRequired(false),
		)
		.addIntegerOption((option) =>
			option
				.setName("drive_size")
				.setDescription(
					"Minimum size of the largest drive in GB (e.g., 256). Default: 0 (any)",
				)
				.setMinValue(0)
				.setMaxValue(30_000)
				.setRequired(false),
		)
		.addIntegerOption((option) =>
			option
				.setName("drive_count")
				.setDescription(
					"Minimum number of drives (e.g., 1). Default: 0 (any)",
				)
				.setMinValue(0)
				.setMaxValue(16)
				.setRequired(false),
		)
		.addStringOption((option) =>
			option
				.setName("drive_type")
				.setDescription("Specific drive type required. Default: Any")
				.addChoices(
					{ name: "Any", value: "Any" },
					{ name: "NVMe", value: "NVMe" },
					{ name: "SATA SSD", value: "SATA" },
					{ name: "HDD", value: "HDD" },
				)
				.setRequired(false),
		),

	async execute(interaction) {
		if (!interaction.client.db) {
			return interaction.reply({
				content:
					"Database connection is not available. Please try again later.",
				ephemeral: true,
			});
		}

		const now = Date.now();
		const userId = interaction.user.id;
		const cooldownExpiry = userCooldowns.get(userId);
		if (cooldownExpiry !== undefined && now < cooldownExpiry) {
			const timeLeft = Math.ceil((cooldownExpiry - now) / 1_000);
			return interaction.reply({
				content: `Please wait ${timeLeft} more second(s) before using this command again.`,
				ephemeral: true,
			});
		}
		userCooldowns.set(userId, now + COOLDOWN_SECONDS * 1_000);
		setTimeout(
			() => userCooldowns.delete(userId),
			COOLDOWN_SECONDS * 1_000,
		);

		await interaction.deferReply({ ephemeral: true });

		const hetznerCollection =
			interaction.client.db.collection<HetznerConfig>(
				appConfig.hetznerCollectionName,
			);

		const userConfigCount = await hetznerCollection.countDocuments({
			user_id: userId,
		});
		if (userConfigCount >= 10) {
			return interaction.editReply({
				content:
					":x: You already have 10 active Hetzner alert configurations.",
			});
		}

		const currency = interaction.options.getString("currency") as
			| "EUR"
			| "USD"
			| null;
		const price = interaction.options.getInteger("price");
		const vatPercentage = interaction.options.getInteger("vat_percentage");
		const location = interaction.options.getString("location");
		const cpuType = interaction.options.getString("cpu_type");
		const ramSize = interaction.options.getInteger("ram_size");
		const ramEcc = interaction.options.getBoolean("ram_ecc");
		const driveSize = interaction.options.getInteger("drive_size");
		const driveCount = interaction.options.getInteger("drive_count");
		const driveType = interaction.options.getString("drive_type");

		const configData: Omit<HetznerConfig, "_id"> = {
			user_id: userId,
			guild_id: interaction.guildId ?? "",
			timestamp: Math.floor(Date.now() / 1_000),
		};

		if (currency !== null && currency !== "EUR")
			configData.currency = currency;
		if (price !== null && price > 0) configData.price = price;
		if (vatPercentage !== null && vatPercentage > 0)
			configData.vat_percentage = vatPercentage;
		if (location !== null && location !== "All")
			configData.location = location;
		if (cpuType !== null && cpuType !== "Any") configData.cpu = cpuType;
		if (ramSize !== null && ramSize > 0) configData.ram_size = ramSize;
		if (ramEcc) configData.ram_ecc = ramEcc;
		if (driveSize !== null && driveSize > 0)
			configData.hdd_size = driveSize;
		if (driveCount !== null && driveCount > 0)
			configData.hdd_count = driveCount;
		if (driveType !== null && driveType !== "Any")
			configData.hdd_type = driveType;

		try {
			await hetznerCollection.insertOne(configData);

			const embed = new EmbedBuilder()
				.setTitle("✅ Hetzner Alert Configured!")
				.setColor(0x00ff00)
				.setDescription(
					"I will notify you when a server matching your criteria is found in the Hetzner Server Auction.",
				)
				.setFooter({
					text: "Configs are valid for 90 days. Max 10 configs per user.",
				});

			let reqSummary = "";
			const displayCurrency = configData.currency ?? "EUR";

			if (configData.price && configData.price > 0) {
				reqSummary += `> Max Price: ${configData.price} ${displayCurrency}`;
				if (
					configData.vat_percentage &&
					configData.vat_percentage > 0
				) {
					reqSummary += ` (incl. ${configData.vat_percentage}% VAT)`;
				}
				reqSummary += "\n";
			}
			if (configData.location)
				reqSummary += `> Location: ${configData.location}\n`;
			if (configData.cpu) reqSummary += `> CPU: ${configData.cpu}\n`;
			if (configData.ram_size && configData.ram_size > 0)
				reqSummary += `> Min RAM: ${configData.ram_size}GB\n`;
			if (configData.ram_ecc) reqSummary += `> RAM must be ECC\n`;
			if (configData.hdd_size && configData.hdd_size > 0)
				reqSummary += `> Min Drive Size: ${configData.hdd_size}GB\n`;
			if (configData.hdd_count && configData.hdd_count > 0)
				reqSummary += `> Min Drive Count: ${configData.hdd_count}\n`;
			if (configData.hdd_type)
				reqSummary += `> Drive Type: ${configData.hdd_type}\n`;

			embed.addFields({
				name: "Your Criteria",
				value: reqSummary || "Any server (no specific criteria set).",
			});

			return interaction.editReply({ embeds: [embed] });
		} catch (error) {
			console.error("[HetznerCmd] Error saving config to DB:", error);
			return interaction.editReply({
				content:
					":x: There was an error saving your configuration. Please try again.",
			});
		}
	},
};

export default command;
