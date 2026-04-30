import { Client, EmbedBuilder, hyperlink } from "discord.js";
import type { Db } from "mongodb";
import type { LeetCodeState } from "../types/index.js";
import appConfig from "../config.js";
import { getDailyCodingChallenge } from "../utils/leetcodeAPI.js";

const LEETCODE_BASE_URL = "https://leetcode.com";

const getLastNotifiedSlug = async (db: Db): Promise<string | null> => {
  const stateCollection = db.collection<LeetCodeState>(
    appConfig.leetcodeStateCollectionName
  );
  const state = await stateCollection.findOne({ _id: "dailyProblemState" });
  return state?.lastNotifiedSlug ?? null;
};

const updateLastNotifiedSlug = async (
  db: Db,
  slug: string
): Promise<void> => {
  const stateCollection = db.collection<LeetCodeState>(
    appConfig.leetcodeStateCollectionName
  );
  await stateCollection.updateOne(
    { _id: "dailyProblemState" },
    { $set: { lastNotifiedSlug: slug } },
    { upsert: true }
  );
};

export const checkLeetCodeDaily = async (client: Client): Promise<void> => {
  if (!client.db) {
    console.error("[LeetCodeTask] DB not initialised.");
    return;
  }
  console.log("[LeetCodeTask] Checking for new LeetCode daily problem...");

  const dailyProblemData = await getDailyCodingChallenge();
  if (!dailyProblemData?.question?.titleSlug) {
    console.warn("[LeetCodeTask] No daily problem data received from API.");
    return;
  }

  const currentSlug = dailyProblemData.question.titleSlug;
  const lastSlug = await getLastNotifiedSlug(client.db);
  if (currentSlug === lastSlug) return;

  console.log(
    `[LeetCodeTask] New daily problem: ${dailyProblemData.question.title}`
  );

  const notificationChannelId = appConfig.leetcodeNotificationsChannelId;
  const roleId = appConfig.leetcodeDailyRoleId;

  let fetchedChannel;
  try {
    fetchedChannel = await client.channels.fetch(notificationChannelId);
  } catch (error) {
    console.error(
      `[LeetCodeTask] Failed to fetch notification channel ${notificationChannelId}:`,
      error
    );
    return;
  }
  if (!fetchedChannel || !fetchedChannel.isSendable()) {
    console.error(
      `[LeetCodeTask] Channel ${notificationChannelId} not found or is not sendable.`
    );
    return;
  }
  const notificationChannel = fetchedChannel;

  let roleContent = "A new LeetCode daily challenge is up!";
  try {
    const guild =
      client.guilds.cache.get(appConfig.guildId ?? "") ??
      client.guilds.cache.first();
    if (guild) {
      const role = await guild.roles.fetch(roleId);
      if (role) {
        roleContent = `${role.toString()}, a new daily challenge is up!`;
      } else {
        console.warn(
          `[LeetCodeTask] Role ID ${roleId} not found in guild ${guild.id}.`
        );
      }
    }
  } catch (error) {
    console.error(`[LeetCodeTask] Error fetching role ID ${roleId}:`, error);
  }

  const { question } = dailyProblemData;
  const problemUrl = `${LEETCODE_BASE_URL}${dailyProblemData.link}`;

  const difficultyColors: Record<string, number> = {
    Easy: 0x00af87,
    Medium: 0xffb800,
    Hard: 0xff2d55,
  };

  const embed = new EmbedBuilder()
    .setTitle(`🆕 ${question.title}`)
    .setURL(problemUrl)
    .setDescription(
      "A new daily coding challenge is available on LeetCode! Good luck! 🍀"
    )
    .addFields(
      { name: "Difficulty", value: question.difficulty, inline: true },
      {
        name: "Success Rate",
        value: `${parseFloat(String(question.acRate)).toFixed(1)}%`,
        inline: true,
      },
      { name: "Link", value: hyperlink("Solve Problem", problemUrl) }
    )
    .setColor(difficultyColors[question.difficulty] ?? 0x7289da)
    .setTimestamp(new Date(dailyProblemData.date))
    .setFooter({ text: "LeetCode Daily Challenge" });

  if (question.topicTags.length > 0) {
    embed.addFields({
      name: "Topics",
      value: question.topicTags.map((tag) => tag.name).join(", "),
      inline: false,
    });
  }

  try {
    await notificationChannel.send({ content: roleContent, embeds: [embed] });
    console.log(
      `[LeetCodeTask] Notified new daily problem: ${question.title}`
    );
    await updateLastNotifiedSlug(client.db, currentSlug);
  } catch (error) {
    console.error("[LeetCodeTask] Error sending notification:", error);
  }
};
