import { env } from "../config/env.js";
import { clampScore } from "../utils/scoring.js";

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

function extractJson(content) {
  const trimmed = String(content ?? "").trim().replace(/^```(?:json)?/i, "").replace(/```$/i, "").trim();
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");

  if (start === -1 || end === -1 || end <= start) {
    throw new Error("Groq response did not contain a JSON object.");
  }

  return JSON.parse(trimmed.slice(start, end + 1));
}

async function groqJson(messages, options = {}) {
  const response = await fetch(GROQ_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.groqApiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: env.groqModel,
      messages,
      temperature: options.temperature ?? 0.2,
      max_tokens: options.maxTokens ?? 350,
      response_format: { type: "json_object" }
    })
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Groq request failed with ${response.status}: ${body}`);
  }

  const data = await response.json();
  return extractJson(data.choices?.[0]?.message?.content);
}

export async function moderateRoast({ roast, theme }) {
  try {
    const result = await groqJson(
      [
        {
          role: "system",
          content: [
            "You are the safety moderator for Yap Wars, a Discord roast battle game.",
            "Return only JSON with keys approved:boolean and reason:string.",
            "Reject racism, hate speech, religious attacks, homophobia, threats of violence, self-harm encouragement, sexual content, personal information, doxxing, excessively explicit content, and severe harassment.",
            "Approve playful, fictional, non-discriminatory roasts that are competitive without targeting protected classes or private information."
          ].join(" ")
        },
        {
          role: "user",
          content: JSON.stringify({
            theme,
            roast
          })
        }
      ],
      { temperature: 0.05, maxTokens: 250 }
    );

    return {
      approved: Boolean(result.approved),
      reason: String(result.reason ?? "No reason provided.")
    };
  } catch (error) {
    return {
      approved: false,
      reason: `AI moderation was unavailable, so this roast was rejected for safety. ${error.message}`
    };
  }
}

export async function scoreRoast({ roast, theme }) {
  try {
    const result = await groqJson(
      [
        {
          role: "system",
          content: [
            "You are an impartial scoring judge for Yap Wars.",
            "Do not choose a winner.",
            "Score only this single roast using JSON with humor, creativity, theme_relevance, originality, and reason.",
            "Each numeric score must be an integer from 1 to 10.",
            "Reward clever wordplay, specificity, theme fit, surprise, and originality."
          ].join(" ")
        },
        {
          role: "user",
          content: JSON.stringify({
            theme,
            roast
          })
        }
      ],
      { temperature: 0.25, maxTokens: 300 }
    );

    return {
      humor: clampScore(result.humor),
      creativity: clampScore(result.creativity),
      theme_relevance: clampScore(result.theme_relevance),
      originality: clampScore(result.originality),
      reason: String(result.reason ?? "Rubric score returned.")
    };
  } catch (error) {
    return {
      humor: 5,
      creativity: 5,
      theme_relevance: 5,
      originality: 5,
      reason: `Neutral fallback score because AI judging was unavailable. ${error.message}`
    };
  }
}
