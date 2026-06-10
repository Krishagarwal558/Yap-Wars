import { ACHIEVEMENTS, RANKS, THEMES, XP } from "../config/constants.js";
import { Player } from "../models/Player.js";
import { ensureActiveSeason } from "./seasonService.js";

export async function getOrCreatePlayer(guildId, userId) {
  const season = await ensureActiveSeason(guildId);

  const player = await Player.findOneAndUpdate(
    { guildId, userId },
    { $setOnInsert: { guildId, userId } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  if ((player.seasonal?.seasonNumber ?? 0) !== season.seasonNumber) {
    player.seasonal = {
      seasonNumber: season.seasonNumber,
      wins: 0,
      losses: 0,
      xp: 0,
      crowdVotes: 0
    };
    await player.save();
  }

  return player;
}

export function rankForWins(wins) {
  const unlocked = [...RANKS].reverse().find((rank) => wins >= rank.wins);
  return unlocked ?? { id: "unranked", title: "Unranked Yapper", wins: 0 };
}

export async function getLeaderboard(guildId, type, limit) {
  const sortMap = {
    global: { wins: -1, totalXp: -1 },
    streak: { highestStreak: -1, wins: -1 },
    crowd: { crowdVotesReceived: -1, wins: -1 },
    xp: { totalXp: -1, wins: -1 }
  };

  const valueMap = {
    global: (player) => `${player.wins} wins`,
    streak: (player) => `${player.highestStreak} best streak`,
    crowd: (player) => `${player.crowdVotesReceived} votes`,
    xp: (player) => `${player.totalXp} XP`
  };

  const players = await Player.find({ guildId }).sort(sortMap[type] ?? sortMap.global).limit(limit);

  return players.map((player) => ({
    userId: player.userId,
    value: valueMap[type]?.(player) ?? valueMap.global(player)
  }));
}

function addAchievement(player, achievement, unlocked) {
  const hasAchievement = player.achievements.some((entry) => entry.id === achievement.id);

  if (!hasAchievement) {
    player.achievements.push({
      id: achievement.id,
      title: achievement.title,
      unlockedAt: new Date()
    });
    unlocked.push(achievement);
  }
}

function addThemes(player, themes) {
  const existing = new Set(player.themesWon);
  for (const theme of themes) {
    existing.add(theme);
  }
  player.themesWon = [...existing];
}

function calculateXp({ won, summary }) {
  let xp = won ? XP.matchWin : XP.matchLoss;
  xp += summary.roundWins * XP.roundWin;
  xp += summary.crowdVotes * XP.crowdVote;

  if (won && summary.roundWins >= 5) {
    xp += XP.flawlessBonus;
  }

  if (won && summary.strikes === 0) {
    xp += XP.cleanWinBonus;
  }

  return xp;
}

export async function recordMatchResults({ guildId, winnerId, participants, durationMs }) {
  const season = await ensureActiveSeason(guildId);
  const xpGains = new Map();
  const newAchievements = new Map();

  for (const summary of participants) {
    const player = await getOrCreatePlayer(guildId, summary.userId);
    const won = summary.userId === winnerId;
    const unlocked = [];
    const xp = calculateXp({ won, summary });

    player.totalBattles += 1;
    player.totalXp += xp;
    player.crowdVotesReceived += summary.crowdVotes;
    player.seasonal.seasonNumber = season.seasonNumber;
    player.seasonal.xp += xp;
    player.seasonal.crowdVotes += summary.crowdVotes;

    if (won) {
      player.wins += 1;
      player.currentStreak += 1;
      player.highestStreak = Math.max(player.highestStreak, player.currentStreak);
      player.seasonal.wins += 1;
      addThemes(player, summary.themesWon);

      if (summary.strikes === 0) {
        player.cleanWins += 1;
      }
    } else {
      player.losses += 1;
      player.currentStreak = 0;
      player.seasonal.losses += 1;
    }

    if (won && summary.roundWins >= 5) {
      addAchievement(player, ACHIEVEMENTS.FLAWLESS_VICTORY, unlocked);
    }

    if (player.crowdVotesReceived >= 50) {
      addAchievement(player, ACHIEVEMENTS.CROWD_FAVORITE, unlocked);
    }

    if (summary.responseTimes.length >= 5 && summary.responseTimes.every((ms) => ms <= 10_000)) {
      addAchievement(player, ACHIEVEMENTS.QUICK_WIT, unlocked);
    }

    if (player.cleanWins >= 10) {
      addAchievement(player, ACHIEVEMENTS.CLEAN_FIGHTER, unlocked);
    }

    if (won && durationMs <= 180_000) {
      addAchievement(player, ACHIEVEMENTS.SPEED_DEMON, unlocked);
    }

    if (THEMES.every((theme) => player.themesWon.includes(theme))) {
      addAchievement(player, ACHIEVEMENTS.VERSATILE_MENACE, unlocked);
    }

    await player.save();
    xpGains.set(summary.userId, xp);
    newAchievements.set(summary.userId, unlocked);
  }

  return { xpGains, newAchievements };
}
