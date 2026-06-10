export function clampScore(value) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return 1;
  return Math.min(10, Math.max(1, parsed));
}

export function weightedAiScore(score) {
  return (
    clampScore(score.humor) * 0.4 +
    clampScore(score.creativity) * 0.3 +
    clampScore(score.theme_relevance) * 0.2 +
    clampScore(score.originality) * 0.1
  );
}

export function audienceScores(votesA, votesB) {
  const total = votesA + votesB;

  if (total === 0) {
    return { a: 5, b: 5 };
  }

  return {
    a: (votesA / total) * 10,
    b: (votesB / total) * 10
  };
}

export function finalRoundScore({ aiScore, audienceScore, clean }) {
  const cleanScore = clean ? 10 : 0;
  return aiScore * 0.5 + audienceScore * 0.3 + cleanScore * 0.2;
}

export function formatScore(value) {
  return Number(value).toFixed(1);
}

export function progressBar(value, max = 10, width = 10) {
  const safeMax = Math.max(max, 1);
  const filled = Math.round((Math.min(value, safeMax) / safeMax) * width);
  return `${"#".repeat(filled)}${"-".repeat(width - filled)}`;
}
