/* Turning a natural-language question into a stats query spec.
 *
 * Two paths, same output shape:
 *   1. With AI_API_KEY: ask an OpenAI-compatible chat model for the JSON spec.
 *   2. Otherwise (or if the call fails/times out): interpret keywords locally.
 *
 * Either way the spec is fed to ai-grounding.js, so the numbers are always the
 * ones we computed. The model can only be wrong about the *question*, never the
 * figures — which is the whole point of grounding it this way.
 */

import { config } from "../config.js";
import {
  DEFAULT_SPEC,
  normalizeSpec,
  SYSTEM_PROMPT,
  queryCatalog,
} from "./ai-grounding.js";

const KEYWORDS = [
  [/strike\s*rate|sr\b/i, "strikeRate"],
  [/econ|economy/i, "economy"],
  [/average|avg/i, "average"],
  [/six(es)?|6s\b/i, "sixes"],
  [/four(s)?|4s\b/i, "fours"],
  [/catch(es)?|fielding/i, "catches"],
  [/wicket|bowl|bag/i, "wickets"],
  [/runs?|scor/i, "runs"],
  [/matches|played/i, "matches"],
];

const ROLE_KEYWORDS = [
  [/wicket[\s-]*keeper|wk\b|keeper/i, "wicket-keeper"],
  [/all[\s-]*round/i, "all-rounder"],
  [/bowler|bowl/i, "bowler"],
  [/batter|batsm|bat\b|top order/i, "batter"],
];

const NEGATIVE =
  /worst|lowest|least|fewest|slowest|cheapest|biggest bags|most expensive|bottom/i;

/** Reads a question without a model. Good enough for the common phrasings. */
export function interpretLocally(question, teams = []) {
  const spec = { ...DEFAULT_SPEC };
  const metric = KEYWORDS.find(([pattern]) => pattern.test(question));
  if (metric) spec.metric = metric[1];
  // "worst economy" is the highest economy; direction alone picks which end
  // of the same metric board we read from.
  if (NEGATIVE.test(question)) spec.direction = "bottom";

  const role = ROLE_KEYWORDS.find(([pattern]) => pattern.test(question));
  if (role) spec.role = role[1];

  const team = teams.find((entry) => {
    const names = [entry.shortName, entry.name].filter(Boolean);
    // Word-boundary match so "BT" hits "for BT" but not inside "abtests".
    return names.some((name) => {
      if (name.length < 2) return false;
      const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return new RegExp(`(^|\\W)${escaped}(\\W|$)`, 'i').test(question);
    });
  });
  if (team) spec.teamId = team.id;

  const count = question.match(/\b(?:top|best|first)\s+(\d{1,2})\b/i);
  if (count) spec.limit = Math.min(10, Number(count[1]));
  return normalizeSpec(spec);
}

/** Extracts the first JSON object from a model reply that may wrap it in prose/fences. */
function parseSpecReply(text) {
  if (typeof text !== "string") return null;
  const fenced = text.replace(/^```(?:json)?\s*|\s*```$/gi, "").trim();
  const start = fenced.indexOf("{");
  const end = fenced.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(fenced.slice(start, end + 1));
  } catch {
    return null;
  }
}

async function askModel(question, teams) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.ai.timeoutMs);
  try {
    const response = await fetch(`${config.ai.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.ai.apiKey}`,
      },
      body: JSON.stringify({
        model: config.ai.model,
        temperature: 0,
        max_tokens: 120,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: `${SYSTEM_PROMPT}\nMETRICS/ROLES are fixed. TEAMS json: ${JSON.stringify(queryCatalog(teams).teams)}`,
          },
          { role: "user", content: question },
        ],
      }),
      signal: controller.signal,
    });
    if (!response.ok)
      throw new Error(`AI provider returned ${response.status}`);
    const payload = await response.json();
    return parseSpecReply(payload?.choices?.[0]?.message?.content);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * @returns {{ spec, source: 'model' | 'local', note?: string }}
 * `source` lets the UI say whether an AI model was involved, and `note`
 * explains a fallback instead of hiding it.
 */
export async function interpretQuestion(question, teams = []) {
  const local = interpretLocally(question, teams);
  if (!config.ai.enabled)
    return {
      spec: local,
      source: "local",
      note: "Set AI_API_KEY to ask in free text.",
    };
  try {
    const raw = await askModel(question, teams);
    if (!raw)
      return {
        spec: local,
        source: "local",
        note: "Could not read the model reply; used keyword matching.",
      };
    return { spec: normalizeSpec(raw), source: "model" };
  } catch (error) {
    const note =
      error?.name === "AbortError"
        ? "The AI request timed out; used keyword matching."
        : "The AI request failed; used keyword matching.";
    return { spec: local, source: "local", note };
  }
}
