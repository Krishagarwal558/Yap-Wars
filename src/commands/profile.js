import { SlashCommandBuilder } from "discord.js";
import { profileEmbed } from "../utils/embeds.js";
import { getOrCreatePlayer, rankForWins } from "../services/playerService.js";

export default {
  data: new SlashCommandBuilder()
    .setName("profile")
    .setDescription("View a Yap Wars profile.")
    .addUserOption((option) =>
      option
        .setName("user")
        .setDescription("The user to inspect.")
        .setRequired(false)
    ),
  cooldownSeconds: 5,
  async execute(interaction) {
    const user = interaction.options.getUser("user") ?? interaction.user;
    const player = await getOrCreatePlayer(interaction.guildId, user.id);

    await interaction.reply({
      embeds: [
        profileEmbed({
          user,
          player,
          rank: rankForWins(player.wins),
          achievements: player.achievements
        })
      ]
    });
  }
};
