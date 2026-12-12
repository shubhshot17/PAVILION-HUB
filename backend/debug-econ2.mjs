const B = "file:///C:/Users/ADMIN/PAVILION-HUB/backend/";
const { connectDatabase } = await import(B + "db/mongo.js");
const { aggregateStats } = await import(B + "lib/stats.js");
const { answerSpec, normalizeSpec } = await import(B + "lib/ai-grounding.js");
const { computeMatches, describePlayer } = await import(
  B + "services/context.js"
);

await connectDatabase();
const { computed, playersById, teamsById } = await computeMatches({});
const stats = aggregateStats(computed);
console.log("players with stats:", stats.size);
console.log(
  "bows:",
  [...stats.values()].map(
    (e) =>
      `${e.playerId.slice(-4)} balls=${e.bowling.legalBalls} econ=${e.bowling.economy}`,
  ),
);

for (const spec of [
  { metric: "economy" },
  { metric: "economy", direction: "bottom" },
  { metric: "runs" },
]) {
  const res = answerSpec(
    normalizeSpec(spec),
    stats,
    describePlayer(playersById, teamsById),
  );
  console.log(spec, "=>", res.rows.length, res.answer);
}
process.exit(0);
