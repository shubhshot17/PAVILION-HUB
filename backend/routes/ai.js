import { Router } from "express";
import { config } from "../config.js";
import { db } from "../db/mongo.js";
import { answerCoachMessages } from "../lib/ai-coach.js";
import { interpretQuestion } from "../lib/ai.js";
import {
  answerSpec,
  normalizeSpec,
  queryCatalog,
} from "../lib/ai-grounding.js";
import { aggregateStats } from "../lib/stats.js";
import { computeMatches, describePlayer } from "../services/context.js";
import { body, text } from "../lib/validate.js";
import { HttpError } from "../middleware/errorHandler.js";

const router = Router();

/** Teams the question may filter by, in the shape both the catalog and UI want. */
async function teamsForCatalog() {
  const teams = await db()
    .teams.find({})
    .project({ name: 1, shortName: 1, color: 1 })
    .sort({ name: 1 })
    .toArray();
  return teams.map((team) => ({
    id: team._id,
    name: team.name,
    shortName: team.shortName,
    color: team.color,
  }));
}

/** GET /api/ai/catalog — what the assistant understands (metrics, roles, teams). */
router.get("/catalog", async (_req, res) => {
  res.json({
    ...queryCatalog(await teamsForCatalog()),
    aiEnabled: config.ai.enabled,
    model: config.ai.enabled ? config.ai.model : null,
  });
});

/**
 * POST /api/ai/stats-query — "Ask the scorecard".
 *
 * The model only chooses a spec (metric, direction, role, team, limit). Every
 * number in the reply comes from aggregateStats() over stored balls, so this
 * endpoint cannot fabricate a score. Optional `spec` skips the model entirely
 * and runs a spec directly (used by the example chips in the UI).
 */
router.post("/stats-query", async (req, res) => {
  const data = body(req);
  const question = text(data, "question", { max: 200 });
  const teams = await teamsForCatalog();

  let spec;
  let source;
  let note;
  if (data.spec !== undefined) {
    if (
      !data.spec ||
      typeof data.spec !== "object" ||
      Array.isArray(data.spec)
    ) {
      throw new HttpError(400, "spec must be a JSON object");
    }
    spec = normalizeSpec(data.spec);
    source = "spec";
  } else {
    if (!question) throw new HttpError(400, "question is required");
    ({ spec, source, note } = await interpretQuestion(question, teams));
  }

  const { computed, playersById, teamsById } = await computeMatches({});
  const stats = aggregateStats(computed);
  const teamsByIdForFilter = new Map(teams.map((team) => [team.id, team]));
  const result = answerSpec(
    spec,
    stats,
    describePlayer(playersById, teamsById),
    teamsByIdForFilter,
  );

  res.json({
    ...result,
    question: question ?? null,
    source,
    model: source === "model" ? config.ai.model : null,
    ...(note ? { note } : {}),
    aiEnabled: config.ai.enabled,
  });
});

/** POST /api/ai/coach-chat — practical cricket coaching conversation. */
router.post("/coach-chat", async (req, res) => {
  const data = body(req);
  if (!Array.isArray(data.messages) || data.messages.length < 1 || data.messages.length > 12) {
    throw new HttpError(400, "messages must contain between 1 and 12 chat messages");
  }

  const messages = data.messages.map((message) => {
    if (!message || typeof message !== "object" || Array.isArray(message)) {
      throw new HttpError(400, "Each chat message must be an object");
    }
    if (!["user", "assistant"].includes(message.role)) {
      throw new HttpError(400, "Each chat message role must be user or assistant");
    }
    return {
      role: message.role,
      content: text({ content: message.content }, "content", { required: true, max: 1000 }),
    };
  });
  if (messages[messages.length - 1].role !== "user") {
    throw new HttpError(400, "The latest chat message must be from the user");
  }

  res.json(await answerCoachMessages(messages));
});

export default router;
