import crypto from "node:crypto";
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType
} from "discord.js";
import { COLORS, ICONS, LIMITS, THEMES, TIMERS } from "../config/constants.js";
import {
  challengeEmbed,
  forfeitRoundEmbed,
  missedTurnEmbed,
  resultsEmbed,
  roundSummaryEmbed,
  roundThemeEmbed,
  strikeEmbed,
  turnEmbed,
  voteEmbed
} from "../utils/embeds.js";
import { mention } from "../utils/discord.js";
import { audienceScores, finalRoundScore, weightedAiScore } from "../utils/scoring.js";
import { moderateRoast, scoreRoast } from "./groqService.js";
import { recordMatchResults } from "./playerService.js";

function activeKey(guildId, userId) {
  return `${guildId}:${userId}`;
}

function randomTheme() {
  return THEMES[Math.floor(Math.random() * THEMES.length)];
}

function challengeButtons(challengeId, disabled = false) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`yapwars:accept:${challengeId}`)
      .setLabel("Accept")
      .setStyle(ButtonStyle.Success)
      .setDisabled(disabled),
    new ButtonBuilder()
      .setCustomId(`yapwars:decline:${challengeId}`)
      .setLabel("Decline")
      .setStyle(ButtonStyle.Danger)
      .setDisabled(disabled)
  );
}

function battleSummary(userId) {
  return {
    userId,
    roundWins: 0,
    totalScore: 0,
    crowdVotes: 0,
    strikes: 0,
    responseTimes: [],
    themesWon: []
  };
}

export class BattleManager {
  constructor({ logger = console } = {}) {
    this.logger = logger;
    this.challenges = new Map();
    this.battles = new Map();
    this.activeUsers = new Map();
  }

  isUserBusy(guildId, userId) {
    return this.activeUsers.has(activeKey(guildId, userId));
  }

  markActive(guildId, userId, id) {
    this.activeUsers.set(activeKey(guildId, userId), id);
  }

  clearActive(guildId, userId) {
    this.activeUsers.delete(activeKey(guildId, userId));
  }

  async createChallenge(interaction, opponent) {
    if (!interaction.guildId || !interaction.channel) {
      await interaction.reply({ content: "Yap Wars can only run inside a server channel.", ephemeral: true });
      return;
    }

    if (opponent.bot) {
      await interaction.reply({ content: "Bots have no yap cardio. Challenge a real user.", ephemeral: true });
      return;
    }

    if (opponent.id === interaction.user.id) {
      await interaction.reply({ content: "Self-roasting is valid therapy, but not a ranked match.", ephemeral: true });
      return;
    }

    if (this.isUserBusy(interaction.guildId, interaction.user.id) || this.isUserBusy(interaction.guildId, opponent.id)) {
      await interaction.reply({ content: "One of those players is already in a challenge or battle.", ephemeral: true });
      return;
    }

    const id = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + TIMERS.challengeMs);
    const challenge = {
      id,
      guildId: interaction.guildId,
      channelId: interaction.channelId,
      channel: interaction.channel,
      challengerId: interaction.user.id,
      challengedId: opponent.id,
      expiresAt,
      timeout: null,
      message: null
    };

    challenge.timeout = setTimeout(() => {
      void this.expireChallenge(id);
    }, TIMERS.challengeMs);

    this.challenges.set(id, challenge);
    this.markActive(interaction.guildId, interaction.user.id, id);
    this.markActive(interaction.guildId, opponent.id, id);

    await interaction.reply({
      content: `${mention(opponent.id)} you have been called to the arena.`,
      embeds: [challengeEmbed(challenge)],
      components: [challengeButtons(id)]
    });

    challenge.message = await interaction.fetchReply().catch(() => null);
  }

  async expireChallenge(id) {
    const challenge = this.challenges.get(id);
    if (!challenge) return;

    this.challenges.delete(id);
    this.clearActive(challenge.guildId, challenge.challengerId);
    this.clearActive(challenge.guildId, challenge.challengedId);

    await this.disableChallengeMessage(challenge);
    await challenge.channel
      ?.send(`${ICONS.clock} Yap Wars challenge between ${mention(challenge.challengerId)} and ${mention(challenge.challengedId)} expired.`)
      .catch((error) => this.logger.warn("Failed to send challenge expiry message.", error));
  }

  findIncomingChallenge(guildId, userId, id = null) {
    for (const challenge of this.challenges.values()) {
      if (challenge.guildId !== guildId) continue;
      if (id && challenge.id !== id) continue;
      if (challenge.challengedId === userId) return challenge;
    }

    return null;
  }

  async acceptChallenge(interaction, id = null) {
    const challenge = this.findIncomingChallenge(interaction.guildId, interaction.user.id, id);

    if (!challenge) {
      await this.replyEphemeral(interaction, "No pending Yap Wars challenge is waiting for you.");
      return;
    }

    await this.deferEphemeral(interaction);

    clearTimeout(challenge.timeout);
    this.challenges.delete(challenge.id);
    await this.disableChallengeMessage(challenge);

    const thread = await this.createBattleThread(interaction, challenge);

    if (!thread) {
      this.clearActive(challenge.guildId, challenge.challengerId);
      this.clearActive(challenge.guildId, challenge.challengedId);
      await interaction.editReply("I could not create the battle thread. Check the bot's thread permissions and try again.");
      return;
    }

    const battle = this.createBattleState(challenge, thread);
    this.battles.set(thread.id, battle);

    await thread.send({
      content: `${mention(challenge.challengerId)} ${mention(challenge.challengedId)}`,
      embeds: [
        {
          color: COLORS.primary,
          title: `${ICONS.party} Yap Wars Begins`,
          description: "Five rounds. Anonymous crowd voting. Keep it clever, keep it clean, and let the server decide who cooked."
        }
      ]
    });

    await interaction.editReply(`Battle accepted. Head to ${thread}.`);

    void this.runMatch(battle).catch(async (error) => {
      this.logger.error("Battle crashed.", error);
      await thread.send("This battle hit an unexpected error and has been cancelled. The arena lights are back on for new matches.").catch(() => null);
      this.cleanupBattle(battle);
    });
  }

  async declineChallenge(interaction, id = null) {
    const challenge = this.findIncomingChallenge(interaction.guildId, interaction.user.id, id);

    if (!challenge) {
      await this.replyEphemeral(interaction, "No pending Yap Wars challenge is waiting for you.");
      return;
    }

    clearTimeout(challenge.timeout);
    this.challenges.delete(challenge.id);
    this.clearActive(challenge.guildId, challenge.challengerId);
    this.clearActive(challenge.guildId, challenge.challengedId);
    await this.disableChallengeMessage(challenge);

    await this.replyEphemeral(interaction, "Challenge declined.");
    await challenge.channel
      ?.send(`${mention(challenge.challengedId)} declined the Yap Wars challenge from ${mention(challenge.challengerId)}.`)
      .catch((error) => this.logger.warn("Failed to send challenge decline message.", error));
  }

  async handleChallengeButton(interaction) {
    const [, action, id] = interaction.customId.split(":");

    if (action === "accept") {
      await this.acceptChallenge(interaction, id);
      return;
    }

    if (action === "decline") {
      await this.declineChallenge(interaction, id);
      return;
    }

    await this.replyEphemeral(interaction, "Unknown Yap Wars button.");
  }

  async createBattleThread(interaction, challenge) {
    const channel = challenge.channel ?? interaction.channel;

    if (!channel?.threads?.create) {
      return null;
    }

    const name = `yap-wars-${challenge.challengerId.slice(-4)}-vs-${challenge.challengedId.slice(-4)}`;

    try {
      const thread = await channel.threads.create({
        name,
        autoArchiveDuration: 60,
        type: ChannelType.PublicThread,
        reason: "Yap Wars battle thread"
      });

      await thread.members.add(challenge.challengerId).catch(() => null);
      await thread.members.add(challenge.challengedId).catch(() => null);
      return thread;
    } catch (error) {
      this.logger.error("Failed to create battle thread.", error);
      return null;
    }
  }

  createBattleState(challenge, thread) {
    return {
      id: challenge.id,
      guildId: challenge.guildId,
      thread,
      players: [challenge.challengerId, challenge.challengedId],
      summaries: new Map([
        [challenge.challengerId, battleSummary(challenge.challengerId)],
        [challenge.challengedId, battleSummary(challenge.challengedId)]
      ]),
      strikes: new Map([
        [challenge.challengerId, 0],
        [challenge.challengedId, 0]
      ]),
      roundHistory: [],
      bestRoast: null,
      startedAt: Date.now(),
      ended: false
    };
  }

  async runMatch(battle) {
    for (let round = 1; round <= 5 && !battle.ended; round += 1) {
      const theme = randomTheme();
      await battle.thread.send({ embeds: [roundThemeEmbed(round, theme)] });
      await this.runRound(battle, round, theme);
    }

    if (!battle.ended) {
      await this.finishMatch(battle);
    }
  }

  async runRound(battle, round, theme) {
    const [playerA, playerB] = battle.players;
    const turnA = await this.collectAndModerateRoast(battle, playerA, theme);

    if (turnA.status === "disqualified") {
      await this.finishMatch(battle, playerB);
      return;
    }

    if (turnA.status === "rejected") {
      await this.recordForfeitRound(battle, round, theme, playerB, playerA, "received a moderation strike");
      return;
    }

    const turnB = await this.collectAndModerateRoast(battle, playerB, theme);

    if (turnB.status === "disqualified") {
      await this.finishMatch(battle, playerA);
      return;
    }

    if (turnB.status === "rejected") {
      await this.recordForfeitRound(battle, round, theme, playerA, playerB, "received a moderation strike");
      return;
    }

    if (turnA.status === "missed" && turnB.status === "missed") {
      const record = {
        round,
        theme,
        winnerId: null,
        reason: "Both players missed the turn timer.",
        players: battle.players.map((userId) => ({
          userId,
          label: mention(userId),
          aiScore: 0,
          audienceScore: 0,
          finalScore: 0,
          votes: 0,
          clean: battle.strikes.get(userId) === 0
        }))
      };
      battle.roundHistory.push(record);
      await battle.thread.send({ embeds: [roundSummaryEmbed(record)] });
      return;
    }

    if (turnA.status === "approved" && turnB.status === "missed") {
      await this.recordSoloRound(battle, round, theme, playerA, playerB, turnA, "opponent missed the timer");
      return;
    }

    if (turnB.status === "approved" && turnA.status === "missed") {
      await this.recordSoloRound(battle, round, theme, playerB, playerA, turnB, "opponent missed the timer");
      return;
    }

    await this.recordJudgedRound(battle, round, theme, turnA, turnB);
  }

  async collectAndModerateRoast(battle, userId, theme) {
    await battle.thread.send({ embeds: [turnEmbed(userId, TIMERS.turnMs / 1000)] });

    const startedAt = Date.now();
    const collected = await battle.thread
      .awaitMessages({
        filter: (message) => message.author.id === userId && !message.author.bot,
        max: 1,
        time: TIMERS.turnMs
      })
      .catch(() => null);

    const message = collected?.first();

    if (!message) {
      await battle.thread.send({ embeds: [missedTurnEmbed(userId)] });
      return { status: "missed", userId };
    }

    const responseMs = Date.now() - startedAt;
    const roast = message.content.trim();
    battle.summaries.get(userId).responseTimes.push(responseMs);
    await message.delete().catch(() => null);

    if (roast.length < LIMITS.minRoastLength || roast.length > LIMITS.maxRoastLength) {
      return this.applyStrike(battle, userId, `Roast must be ${LIMITS.minRoastLength}-${LIMITS.maxRoastLength} characters.`);
    }

    const moderation = await moderateRoast({ roast, theme });

    if (!moderation.approved) {
      return this.applyStrike(battle, userId, moderation.reason);
    }

    return {
      status: "approved",
      userId,
      roast,
      responseMs,
      moderation
    };
  }

  async applyStrike(battle, userId, reason) {
    const strikes = (battle.strikes.get(userId) ?? 0) + 1;
    battle.strikes.set(userId, strikes);
    battle.summaries.get(userId).strikes = strikes;

    await battle.thread.send({ embeds: [strikeEmbed(userId, strikes, reason)] });

    return {
      status: strikes >= 2 ? "disqualified" : "rejected",
      userId,
      reason,
      strikes
    };
  }

  async recordForfeitRound(battle, round, theme, winnerId, loserId, reason) {
    const winner = battle.summaries.get(winnerId);

    winner.roundWins += 1;
    winner.totalScore += 10;
    winner.themesWon.push(theme);

    const record = {
      round,
      theme,
      winnerId,
      reason: `${mention(loserId)} ${reason}.`,
      players: [
        {
          userId: winnerId,
          label: mention(winnerId),
          aiScore: 0,
          audienceScore: 0,
          finalScore: 10,
          votes: 0,
          clean: battle.strikes.get(winnerId) === 0
        },
        {
          userId: loserId,
          label: mention(loserId),
          aiScore: 0,
          audienceScore: 0,
          finalScore: 0,
          votes: 0,
          clean: false
        }
      ]
    };

    battle.roundHistory.push(record);
    await battle.thread.send({ embeds: [forfeitRoundEmbed({ round, theme, winnerId, loserId, reason })] });
  }

  async recordSoloRound(battle, round, theme, winnerId, loserId, turn, reason) {
    const score = await scoreRoast({ roast: turn.roast, theme });
    const aiScore = weightedAiScore(score);
    const clean = battle.strikes.get(winnerId) === 0;
    const finalScore = finalRoundScore({ aiScore, audienceScore: 10, clean });
    const winner = battle.summaries.get(winnerId);

    winner.roundWins += 1;
    winner.totalScore += finalScore;
    winner.themesWon.push(theme);

    this.considerBestRoast(battle, {
      userId: winnerId,
      text: turn.roast,
      finalScore,
      aiScore
    });

    const record = {
      round,
      theme,
      winnerId,
      reason: `${mention(winnerId)} wins because ${reason}. AI note: ${score.reason}`,
      players: [
        {
          userId: winnerId,
          label: mention(winnerId),
          aiScore,
          audienceScore: 10,
          finalScore,
          votes: 0,
          clean
        },
        {
          userId: loserId,
          label: mention(loserId),
          aiScore: 0,
          audienceScore: 0,
          finalScore: 0,
          votes: 0,
          clean: battle.strikes.get(loserId) === 0
        }
      ]
    };

    battle.roundHistory.push(record);
    await battle.thread.send({ embeds: [roundSummaryEmbed(record)] });
  }

  async recordJudgedRound(battle, round, theme, turnA, turnB) {
    const slotPairs = Math.random() > 0.5
      ? { A: turnA, B: turnB }
      : { A: turnB, B: turnA };
    const votes = await this.collectVotes(battle, round, theme, slotPairs);
    const [scoreA, scoreB] = await Promise.all([
      scoreRoast({ roast: turnA.roast, theme }),
      scoreRoast({ roast: turnB.roast, theme })
    ]);

    const aiA = weightedAiScore(scoreA);
    const aiB = weightedAiScore(scoreB);
    const crowd = audienceScores(votes.byUser.get(turnA.userId) ?? 0, votes.byUser.get(turnB.userId) ?? 0);
    const cleanA = battle.strikes.get(turnA.userId) === 0;
    const cleanB = battle.strikes.get(turnB.userId) === 0;
    const finalA = finalRoundScore({ aiScore: aiA, audienceScore: crowd.a, clean: cleanA });
    const finalB = finalRoundScore({ aiScore: aiB, audienceScore: crowd.b, clean: cleanB });

    const summaryA = battle.summaries.get(turnA.userId);
    const summaryB = battle.summaries.get(turnB.userId);
    summaryA.totalScore += finalA;
    summaryB.totalScore += finalB;
    summaryA.crowdVotes += votes.byUser.get(turnA.userId) ?? 0;
    summaryB.crowdVotes += votes.byUser.get(turnB.userId) ?? 0;

    let winnerId = null;
    if (finalA > finalB) winnerId = turnA.userId;
    if (finalB > finalA) winnerId = turnB.userId;

    if (winnerId) {
      const winner = battle.summaries.get(winnerId);
      winner.roundWins += 1;
      winner.themesWon.push(theme);
    }

    this.considerBestRoast(battle, {
      userId: turnA.userId,
      text: turnA.roast,
      finalScore: finalA,
      aiScore: aiA
    });
    this.considerBestRoast(battle, {
      userId: turnB.userId,
      text: turnB.roast,
      finalScore: finalB,
      aiScore: aiB
    });

    const record = {
      round,
      theme,
      winnerId,
      reason: [
        `${mention(turnA.userId)} AI: ${scoreA.reason}`,
        `${mention(turnB.userId)} AI: ${scoreB.reason}`
      ].join("\n"),
      players: [
        {
          userId: turnA.userId,
          label: mention(turnA.userId),
          aiScore: aiA,
          audienceScore: crowd.a,
          finalScore: finalA,
          votes: votes.byUser.get(turnA.userId) ?? 0,
          clean: cleanA
        },
        {
          userId: turnB.userId,
          label: mention(turnB.userId),
          aiScore: aiB,
          audienceScore: crowd.b,
          finalScore: finalB,
          votes: votes.byUser.get(turnB.userId) ?? 0,
          clean: cleanB
        }
      ]
    };

    battle.roundHistory.push(record);
    await battle.thread.send({ embeds: [roundSummaryEmbed(record)] });
  }

  async collectVotes(battle, round, theme, slots) {
    const message = await battle.thread.send({
      embeds: [
        voteEmbed({
          round,
          theme,
          roastA: slots.A.roast,
          roastB: slots.B.roast
        })
      ]
    });

    await message.react(ICONS.fire).catch(() => null);
    await message.react(ICONS.skull).catch(() => null);

    const votesByVoter = new Map();
    const allowed = new Set([ICONS.fire, ICONS.skull]);

    const collector = message.createReactionCollector({
      filter: (reaction, user) => {
        return allowed.has(reaction.emoji.name) && !user.bot && !battle.players.includes(user.id);
      },
      time: TIMERS.votingMs
    });

    collector.on("collect", (reaction, user) => {
      votesByVoter.set(user.id, reaction.emoji.name === ICONS.fire ? slots.A.userId : slots.B.userId);
    });

    await new Promise((resolve) => collector.once("end", resolve));

    const byUser = new Map([
      [battle.players[0], 0],
      [battle.players[1], 0]
    ]);

    for (const votedFor of votesByVoter.values()) {
      byUser.set(votedFor, (byUser.get(votedFor) ?? 0) + 1);
    }

    return { byUser, total: votesByVoter.size };
  }

  considerBestRoast(battle, candidate) {
    if (!battle.bestRoast || candidate.finalScore > battle.bestRoast.finalScore) {
      battle.bestRoast = candidate;
    }
  }

  async finishMatch(battle, forcedWinnerId = null) {
    if (battle.ended) return;
    battle.ended = true;

    const summaries = battle.players.map((userId) => battle.summaries.get(userId));
    let winnerId = forcedWinnerId;

    if (!winnerId) {
      const [a, b] = summaries;
      if (a.roundWins > b.roundWins) winnerId = a.userId;
      if (b.roundWins > a.roundWins) winnerId = b.userId;

      if (!winnerId && a.totalScore !== b.totalScore) {
        winnerId = a.totalScore > b.totalScore ? a.userId : b.userId;
      }

      if (!winnerId && a.crowdVotes !== b.crowdVotes) {
        winnerId = a.crowdVotes > b.crowdVotes ? a.userId : b.userId;
      }

      if (!winnerId) {
        winnerId = battle.players[Math.floor(Math.random() * battle.players.length)];
        await battle.thread.send(`${ICONS.sparkles} Sudden-death vibes: exact tie broken at random. ${mention(winnerId)} takes it.`);
      }
    }

    const durationMs = Date.now() - battle.startedAt;
    const { xpGains, newAchievements } = await recordMatchResults({
      guildId: battle.guildId,
      winnerId,
      participants: summaries,
      durationMs
    });

    await battle.thread.send({
      embeds: [
        resultsEmbed({
          winnerId,
          playerResults: summaries,
          roundHistory: battle.roundHistory,
          bestRoast: battle.bestRoast,
          xpGains,
          achievements: newAchievements
        })
      ]
    });

    this.cleanupBattle(battle);
  }

  cleanupBattle(battle) {
    this.battles.delete(battle.thread.id);

    for (const userId of battle.players) {
      this.clearActive(battle.guildId, userId);
    }
  }

  async disableChallengeMessage(challenge) {
    await challenge.message
      ?.edit({ components: [challengeButtons(challenge.id, true)] })
      .catch(() => null);
  }

  async deferEphemeral(interaction) {
    if (interaction.deferred || interaction.replied) return;
    await interaction.deferReply({ ephemeral: true });
  }

  async replyEphemeral(interaction, content) {
    if (interaction.deferred || interaction.replied) {
      await interaction.followUp({ content, ephemeral: true });
    } else {
      await interaction.reply({ content, ephemeral: true });
    }
  }
}
