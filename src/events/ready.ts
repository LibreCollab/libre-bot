import { Events, ActivityType } from "discord.js";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Event } from "../types/index.js";
import appConfig from "../config.js";
import { loadCommands } from "../utils/commandLoader.js";
import { checkHetznerAuction } from "../tasks/hetznerAuctionTask.js";
import { checkLeetCodeDaily } from "../tasks/leetcodeDailyTask.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const event: Event<typeof Events.ClientReady> = {
  name: Events.ClientReady,
  once: true,

  async execute(readyClient) {
    const commandsPath = path.join(__dirname, "../commands");
    const commands = await loadCommands(commandsPath);
    for (const command of commands) {
      readyClient.commands.set(command.data.name, command);
      console.log(`[INFO] Registered command: ${command.data.name}`);
    }

    console.log(`[INFO] Ready! Logged in as ${readyClient.user.tag}`);
    console.log(
      `[INFO] libreBot is on ${readyClient.guilds.cache.size} server(s). ` +
        `Invite: https://discord.com/oauth2/authorize` +
        `?client_id=${appConfig.clientId}&scope=bot%20applications.commands&permissions=8`
    );

    readyClient.user.setPresence({
      activities: [{ name: "Hetzner auctions", type: ActivityType.Watching }],
      status: "online",
    });

    console.log("[INFO] Starting Hetzner auction check task...");
    try {
      await checkHetznerAuction(readyClient);
      readyClient.intervals.push(
        setInterval(() => void checkHetznerAuction(readyClient), 31 * 60 * 1_000)
      );
      console.log("[INFO] Hetzner auction check task scheduled.");
    } catch (error) {
      console.error("[ERROR] Failed to start Hetzner auction task:", error);
    }

    console.log("[INFO] Starting LeetCode daily problem check task...");
    try {
      await checkLeetCodeDaily(readyClient);
      readyClient.intervals.push(
        setInterval(() => void checkLeetCodeDaily(readyClient), 30 * 60 * 1_000)
      );
      console.log("[INFO] LeetCode daily problem check task scheduled.");
    } catch (error) {
      console.error("[ERROR] Failed to start LeetCode daily task:", error);
    }
  },
};

export default event;
