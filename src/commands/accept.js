import { SlashCommandBuilder } from "discord.js";

export default {
  data: new SlashCommandBuilder()
    .setName("accept")
    .setDescription("Accept your pending Yap Wars challenge."),
  cooldownSeconds: 3,
  async execute(interaction, { battleManager }) {
    await battleManager.acceptChallenge(interaction);
  }
};
