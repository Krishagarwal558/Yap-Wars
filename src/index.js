import { Client, GatewayIntentBits, Partials } from "discord.js";
import commands from "./commands/index.js";
import { assertRuntimeEnv, env } from "./config/env.js";
import { connectDatabase } from "./config/database.js";
import { registerInteractionCreate } from "./events/interactionCreate.js";
import { registerReady } from "./events/ready.js";
import { BattleManager } from "./services/battleManager.js";
import { CooldownManager } from "./utils/cooldowns.js";

assertRuntimeEnv();
await connectDatabase(console);

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildMessageReactions,
    GatewayIntentBits.MessageContent
  ],
  partials: [Partials.Channel, Partials.Message, Partials.Reaction]
});

const context = {
  logger: console,
  commands: new Map(commands.map((command) => [command.data.name, command])),
  battleManager: new BattleManager({ logger: console }),
  cooldowns: new CooldownManager()
};

registerReady(client, context);
registerInteractionCreate(client, context);

process.on("unhandledRejection", (error) => {
  console.error("Unhandled rejection.", error);
});

process.on("SIGINT", async () => {
  console.log("Shutting down Yap Wars.");
  client.destroy();
  process.exit(0);
});

try {
  await client.login(env.discordToken);
} catch (error) {
  if (error.message?.includes("disallowed intents")) {
    console.error("\nDiscord rejected the bot login because a privileged gateway intent is disabled.");
    console.error("Open Discord Developer Portal > your app > Bot > Privileged Gateway Intents.");
    console.error("Enable MESSAGE CONTENT INTENT, save changes, then run npm start again.\n");
  }

  throw error;
}
