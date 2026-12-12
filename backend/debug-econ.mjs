import { connectDatabase } from "../db/mongo.js";
import { aggregateStats } from "../lib/stats.js";
import { answerSpec, normalizeSpec } from "../lib/ai-grounding.js";
import { computeMatches, describePlayer } from "../services/context.js";

await connectDatabase();
const { computed, playersById, teamsById } = await computeMatches({});
const stats = aggregateStats(computed);
console.log("players with stats:", stats.size);
const economies = [...stats.values()].map((e) => ({
  balls: e.bowling.legalBalls,
  econ: e.bowling.economy,
}));
console.log("legalBalls/econ sample:", economies.slice(0, 5));

const res = answerSpec(
  normalizeSpec({ metric: "economy", direction: "bottom" }),
  stats,
  describePlayer(playersById, teamsById),
);
console.log(JSON.stringify(res, null, 2));
process.exit(0);
