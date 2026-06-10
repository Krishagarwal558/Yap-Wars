export const THEMES = [
  "Gaming",
  "Coding",
  "Anime",
  "School",
  "Movies",
  "Food",
  "Internet Culture",
  "Superheroes",
  "Random"
];

export const RANKS = [
  { id: "amateur_banterer", title: "Amateur Banterer", wins: 1 },
  { id: "trash_talk_trainee", title: "Trash Talk Trainee", wins: 5 },
  { id: "roast_rookie", title: "Roast Rookie", wins: 10 },
  { id: "certified_menace", title: "Certified Menace", wins: 20 },
  { id: "roast_commander", title: "Roast Commander", wins: 50 },
  { id: "supreme_roaster", title: "Supreme Roaster", wins: 100 },
  { id: "public_threat", title: "Public Threat", wins: 250 },
  { id: "the_final_form", title: "The Final Form", wins: 500 }
];

export const ACHIEVEMENTS = {
  FLAWLESS_VICTORY: {
    id: "flawless_victory",
    title: "Flawless Victory",
    description: "Win without losing a round."
  },
  CROWD_FAVORITE: {
    id: "crowd_favorite",
    title: "Crowd Favorite",
    description: "Receive 50 total audience votes."
  },
  QUICK_WIT: {
    id: "quick_wit",
    title: "Quick Wit",
    description: "Submit all roasts within 10 seconds during a match."
  },
  CLEAN_FIGHTER: {
    id: "clean_fighter",
    title: "Clean Fighter",
    description: "Win 10 matches without moderation strikes."
  },
  SPEED_DEMON: {
    id: "speed_demon",
    title: "Speed Demon",
    description: "Complete a battle in under 3 minutes."
  },
  VERSATILE_MENACE: {
    id: "versatile_menace",
    title: "Versatile Menace",
    description: "Win battles across every available theme."
  }
};

export const TIMERS = {
  challengeMs: 60_000,
  turnMs: 45_000,
  votingMs: 15_000,
  seasonMs: 30 * 24 * 60 * 60 * 1000
};

export const LIMITS = {
  maxRoastLength: 600,
  minRoastLength: 3,
  leaderboardSize: 10
};

export const XP = {
  matchWin: 100,
  matchLoss: 40,
  roundWin: 15,
  crowdVote: 2,
  flawlessBonus: 50,
  cleanWinBonus: 20
};

export const COLORS = {
  primary: 0xff3d7f,
  secondary: 0x2dd4bf,
  warning: 0xf59e0b,
  danger: 0xef4444,
  success: 0x22c55e,
  neutral: 0x64748b,
  gold: 0xfacc15
};

export const ICONS = {
  mic: "\u{1F3A4}",
  fire: "\u{1F525}",
  skull: "\u{1F480}",
  trophy: "\u{1F3C6}",
  warning: "\u26A0\uFE0F",
  banned: "\u{1F6AB}",
  sparkles: "\u2728",
  clock: "\u23F1\uFE0F",
  chart: "\u{1F4CA}",
  medal: "\u{1F3C5}",
  party: "\u{1F389}"
};
