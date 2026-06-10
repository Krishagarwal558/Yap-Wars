import { SlashCommandBuilder } from "discord.js";
import { env } from "../config/env.js";

export default {
  data: new SlashCommandBuilder()
    .setName("roastbattle")
    .setDescription("Challenge another user to a 5-round Yap Wars battle.")
    .addUserOption((option) =>
      option
        .setName("opponent")
        .setDescription("The user you want to battle.")
        .setRequired(true)
    ),
  cooldownSeconds: env.challengeCooldownSeconds,
  async execute(interaction, { battleManager }) {
    const opponent = interaction.options.getUser("opponent", true);
    await battleManager.createChallenge(interaction, opponent);
  }
};
