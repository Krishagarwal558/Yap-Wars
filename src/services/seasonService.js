import { TIMERS } from "../config/constants.js";
import { Player } from "../models/Player.js";
import { Season } from "../models/Season.js";

const rewardPresets = [
  {
    placement: 1,
    badge: "Season Champion",
    title: "Yap Wars Champion",
    decoration: "Gold profile flare"
  },
  {
    placement: 2,
    badge: "Finalist",
    title: "Silver-Tongued Finalist",
    decoration: "Silver profile flare"
  },
  {
    placement: 3,
    badge: "Podium Menace",
    title: "Bronze Banter Boss",
    decoration: "Bronze profile flare"
  }
];

function nextSeasonWindow(seasonNumber) {
  const startsAt = new Date();
  const endsAt = new Date(startsAt.getTime() + TIMERS.seasonMs);
  return { seasonNumber, startsAt, endsAt };
}

export async function ensureActiveSeason(guildId) {
  const active = await Season.findOne({ guildId, finalized: false }).sort({ seasonNumber: -1 });

  if (!active) {
    const window = nextSeasonWindow(1);
    return Season.create({ guildId, ...window });
  }

  if (active.endsAt.getTime() > Date.now()) {
    return active;
  }

  await finalizeSeason(active);
  const window = nextSeasonWindow(active.seasonNumber + 1);
  return Season.create({ guildId, ...window });
}

export async function finalizeSeason(season) {
  if (season.finalized) return season;

  const topPlayers = await Player.find({ guildId: season.guildId })
    .sort({ "seasonal.wins": -1, "seasonal.xp": -1, "seasonal.crowdVotes": -1 })
    .limit(3);

  const rewards = topPlayers.map((player, index) => ({
    userId: player.userId,
    ...rewardPresets[index]
  }));

  for (const reward of rewards) {
    await Player.updateOne(
      { guildId: season.guildId, userId: reward.userId },
      {
        $push: {
          rewards: {
            seasonNumber: season.seasonNumber,
            placement: reward.placement,
            badge: reward.badge,
            title: reward.title,
            decoration: reward.decoration
          }
        }
      }
    );
  }

  await Player.updateMany(
    { guildId: season.guildId },
    {
      $set: {
        seasonal: {
          seasonNumber: season.seasonNumber + 1,
          wins: 0,
          losses: 0,
          xp: 0,
          crowdVotes: 0
        }
      }
    }
  );

  season.rewards = rewards;
  season.finalized = true;
  await season.save();

  return season;
}
