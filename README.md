# Yap Wars

> [!NOTE]
> **Development Note:** This repository was published after the initial development phase. The GitHub commit history therefore does not represent the complete development timeline.

Yap Wars is a Discord.js v14 bot for competitive 1v1 roast battles. Players write the roasts; Groq moderates and scores them; the crowd anonymously votes on which roast cooked harder.

## Features

- `/roastbattle @user`, `/accept`, and `/decline`
- Five-round battles with random themes
- Dedicated battle threads
- 45-second turn timers and 15-second crowd voting
- Groq-powered safety moderation with structured JSON
- Strike system with automatic disqualification on strike two
- Groq scoring for humor, creativity, theme relevance, and originality
- 50/30/20 round formula for AI score, audience vote, and cleanliness bonus
- MongoDB player profiles, XP, achievements, ranks, streaks, crowd votes, and seasons
- `/profile` and `/leaderboard` commands

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env` and fill in the values.

3. Start MongoDB. The easiest local option is Docker:

   ```bash
   docker compose up -d
   ```

   If you do not have Docker or MongoDB installed, use the bundled portable setup:

   ```powershell
   npm run mongo:install
   npm run mongo:start
   ```

   If you installed MongoDB as a Windows service instead:

   ```powershell
   Start-Service MongoDB
   ```

4. Enable these Discord bot intents in the Developer Portal:

   - Server Members is optional.
   - Message Content is required for collecting roast messages.
   - Guild Messages and Guild Message Reactions are required.

5. Give the bot these permissions:

   - Send Messages
   - Embed Links
   - Create Public Threads
   - Send Messages in Threads
   - Add Reactions
   - Manage Messages, recommended for anonymous voting because the bot deletes captured roast messages

6. Deploy slash commands:

   ```bash
   npm run deploy
   ```

7. Start the bot:

   ```bash
   npm start
   ```

## Commands

- `/roastbattle opponent:@user`
- `/accept`
- `/decline`
- `/profile [user]`
- `/leaderboard global`
- `/leaderboard streak`
- `/leaderboard crowd`
- `/leaderboard xp`

## Notes

- Groq moderation fails closed. If the moderation API cannot respond, the roast is rejected to keep matches safe.
- Groq judging never directly picks the winner. It only returns rubric scores, and the bot calculates the round result.
- Seasons last 30 days. When a season rolls over, lifetime stats remain and seasonal stats reset after the top three receive rewards.
