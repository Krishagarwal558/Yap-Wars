import dotenv from "dotenv";

dotenv.config();

const asNumber = (value, fallback) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

export const env = {
  discordToken: process.env.DISCORD_TOKEN,
  clientId: process.env.DISCORD_CLIENT_ID ?? process.env.CLIENT_ID,
  guildId: process.env.DISCORD_GUILD_ID,
  mongodbUri: process.env.MONGODB_URI,
  groqApiKey: process.env.GROQ_API_KEY,
  groqModel: process.env.GROQ_MODEL ?? "llama-3.1-8b-instant",
  challengeCooldownSeconds: asNumber(process.env.CHALLENGE_COOLDOWN_SECONDS, 30)
};

const names = {
  discordToken: "DISCORD_TOKEN",
  clientId: "DISCORD_CLIENT_ID",
  mongodbUri: "MONGODB_URI",
  groqApiKey: "GROQ_API_KEY"
};

function assertKeys(keys, label) {
  const missing = keys.filter((key) => !env[key]);

  if (missing.length > 0) {
    const printable = missing.map((key) => names[key] ?? key).join(", ");
    throw new Error(`${label} is missing required environment variables: ${printable}`);
  }
}

export function assertRuntimeEnv() {
  assertKeys(["discordToken", "mongodbUri", "groqApiKey"], "Runtime startup");
}

export function assertDeployEnv() {
  assertKeys(["discordToken", "clientId"], "Command deployment");
}
