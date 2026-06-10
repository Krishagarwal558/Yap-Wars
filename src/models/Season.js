import mongoose from "mongoose";

const seasonRewardSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true },
    placement: { type: Number, required: true },
    badge: String,
    title: String,
    decoration: String
  },
  { _id: false }
);

const seasonSchema = new mongoose.Schema(
  {
    guildId: { type: String, required: true },
    seasonNumber: { type: Number, required: true },
    startsAt: { type: Date, required: true },
    endsAt: { type: Date, required: true },
    finalized: { type: Boolean, default: false },
    rewards: { type: [seasonRewardSchema], default: [] }
  },
  { timestamps: true }
);

seasonSchema.index({ guildId: 1, seasonNumber: 1 }, { unique: true });
seasonSchema.index({ guildId: 1, finalized: 1, endsAt: 1 });

export const Season = mongoose.model("Season", seasonSchema);
