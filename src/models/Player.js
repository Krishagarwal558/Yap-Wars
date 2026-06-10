import mongoose from "mongoose";

const achievementSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    title: { type: String, required: true },
    unlockedAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const rewardSchema = new mongoose.Schema(
  {
    seasonNumber: Number,
    placement: Number,
    badge: String,
    title: String,
    decoration: String,
    awardedAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const playerSchema = new mongoose.Schema(
  {
    guildId: { type: String, required: true },
    userId: { type: String, required: true },
    wins: { type: Number, default: 0 },
    losses: { type: Number, default: 0 },
    totalBattles: { type: Number, default: 0 },
    currentStreak: { type: Number, default: 0 },
    highestStreak: { type: Number, default: 0 },
    crowdVotesReceived: { type: Number, default: 0 },
    totalXp: { type: Number, default: 0 },
    cleanWins: { type: Number, default: 0 },
    themesWon: { type: [String], default: [] },
    achievements: { type: [achievementSchema], default: [] },
    rewards: { type: [rewardSchema], default: [] },
    seasonal: {
      seasonNumber: { type: Number, default: 1 },
      wins: { type: Number, default: 0 },
      losses: { type: Number, default: 0 },
      xp: { type: Number, default: 0 },
      crowdVotes: { type: Number, default: 0 }
    }
  },
  { timestamps: true }
);

playerSchema.index({ guildId: 1, userId: 1 }, { unique: true });
playerSchema.index({ guildId: 1, wins: -1 });
playerSchema.index({ guildId: 1, highestStreak: -1 });
playerSchema.index({ guildId: 1, crowdVotesReceived: -1 });
playerSchema.index({ guildId: 1, totalXp: -1 });
playerSchema.index({ guildId: 1, "seasonal.wins": -1, "seasonal.xp": -1 });

export const Player = mongoose.model("Player", playerSchema);
