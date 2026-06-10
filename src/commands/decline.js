import { SlashCommandBuilder } from "discord.js";

export default {
  data: new SlashCommandBuilder()
    .setName("decline")
    .setDescription("Decline your pending Yap Wars challenge."),
  cooldownSeconds: 3,
  async execute(interaction, { battleManager }) {
    await battleManager.declineChallenge(interaction);
  }
};
