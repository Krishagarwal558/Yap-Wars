import { REST, Routes } from "discord.js";
import commands from "../src/commands/index.js";
import { assertDeployEnv, env } from "../src/config/env.js";

assertDeployEnv();

const rest = new REST({ version: "10" }).setToken(env.discordToken);
const body = commands.map((command) => command.data.toJSON());
const route = env.guildId
  ? Routes.applicationGuildCommands(env.clientId, env.guildId)
  : Routes.applicationCommands(env.clientId);

console.log(`Deploying ${body.length} slash commands...`);

try {
  await rest.put(route, { body });
} catch (error) {
  if (error.code === 50001) {
    console.error("\nDiscord rejected command deployment with Missing Access.");
    console.error("Check these values in .env:");
    console.error("- DISCORD_TOKEN belongs to the same application as DISCORD_CLIENT_ID.");
    console.error("- DISCORD_GUILD_ID is the server ID, not a channel/user/application ID.");
    console.error("- The bot has been invited to that server with the applications.commands scope.");
    console.error("- You are deploying to a server where the bot is currently installed.\n");
  }

  throw error;
}

console.log(env.guildId ? "Guild commands deployed." : "Global commands deployed.");
