import fs from "node:fs";
import path from "node:path";
import type { Command } from "../types/index.js";

export const loadCommands = async (
  commandsDirPath: string
): Promise<Command[]> => {
  const commands: Command[] = [];

  if (!fs.existsSync(commandsDirPath)) {
    console.warn(
      `[CommandLoader] Commands directory not found: ${commandsDirPath}`
    );
    return commands;
  }

  const commandFiles = fs
    .readdirSync(commandsDirPath)
    .filter(
      (file) =>
        (file.endsWith(".ts") || file.endsWith(".js")) &&
        !file.endsWith(".d.ts")
    );

  for (const file of commandFiles) {
    const filePath = path.join(commandsDirPath, file);
    try {
      const raw = (await import(`file://${filePath}`)) as Record<
        string,
        unknown
      >;
      const candidate = raw["default"] ?? raw;

      if (
        candidate !== null &&
        typeof candidate === "object" &&
        "data" in candidate &&
        "execute" in candidate &&
        typeof (candidate as Command).execute === "function"
      ) {
        commands.push(candidate as Command);
      } else {
        console.warn(
          `[CommandLoader] "${file}" is missing a required "data" or "execute" property.`
        );
      }
    } catch (error) {
      console.error(
        `[CommandLoader] Failed to load command from ${filePath}:`,
        error
      );
    }
  }

  return commands;
};
