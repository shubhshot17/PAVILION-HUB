import { Router } from "express";
import { config } from "../config.js";
import { db } from "../db/mongo.js";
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

export default router;
