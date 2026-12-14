import assert from "node:assert/strict";
import { test } from "node:test";
import { config } from "../config.js";
import { answerCoachMessages } from "../lib/ai-coach.js";
import { interpretLocally } from "../lib/ai.js";
import { answerSpec, normalizeSpec } from "../lib/ai-grounding.js";
import { emptyStats } from "../lib/stats.js";

const teams = [
  { id: "t1", name: "Blue Tigers", shortName: "BT", color: "#000" },
  { id: "t2", name: "Red Rocks", shortName: "RR", color: "#f00" },
];

/** Builds one aggregated player entry with just the fields the query uses. */
function player(
  id,
  name,
  teamId,
  {
    runs = 0,
    balls = 0,
    wickets = 0,
    legalBalls = 0,
    bowlingRuns = 0,
    sixes = 0,
    innings = 0,
  } = {},
) {
  const entry = emptyStats(id);
  Object.assign(entry.batting, {
    runs,
    balls,
    sixes,
    innings: innings || (balls ? 1 : 0),
  });
  if (balls)
    entry.batting.strikeRate = Math.round((runs * 10000) / balls) / 100;
  Object.assign(entry.bowling, { legalBalls, wickets, runs: bowlingRuns });
  entry.bowling.overs = `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
  entry.bowling.economy = legalBalls
    ? Math.round((bowlingRuns * 600) / legalBalls) / 100
    : 0;
  entry.teamId = teamId;
  entry.name = name;
  entry.teamShortName =
    teams.find((team) => team.id === teamId)?.shortName ?? "";
  entry.teamColor = "#000";
  return entry;
}

const roster = () => {
  const stats = new Map();
  const add = (entry) => stats.set(entry.playerId, entry);
  add(
    player("p1", "Asha", "t1", {
      runs: 120,
      balls: 90,
      sixes: 6,
      wickets: 2,
      legalBalls: 60,
      bowlingRuns: 54,
    }),
  );
  add(
    player("p2", "Balu", "t2", {
      runs: 80,
      balls: 40,
      sixes: 9,
      wickets: 8,
      legalBalls: 120,
      bowlingRuns: 90,
    }),
  );
  add(
    player("p3", "Chetan", "t1", {
      runs: 40,
      balls: 50,
      wickets: 1,
      legalBalls: 60,
      bowlingRuns: 120,
    }),
  );
  return stats;
};
const describe = (id) => ({
  name: roster().get(id)?.name,
  teamId: roster().get(id)?.teamId,
});

test("normalizeSpec drops unknown or unsafe values instead of trusting the model", () => {
  assert.deepEqual(
    normalizeSpec({
      metric: "runs",
      direction: "sideways",
      role: "captain",
      limit: 99,
    }),
    {
      metric: "runs",
      direction: "top",
      role: null,
      teamId: null,
      limit: 5,
    },
  );
  assert.equal(normalizeSpec({ metric: "economy" }).metric, "economy");
});

test("most runs comes from stored stats, not the question wording", () => {
  const result = answerSpec(
    normalizeSpec({ metric: "runs" }),
    roster(),
    describe,
  );
  assert.deepEqual(
    result.rows.map((row) => row.name),
    ["Asha", "Balu", "Chetan"],
  );
  assert.equal(result.rows[0].value, 120);
});

test("strike rate requires a minimum number of balls faced", () => {
  const result = answerSpec(
    normalizeSpec({ metric: "strikeRate", limit: 10 }),
    roster(),
    describe,
  );
  // Chetan faced 50 balls (SR 80) and qualifies; Balu faced 40 (SR 200) and leads.
  assert.deepEqual(
    result.rows.map((row) => row.name),
    ["Balu", "Asha", "Chetan"],
  );
});

test("best economy sorts ascending, worst economy descending", () => {
  const best = answerSpec(
    normalizeSpec({ metric: "economy" }),
    roster(),
    describe,
  );
  assert.equal(best.rows[0].name, "Balu"); // 4.5 an over
  const worst = answerSpec(
    normalizeSpec({ metric: "economy", direction: "bottom" }),
    roster(),
    describe,
  );
  assert.equal(worst.rows[0].name, "Chetan"); // 12.0 an over
  assert.match(worst.title, /Worst/i);
});

test("team filter scopes rows and is named in the answer", () => {
  const result = answerSpec(
    normalizeSpec({ metric: "runs", teamId: "t2" }),
    roster(),
    describe,
    new Map(teams.map((team) => [team.id, team])),
  );
  assert.deepEqual(
    result.rows.map((row) => row.name),
    ["Balu"],
  );
  assert.match(result.answer, /Red Rocks|RR/);
});

test("local interpreter reads metric, direction and role from plain English", () => {
  assert.equal(
    interpretLocally("who has the best economy?", teams).metric,
    "economy",
  );
  assert.equal(
    interpretLocally("who has the best economy?", teams).direction,
    "top",
  );
  assert.equal(
    interpretLocally("who has the worst strike rate", teams).direction,
    "bottom",
  );
  assert.equal(interpretLocally("top 3 wicket takers for BT", teams).limit, 3);
  assert.equal(
    interpretLocally("top 3 wicket takers for BT", teams).teamId,
    "t1",
  );
  assert.equal(
    interpretLocally("most runs by all-rounders", teams).role,
    "all-rounder",
  );
});

test("unrelated questions fall back to the default board rather than erroring", () => {
  const spec = interpretLocally("write me a poem about the weather", teams);
  assert.deepEqual(spec, {
    metric: "runs",
    direction: "top",
    role: null,
    teamId: null,
    limit: 5,
  });
});

test('economy counts a bowler with a few overs, not only a full spell', () => {
  // 15 legal balls is 2.3 overs — enough to rank, unlike a 1-ball cameo.
  const stats = new Map()
  const short = player('p9', 'Dee', 't1', { legalBalls: 15, bowlingRuns: 7 })
  stats.set(short.playerId, short)
  const result = answerSpec(normalizeSpec({ metric: 'economy' }), stats, () => ({ name: 'Dee', teamId: 't1', teamShortName: 'BT', teamColor: '#000' }))
  assert.equal(result.rows.length, 1)
  assert.equal(result.rows[0].name, 'Dee')
  assert.match(result.answer, /lowest economy/)
})

test('worst economy is described as the highest economy, not "leads"', () => {
  const result = answerSpec(normalizeSpec({ metric: 'economy', direction: 'bottom' }), roster(), describe)
  assert.match(result.answer, /highest economy/)
  assert.doesNotMatch(result.answer, /leads/)
})

test("cricket coach sends conversation to the configured AI provider", async () => {
  const originalFetch = globalThis.fetch;
  const originalAiConfig = { ...config.ai };
  let request;
  config.ai.enabled = true;
  config.ai.apiKey = "test-key";
  globalThis.fetch = async (url, options) => {
    request = { url, options, body: JSON.parse(options.body) };
    return new Response(
      JSON.stringify({ choices: [{ message: { content: "Try watching the ball early." } }] }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  };

  try {
    const result = await answerCoachMessages([
      { role: "user", content: "How do I play a yorker?" },
      { role: "assistant", content: "Get your bat down early." },
      { role: "user", content: "What drill can I practise?" },
    ]);

    assert.equal(result.reply, "Try watching the ball early.");
    assert.equal(result.model, originalAiConfig.model);
    assert.match(request.url, /\/chat\/completions$/);
    assert.equal(request.options.headers.Authorization, "Bearer test-key");
    assert.deepEqual(
      request.body.messages.slice(1).map(({ role }) => role),
      ["user", "assistant", "user"],
    );
    assert.equal(request.body.messages[0].role, "system");
    assert.match(request.body.messages[0].content, /cricket skills coach/i);
  } finally {
    globalThis.fetch = originalFetch;
    Object.assign(config.ai, originalAiConfig);
  }
});
