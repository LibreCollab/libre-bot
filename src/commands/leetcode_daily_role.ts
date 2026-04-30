import {
	SlashCommandBuilder,
	EmbedBuilder,
	InteractionContextType,
} from "discord.js";
import type { Command } from "../types/index.js";
import appConfig from "../config.js";

const command: Command = {
	data: new SlashCommandBuilder()
		.setName("lock")
		.setDescription(
			"Manage your LeetCode daily problem notification status.",
		)
		.setContexts(InteractionContextType.Guild)

		.addStringOption((option) =>
			option
				.setName("action")
				.setDescription("Choose to opt-in or opt-out of notifications.")
				.setRequired(true)
				.addChoices(
					{ name: "Opt-in (Receive Notifications)", value: "in" },
					{ name: "Opt-out (Stop Notifications)", value: "out" },
				),
		),

	async execute(interaction) {
		if (!interaction.inCachedGuild()) {
			return interaction.reply({
				content: ":x: This command must be used in a server.",
				ephemeral: true,
			});
		}

		const action = interaction.options.getString("action", true);
		const roleId = appConfig.leetcodeDailyRoleId;
		const member = interaction.member; // GuildMember

		await interaction.deferReply({ ephemeral: true });

		let role;
		try {
			role = await interaction.guild?.roles.fetch(roleId);
		} catch (error) {
			console.error(
				`[LockCommand] Error fetching LeetCode role ID ${roleId}:`,
				error,
			);
			return interaction.editReply({
				content:
					":x: Could not find the configured LeetCode notification role on this server. Please contact an admin.",
			});
		}

		if (!role) {
			return interaction.editReply({
				content:
					":x: The configured LeetCode notification role does not exist on this server. Please contact an admin.",
			});
		}

		const roleName = role.name;
		const embed = new EmbedBuilder().setColor(0x0099ff);

		try {
			if (action === "in") {
				if (member.roles.cache.has(role.id)) {
					embed
						.setTitle("ℹ️ Already Subscribed")
						.setDescription(
							`You already have the "${roleName}" role for LeetCode daily notifications.`,
						);
				} else {
					await member.roles.add(role);
					embed
						.setTitle("✅ Subscribed!")
						.setColor(0x00ff00)
						.setDescription(
							`You've been given the "${roleName}" role and will now receive LeetCode daily problem notifications.`,
						);
				}
			} else {
				// action === "out"
				if (!member.roles.cache.has(role.id)) {
					embed
						.setTitle("ℹ️ Not Subscribed")
						.setDescription(
							`You don't have the "${roleName}" role for LeetCode daily notifications.`,
						);
				} else {
					await member.roles.remove(role);
					embed
						.setTitle("✅ Unsubscribed!")
						.setColor(0xffa500)
						.setDescription(
							`The "${roleName}" role has been removed. You will no longer receive LeetCode daily problem notifications.`,
						);
				}
			}

			return interaction.editReply({ embeds: [embed] });
		} catch (error) {
			console.error(
				`[LockCommand] Error managing role "${roleName}" for user ${interaction.user.tag}:`,
				error,
			);
			const verb = action === "in" ? "add you to" : "remove you from";
			return interaction.editReply({
				content:
					`:x: There was an error trying to ${verb} the "${roleName}" role. ` +
					"Please ensure I have 'Manage Roles' permissions and my role is higher than the target role.",
			});
		}
	},
};

export default command;
