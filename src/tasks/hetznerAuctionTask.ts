import {
  Client,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} from "discord.js";
import type { ObjectId } from "mongodb";
import type {
  HetznerConfig,
  HetznerApiResponse,
  HetznerServer,
} from "../types/index.js";
import appConfig from "../config.js";

const HETZNER_USD_URL =
  "https://www.hetzner.com/_resources/app/data/app/live_data_sb_USD.json";
const HETZNER_EUR_URL =
  "https://www.hetzner.com/_resources/app/data/app/live_data_sb_EUR.json";
const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.3 Safari/605.1.15";

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

const formatDescription = (descriptionArray: string[] | undefined): string => {
  if (!Array.isArray(descriptionArray) || descriptionArray.length === 0)
    return "N/A";
  const longItems = descriptionArray.filter((item) => item.length > 10);
  const shortItems = descriptionArray.filter((item) => item.length <= 10);
  let formatted = "";
  if (longItems.length > 0) {
    formatted += longItems.join("\n") + (shortItems.length > 0 ? "\n" : "");
  }
  if (shortItems.length > 0) {
    formatted += shortItems.join(" - ");
  }
  return formatted || "N/A";
};

const serverMatchesConfig = (
  server: HetznerServer,
  config: HetznerConfig
): boolean => {
  const priceLimit = config.price ?? 0;
  const vatPercentage = config.vat_percentage ?? 0;
  const maxExclusivePrice =
    priceLimit > 0 ? priceLimit / (1 + vatPercentage / 100) : 0;

  if (maxExclusivePrice > 0 && parseFloat(server.price) > maxExclusivePrice) {
    return false;
  }

  const configLocation = config.location;
  if (configLocation && configLocation !== "All") {
    const dc = server.datacenter;
    const included = Array.isArray(dc)
      ? dc.some((d) => d.includes(configLocation))
      : dc.includes(configLocation);
    if (!included) return false;
  }

  const configCpu = config.cpu;
  if (configCpu && configCpu !== "Any") {
    if (!server.cpu.toUpperCase().includes(configCpu.toUpperCase()))
      return false;
  }

  const configRamSize = config.ram_size;
  if (configRamSize && server.ram_size < configRamSize) return false;

  if (config.ram_ecc && !server.is_ecc) return false;

  const configHddSize = config.hdd_size;
  if (configHddSize && server.hdd_size < configHddSize) return false;

  const configHddCount = config.hdd_count;
  if (configHddCount && (server.hdd_count ?? 0) < configHddCount) return false;

  const configHddType = config.hdd_type;
  if (configHddType && configHddType !== "Any") {
    const diskData = server.serverDiskData ?? {};
    const typeKey = configHddType.toUpperCase();
    let foundType = false;
    for (const dKey in diskData) {
      if (dKey.toUpperCase().includes(typeKey)) {
        foundType = true;
        break;
      }
    }
    if (!foundType) return false;
  }

  return true;
};

const buildServerEmbed = (
  server: HetznerServer,
  config: HetznerConfig
): EmbedBuilder => {
  const currency = config.currency ?? "EUR";
  const vatPercentage = config.vat_percentage ?? 0;
  const serverPriceWithVat =
    parseFloat(server.price) * (1 + vatPercentage / 100);

  const locationValue = (() => {
    const dc = server.datacenter;
    if (Array.isArray(dc)) return dc.join(", ") || "N/A";
    return dc || "N/A";
  })();

  const storageValue = (() => {
    const hddDisplay =
      server.hdd_hr ??
      (server.hdd_size > 0 ? `${server.hdd_size} GB Total` : "Details N/A");
    return `${hddDisplay} (${server.hdd_count ?? "Unknown"} drive(s))`;
  })();

  return new EmbedBuilder()
    .setTitle("🎉 Hetzner Server Found!")
    .setColor(0x00ff00)
    .setDescription(
      `A server matching your criteria has been found!\n**${server.name}**`
    )
    .addFields(
      {
        name: "Price",
        value: `**${serverPriceWithVat.toFixed(2)} ${currency}** (incl. ${vatPercentage}% VAT)`,
      },
      { name: "Location", value: locationValue, inline: true },
      { name: "CPU", value: server.cpu || "N/A", inline: true },
      {
        name: "RAM",
        value: `${server.ram_size} GB (${server.is_ecc ? "ECC" : "Non-ECC"})`,
        inline: true,
      },
      { name: "Storage", value: storageValue, inline: true },
      { name: "Description", value: formatDescription(server.description) }
    )
    .setTimestamp();
};

export const checkHetznerAuction = async (client: Client): Promise<void> => {
  if (!client.db || !client.httpClient) {
    console.error("[HetznerTask] DB or HTTP client not initialised.");
    return;
  }
  console.log("[HetznerTask] Checking Hetzner auction...");

  const hetznerCollection = client.db.collection<HetznerConfig>(
    appConfig.hetznerCollectionName
  );
  const notificationChannelId = appConfig.hetznerNotificationsChannelId;

  let fetchedChannel;
  try {
    fetchedChannel = await client.channels.fetch(notificationChannelId);
  } catch (error) {
    console.error(
      `[HetznerTask] Failed to fetch notification channel ${notificationChannelId}:`,
      error
    );
    return;
  }
  if (!fetchedChannel || !fetchedChannel.isSendable()) {
    console.error(
      `[HetznerTask] Channel ${notificationChannelId} not found or is not sendable.`
    );
    return;
  }
  const notificationChannel = fetchedChannel;

  const userConfigs = await hetznerCollection.find({}).toArray();
  if (userConfigs.length === 0) return;

  let usdData: HetznerApiResponse;
  let eurData: HetznerApiResponse;
  try {
    const usdResponse = await client.httpClient.get<HetznerApiResponse>(
      HETZNER_USD_URL,
      { headers: { "User-Agent": USER_AGENT } }
    );
    usdData = usdResponse.data;
    await sleep(5_000);
    const eurResponse = await client.httpClient.get<HetznerApiResponse>(
      HETZNER_EUR_URL,
      { headers: { "User-Agent": USER_AGENT } }
    );
    eurData = eurResponse.data;
  } catch (error) {
    console.error(
      "[HetznerTask] Error fetching data from Hetzner:",
      error instanceof Error ? error.message : error
    );
    return;
  }

  const notifiedConfigIds: ObjectId[] = [];

  for (const config of userConfigs) {
    const targetData =
      (config.currency ?? "EUR") === "USD" ? usdData : eurData;
    if (!Array.isArray(targetData.server)) continue;

    for (const server of targetData.server) {
      if (!serverMatchesConfig(server, config)) continue;

      try {
        const user = await client.users.fetch(config.user_id);
        const embed = buildServerEmbed(server, config);

        const viewButton = new ButtonBuilder()
          .setLabel("View Server")
          .setStyle(ButtonStyle.Link)
          .setURL(
            `https://www.hetzner.com/sb#search=${server.key ?? server.id ?? ""}`
          );

        const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
          viewButton
        );

        await notificationChannel.send({
          content: `${user.toString()}, a server matching your criteria is available!`,
          embeds: [embed],
          components: [row],
        });

        notifiedConfigIds.push(config._id);
      } catch (err) {
        console.error(
          `[HetznerTask] Error notifying user ${config.user_id}:`,
          err
        );
      }
      break;
    }
  }

  if (notifiedConfigIds.length > 0) {
    try {
      const result = await hetznerCollection.deleteMany({
        _id: { $in: notifiedConfigIds },
      });
      console.log(
        `[HetznerTask] Deleted ${result.deletedCount} notified config(s).`
      );
    } catch (error) {
      console.error("[HetznerTask] Error deleting notified configs:", error);
    }
  }

  try {
    const ninetyDaysAgo = Math.floor(Date.now() / 1_000) - 90 * 24 * 60 * 60;
    const oldResult = await hetznerCollection.deleteMany({
      timestamp: { $lt: ninetyDaysAgo },
    });
    if (oldResult.deletedCount > 0) {
      console.log(
        `[HetznerTask] Pruned ${oldResult.deletedCount} config(s) older than 90 days.`
      );
    }
  } catch (error) {
    console.error("[HetznerTask] Error pruning old configs:", error);
  }
};
