import fs from "node:fs";
import path from "node:path";
import { type Client, type ClientEvents } from "discord.js";
import type { Event } from "../types/index.js";

export const loadEvents = async (
  client: Client,
  eventsDirPath: string
): Promise<void> => {
  if (!fs.existsSync(eventsDirPath)) {
    console.warn(`[EventLoader] Events directory not found: ${eventsDirPath}`);
    return;
  }

  const files = fs
    .readdirSync(eventsDirPath)
    .filter(
      (f) =>
        (f.endsWith(".ts") || f.endsWith(".js")) && !f.endsWith(".d.ts")
    );

  for (const file of files) {
    const filePath = path.join(eventsDirPath, file);
    try {
      const raw = (await import(`file://${filePath}`)) as Record<
        string,
        unknown
      >;
      const event = (raw["default"] ?? raw) as Event<keyof ClientEvents>;

      if (!event.name || typeof event.execute !== "function") {
        console.warn(
          `[EventLoader] "${file}" is missing a required "name" or "execute" property.`
        );
        continue;
      }

      if (event.once === true) {
        client.once(event.name as never, event.execute as never);
      } else {
        client.on(event.name as never, event.execute as never);
      }

      console.log(
        `[EventLoader] Registered event: ${String(event.name)}${event.once ? " (once)" : ""}`
      );
    } catch (error) {
      console.error(
        `[EventLoader] Failed to load event from ${filePath}:`,
        error
      );
    }
  }
};
