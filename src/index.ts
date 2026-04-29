import { Client, GatewayIntentBits, Collection } from "discord.js";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MongoClient, ServerApiVersion } from "mongodb";
import axios from "axios";
import appConfig from "./config.js";
import { loadEvents } from "./utils/eventLoader.js";
import "./types/index.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const client = new Client({
  intents: [GatewayIntentBits.Guilds],
});

client.mongo = null;
client.db = null;
client.httpClient = axios.create({ timeout: 10_000 });
client.commands = new Collection();
client.intervals = [];

const main = async (): Promise<void> => {
  await loadEvents(client, path.join(__dirname, "events"));

  try {
    console.log("[DB] Connecting to MongoDB...");
    const mongoClient = new MongoClient(appConfig.mongodbURI, {
      serverApi: {
        version: ServerApiVersion.v1,
        strict: true,
        deprecationErrors: true,
      },
    });
    await mongoClient.connect();
    client.mongo = mongoClient;
    client.db = mongoClient.db(appConfig.dbName);
    console.log(`[DB] Connected to MongoDB. Database: ${appConfig.dbName}`);

    await client.login(appConfig.discordToken);
  } catch (error) {
    console.error("[FATAL] Could not start the bot or connect to DB:", error);
    if (client.mongo) await client.mongo.close();
    process.exit(1);
  }
};

const shutdown = async (signal: string): Promise<void> => {
  console.log(`[INFO] Received ${signal}. Shutting down gracefully...`);

  for (const interval of client.intervals) clearInterval(interval);
  if (client.intervals.length > 0) {
    console.log(`[INFO] Cleared ${client.intervals.length} scheduled task(s).`);
  }

  if (client.mongo) {
    await client.mongo.close();
    console.log("[DB] MongoDB connection closed.");
  }

  client.destroy();
  console.log("[INFO] Discord client destroyed.");
  process.exit(0);
};

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

void main();
