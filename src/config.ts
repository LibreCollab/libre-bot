import dotenv from "dotenv";

dotenv.config();

export interface AppConfig {
  readonly discordToken: string;
  readonly clientId: string;
  readonly guildId: string | undefined;
  readonly mongodbURI: string;
  readonly hetznerNotificationsChannelId: string;
  readonly leetcodeDailyRoleId: string;
  readonly leetcodeNotificationsChannelId: string;
  readonly leetcodeStateCollectionName: string;
  readonly dbName: string;
  readonly hetznerCollectionName: string;
}

const config: AppConfig = {
  discordToken: process.env["DISCORD_TOKEN"] ?? "",
  clientId: process.env["CLIENT_ID"] ?? "",
  guildId: process.env["GUILD_ID"],
  mongodbURI: process.env["MONGODB_URI"] ?? "",
  hetznerNotificationsChannelId:
    process.env["HETZNER_NOTIFICATIONS_CHANNEL_ID"] ?? "",
  leetcodeDailyRoleId: process.env["LEETCODE_DAILY_ROLE_ID"] ?? "",
  leetcodeNotificationsChannelId:
    process.env["LEETCODE_NOTIFICATIONS_CHANNEL_ID"] ?? "",
  leetcodeStateCollectionName: "leetcode_state",
  dbName: "hetzner_alerts_db",
  hetznerCollectionName: "user_configs",
};

interface RequiredConfigEntry {
  envVar: string;
  message: string;
}

const requiredConfigs: RequiredConfigEntry[] = [
  { envVar: "DISCORD_TOKEN", message: "Error: DISCORD_TOKEN is missing." },
  { envVar: "CLIENT_ID", message: "Error: CLIENT_ID is missing." },
  { envVar: "MONGODB_URI", message: "Error: MONGODB_URI is missing." },
  // {
  //   envVar: "HETZNER_NOTIFICATIONS_CHANNEL_ID",
  //   message: "Error: HETZNER_NOTIFICATIONS_CHANNEL_ID is missing.",
  // },
  // {
  //   envVar: "LEETCODE_DAILY_ROLE_ID",
  //   message: "Error: LEETCODE_DAILY_ROLE_ID is missing.",
  // },
  // {
  //   envVar: "LEETCODE_NOTIFICATIONS_CHANNEL_ID",
  //   message: "Error: LEETCODE_NOTIFICATIONS_CHANNEL_ID is missing.",
  // },
];

let hasMissingConfig = false;
for (const { envVar, message } of requiredConfigs) {
  if (!process.env[envVar]) {
    console.error(`${message} Please set ${envVar} in your .env file.`);
    hasMissingConfig = true;
  }
}

if (hasMissingConfig) {
  console.error("Exiting due to missing critical configuration(s).");
  process.exit(1);
}

export default Object.freeze(config);
