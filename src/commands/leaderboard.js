import { SlashCommandBuilder } from "discord.js";
import { LIMITS } from "../config/constants.js";
import { leaderboardEmbed } from "../utils/embeds.js";
import { getLeaderboard } from "../services/playerService.js";

const titles = {
  global: "Global Wins Leaderboard",
  streak: "Highest Streak Leaderboard",
  crowd: "Crowd Vote Leaderboard",
  xp: "XP Leaderboard"
};

export default {
  data: new SlashCommandBuilder()
    .setName("leaderboard")
    .setDescription("View Yap Wars leaderboards.")
    .addSubcommand((subcommand) =>
      subcommand.setName("global").setDescription("Top players by total wins.")
    )
    .addSubcommand((subcommand) =>
      subcommand.setName("streak").setDescription("Top players by highest winning streak.")
    )
    .addSubcommand((subcommand) =>
      subcommand.setName("crowd").setDescription("Top players by audience votes received.")
    )
    .addSubcommand((subcommand) =>
      subcommand.setName("xp").setDescription("Top players by XP.")
    ),
  cooldownSeconds: 5,
  async execute(interaction) {
    const type = interaction.options.getSubcommand();
    const rows = await getLeaderboard(interaction.guildId, type, LIMITS.leaderboardSize);

    await interaction.reply({
      embeds: [
        leaderboardEmbed({
          title: titles[type] ?? titles.global,
          rows
        })
      ]
    });
  }
};
