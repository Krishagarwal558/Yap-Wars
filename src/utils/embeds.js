import { EmbedBuilder } from "discord.js";
import { COLORS, ICONS } from "../config/constants.js";
import { formatScore, progressBar } from "./scoring.js";
import { mention, percentage, relativeTimestamp, truncate } from "./discord.js";

export function challengeEmbed({ challengerId, challengedId, expiresAt }) {
  return new EmbedBuilder()
    .setColor(COLORS.primary)
    .setTitle(`${ICONS.mic} Yap Wars Challenge`)
    .setDescription(`${mention(challengerId)} challenged ${mention(challengedId)} to a 5-round roast battle.`)
    .addFields(
      { name: "Response Window", value: `Accept or decline ${relativeTimestamp(expiresAt)}.`, inline: true },
      { name: "Format", value: "5 rounds, anonymous voting, AI rubric scoring.", inline: true }
    )
    .setFooter({ text: "Use /accept or /decline. Buttons work too." });
}

export function roundThemeEmbed(round, theme) {
  return new EmbedBuilder()
    .setColor(COLORS.secondary)
    .setTitle(`${ICONS.sparkles} Round ${round} Theme`)
    .setDescription(`**${theme}**`)
    .addFields({ name: "Arena Rule", value: "Keep it clever. The moderation judge is awake." });
}

export function turnEmbed(userId, seconds) {
  return new EmbedBuilder()
    .setColor(COLORS.primary)
    .setDescription(`${ICONS.mic} ${mention(userId)}, your turn to yap. You have **${seconds} seconds**.`);
}

export function missedTurnEmbed(userId) {
  return new EmbedBuilder()
    .setColor(COLORS.warning)
    .setDescription(`${ICONS.clock} ${mention(userId)} missed the turn and earns zero points.`);
}

export function strikeEmbed(userId, strikes, reason) {
  const isDisqualified = strikes >= 2;

  return new EmbedBuilder()
    .setColor(isDisqualified ? COLORS.danger : COLORS.warning)
    .setTitle(isDisqualified ? `${ICONS.banned} Strike 2/2` : `${ICONS.warning} Strike 1/2`)
    .setDescription(
      isDisqualified
        ? `${mention(userId)} has been disqualified from this match.`
        : `${mention(userId)} violated Yap Wars guidelines and loses the round.`
    )
    .addFields({ name: "Reason", value: truncate(reason, 500) });
}

export function voteEmbed({ round, theme, roastA, roastB }) {
  return new EmbedBuilder()
    .setColor(COLORS.primary)
    .setTitle(`${ICONS.fire} Anonymous Crowd Vote`)
    .setDescription(`Round ${round} theme: **${theme}**\nReact within 15 seconds.`)
    .addFields(
      { name: `${ICONS.fire} Roast A`, value: truncate(roastA, 900) },
      { name: `${ICONS.skull} Roast B`, value: truncate(roastB, 900) }
    )
    .setFooter({ text: "Contestants cannot vote. The crowd gets the aux cord." });
}

export function roundSummaryEmbed(record) {
  const fields = record.players.map((player) => ({
    name: player.label,
    value: [
      `Final: **${formatScore(player.finalScore)}** ${progressBar(player.finalScore)}`,
      `AI: ${formatScore(player.aiScore)} | Crowd: ${formatScore(player.audienceScore)} | Clean: ${player.clean ? "Yes" : "No"}`,
      `Votes: ${player.votes}`
    ].join("\n"),
    inline: true
  }));

  const title = record.winnerId
    ? `${ICONS.trophy} Round ${record.round} Winner: ${mention(record.winnerId)}`
    : `${ICONS.chart} Round ${record.round}: Tie`;

  return new EmbedBuilder()
    .setColor(record.winnerId ? COLORS.success : COLORS.neutral)
    .setTitle(title)
    .setDescription(`Theme: **${record.theme}**\n${truncate(record.reason, 600)}`)
    .addFields(fields);
}

export function forfeitRoundEmbed({ round, theme, winnerId, loserId, reason }) {
  return new EmbedBuilder()
    .setColor(COLORS.warning)
    .setTitle(`${ICONS.trophy} Round ${round} Forfeit`)
    .setDescription(`${mention(winnerId)} wins the round because ${mention(loserId)} ${reason}.`)
    .addFields({ name: "Theme", value: theme, inline: true });
}

export function resultsEmbed({ winnerId, playerResults, roundHistory, bestRoast, xpGains, achievements }) {
  const lines = playerResults.map((player) => {
    const xp = xpGains.get(player.userId) ?? 0;
    const unlocked = achievements.get(player.userId) ?? [];
    const achievementText = unlocked.length > 0 ? ` | New: ${unlocked.map((item) => item.title).join(", ")}` : "";
    return `${mention(player.userId)}: **${formatScore(player.totalScore)} points**, ${player.roundWins} rounds, +${xp} XP${achievementText}`;
  });

  const rounds = roundHistory
    .map((record) => `R${record.round}: ${record.winnerId ? mention(record.winnerId) : "Tie"} (${record.theme})`)
    .join("\n");

  const best = bestRoast
    ? `**${mention(bestRoast.userId)}**: ${truncate(bestRoast.text, 350)}`
    : "No eligible roast was crowned.";

  return new EmbedBuilder()
    .setColor(COLORS.gold)
    .setTitle(`${ICONS.trophy} YAP WARS RESULTS ${ICONS.trophy}`)
    .setDescription(`Winner: ${winnerId ? mention(winnerId) : "Tie. The timeline survives another day."}`)
    .addFields(
      { name: "Scoreboard", value: lines.join("\n") },
      { name: "Round-by-Round", value: truncate(rounds, 1000) },
      { name: "Best Roast", value: best }
    );
}

export function profileEmbed({ user, player, rank, achievements }) {
  const total = player.wins + player.losses;
  const achievementText = achievements.length > 0
    ? achievements.map((achievement) => achievement.title).join(", ")
    : "None yet";

  return new EmbedBuilder()
    .setColor(COLORS.secondary)
    .setTitle(`${ICONS.medal} ${user.username}'s Yap Wars Profile`)
    .setThumbnail(user.displayAvatarURL())
    .addFields(
      { name: "Rank", value: rank.title, inline: true },
      { name: "Wins", value: String(player.wins), inline: true },
      { name: "Losses", value: String(player.losses), inline: true },
      { name: "Win Rate", value: percentage(player.wins, total), inline: true },
      { name: "Current Streak", value: String(player.currentStreak), inline: true },
      { name: "Highest Streak", value: String(player.highestStreak), inline: true },
      { name: "Crowd Votes", value: String(player.crowdVotesReceived), inline: true },
      { name: "XP", value: String(player.totalXp), inline: true },
      { name: "Season Wins", value: String(player.seasonal?.wins ?? 0), inline: true },
      { name: "Achievements", value: truncate(achievementText, 1000) }
    );
}

export function leaderboardEmbed({ title, rows }) {
  const body = rows.length > 0
    ? rows.map((row, index) => `**${index + 1}.** ${mention(row.userId)} - ${row.value}`).join("\n")
    : "No competitors yet.";

  return new EmbedBuilder()
    .setColor(COLORS.primary)
    .setTitle(`${ICONS.chart} ${title}`)
    .setDescription(body);
}
