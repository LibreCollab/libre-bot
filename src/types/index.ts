import type {
  Collection,
  ClientEvents,
  ChatInputCommandInteraction,
  AutocompleteInteraction,
  UserContextMenuCommandInteraction,
  MessageContextMenuCommandInteraction,
  RESTPostAPIChatInputApplicationCommandsJSONBody,
  RESTPostAPIContextMenuApplicationCommandsJSONBody,
} from "discord.js";
import type { MongoClient, Db, ObjectId } from "mongodb";
import type { AxiosInstance } from "axios";

export interface Event<K extends keyof ClientEvents> {
  name: K;
  once?: boolean;
  execute(...args: ClientEvents[K]): Promise<void> | void;
}

type AtLeastOne<T> = {
  [K in keyof T]-?: Required<Pick<T, K>> & Partial<Omit<T, K>>;
}[keyof T];

interface CommandData {
  data: {
    name: string;
    toJSON():
      | RESTPostAPIChatInputApplicationCommandsJSONBody
      | RESTPostAPIContextMenuApplicationCommandsJSONBody;
  };
}

interface CommandHandlers {
  execute(interaction: ChatInputCommandInteraction): Promise<unknown>;
  autocomplete(interaction: AutocompleteInteraction): Promise<void>;
  userContextMenu(
    interaction: UserContextMenuCommandInteraction
  ): Promise<unknown>;
  messageContextMenu(
    interaction: MessageContextMenuCommandInteraction
  ): Promise<unknown>;
}

export type Command = CommandData & AtLeastOne<CommandHandlers>;

export interface HetznerConfig {
  _id?: ObjectId;
  user_id: string;
  guild_id: string;
  timestamp: number;
  currency?: "EUR" | "USD";
  price?: number;
  vat_percentage?: number;
  location?: string;
  cpu?: string;
  ram_size?: number;
  ram_ecc?: boolean;
  hdd_size?: number;
  hdd_count?: number;
  hdd_type?: string;
}

export interface HetznerServer {
  key?: string;
  id?: string | number;
  name: string;
  cpu: string;
  ram_size: number;
  is_ecc: boolean;
  hdd_hr?: string;
  hdd_size: number;
  hdd_count?: number;
  price: string;
  datacenter: string | string[];
  description?: string[];
  serverDiskData?: Record<string, unknown[]>;
}

export interface HetznerApiResponse {
  server: HetznerServer[];
}

export interface LeetCodeTopicTag {
  name: string;
  id: string;
  slug: string;
}

export interface LeetCodeQuestion {
  acRate: number;
  difficulty: "Easy" | "Medium" | "Hard";
  freqBar: number | null;
  frontendQuestionId: string;
  isFavor: boolean;
  paidOnly: boolean;
  status: string | null;
  title: string;
  titleSlug: string;
  hasVideoSolution: boolean;
  hasSolution: boolean;
  topicTags: LeetCodeTopicTag[];
}

export interface LeetCodeDailyChallenge {
  date: string;
  userStatus: string;
  link: string;
  question: LeetCodeQuestion;
}

export interface LeetCodeState {
  _id: string;
  lastNotifiedSlug: string;
}

declare module "discord.js" {
  interface Client {
    commands: Collection<string, Command>;
    mongo: MongoClient | null;
    db: Db | null;
    httpClient: AxiosInstance;
    intervals: ReturnType<typeof setInterval>[];
  }
}
