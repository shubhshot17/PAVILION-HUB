/* "Ask the scorecard": the only queries the assistant is allowed to run.
 *
 * The model never sees a database handle and never produces a number. It maps a
 * question to one of the specs below (metric + filters); these functions then
 * read the stats we already compute from stored balls. So an answer can be
 * wrong only about *what* was asked, never about the figures themselves.
 */

import { formatOvers, runRate } from "./scoring.js";

export const METRICS = [
  "runs",
  "wickets",
  "sixes",
  "fours",
  "strikeRate",
  "economy",
  "average",
  "catches",
  "matches",
];
export const ROLES = ["batter", "bowler", "all-rounder", "wicket-keeper"];
/** A player must have done this much to qualify (keeps 1-ball cameos off the board).
    Matches the thresholds in stats.js: 12 legal balls ≈ 2 overs, 10 balls faced. */
const MIN_BALLS = { strikeRate: 10, economy: 12 };

/** Specs are plain objects so both the model and tests can build them. */
export const DEFAULT_SPEC = {
  metric: "runs",
  direction: "top",
  role: null,
  teamId: null,
  limit: 5,
};

/**
 * Reads the model's JSON into a safe spec. Anything unknown is dropped rather
 * than trusted, so a bad completion degrades to the default question
 * ("who has scored the most runs") instead of erroring or leaking a query.
 */
export function normalizeSpec(raw = {}) {
  const spec = { ...DEFAULT_SPEC };
  if (METRICS.includes(raw.metric)) spec.metric = raw.metric;
  if (raw.direction === "bottom") spec.direction = "bottom";
  if (ROLES.includes(raw.role)) spec.role = raw.role;
  if (typeof raw.teamId === "string" && raw.teamId.trim())
    spec.teamId = raw.teamId.trim();
  if (Number.isInteger(raw.limit) && raw.limit >= 1 && raw.limit <= 10)
    spec.limit = raw.limit;
  return spec;
}

const metricValue = (entry, metric) => {
  switch (metric) {
    case "runs":
      return entry.batting.runs;
    case "wickets":
      return entry.bowling.wickets;
    case "sixes":
      return entry.batting.sixes;
    case "fours":
      return entry.batting.fours;
    case "strikeRate":
      return entry.batting.strikeRate;
    case "economy":
      return entry.bowling.economy;
    case "average":
      return entry.batting.average ?? 0;
    case "catches":
      return entry.catches ?? 0;
    default:
      return entry.matches;
  }
};

/** Has the player done enough with bat or ball for this metric to mean anything? */
const qualifies = (entry, metric) => {
  if (metric === "strikeRate")
    return entry.batting.balls >= MIN_BALLS.strikeRate;
  if (metric === "economy" || metric === "wickets")
    return entry.bowling.legalBalls >= MIN_BALLS.economy;
  if (
    metric === "runs" ||
    metric === "sixes" ||
    metric === "fours" ||
    metric === "average"
  ) {
    return entry.batting.innings > 0;
  }
  return true;
};

const METRIC_LABEL = {
  runs: "most runs",
  wickets: "most wickets",
  sixes: "most sixes",
  fours: "most fours",
  strikeRate: "best strike rate",
  economy: "best economy",
  average: "best average",
  catches: "most catches",
  matches: "most matches",
};

const BOTTOM_LABEL = {
  runs: "fewest runs",
  wickets: "fewest wickets",
  sixes: "fewest sixes",
  fours: "fewest fours",
  strikeRate: "worst strike rate",
  economy: "worst economy",
  average: "worst average",
  catches: "fewest catches",
  matches: "fewest matches",
};

const unitFor = (metric) =>
  metric === "strikeRate"
    ? "SR"
    : metric === "economy"
      ? "Econ"
      : metric === "average"
        ? "Avg"
        : metric;
const phrasing = (spec) => (spec.direction === "bottom" ? BOTTOM_LABEL : METRIC_LABEL)[spec.metric] ?? METRIC_LABEL[spec.metric];

const fmt = (value, metric) =>
  metric === "economy"
    ? value.toFixed(2)
    : metric === "strikeRate" || metric === "average"
      ? String(value)
      : String(value);

function detail(entry, metric) {
  const { batting, bowling } = entry;
  switch (metric) {
    case "runs":
      return `${batting.innings} inn · SR ${batting.strikeRate}`;
    case "wickets":
      return `${bowling.overs} ov · Econ ${bowling.economy}`;
    case "sixes":
      return `${batting.fours} fours · ${batting.runs} runs`;
    case "fours":
      return `${batting.sixes} sixes · ${batting.runs} runs`;
    case "strikeRate":
      return `${batting.runs} runs off ${batting.balls}`;
    case "economy":
      return `${bowling.overs} ov · ${bowling.wickets} wkts`;
    case "average":
      return `${batting.runs} runs · ${batting.innings - batting.notOuts} outs`;
    case "catches":
      return `${entry.teamShortName}`;
    default:
      return entry.teamShortName;
  }
}

/**
 * @param spec       normalized spec
 * @param stats      Map<playerId, aggregated stats> (see aggregateStats)
 * @param describe   (playerId) → { name, teamId, teamShortName, teamColor }
 * @param teams      Map<teamId, team> for naming a team filter in the answer
 */
export function answerSpec(spec, stats, describe, teams = new Map()) {
  const top = spec.direction !== "bottom";
  let rows = [...stats.values()]
    .map((entry) => ({ ...entry, ...describe(entry.playerId) }))
    .filter(
      (entry) => entry.name && (spec.role ? entry.role === spec.role : true),
    )
    .filter((entry) => (spec.teamId ? entry.teamId === spec.teamId : true))
    .filter((entry) => qualifies(entry, spec.metric))
    .map((entry) => ({ ...entry, value: metricValue(entry, spec.metric) }))
    // "worst economy" is the highest number; better economy sorts first.
    .sort(
      (a, b) =>
        (spec.metric === "economy"
          ? top
            ? a.value - b.value
            : b.value - a.value
          : top
            ? b.value - a.value
            : a.value - b.value) || (a.name < b.name ? -1 : 1),
    )
    .slice(0, spec.limit);

  const rowsOut = rows.map((entry, index) => ({
    rank: index + 1,
    playerId: entry.playerId,
    name: entry.name,
    teamShortName: entry.teamShortName,
    teamColor: entry.teamColor,
    value:
      spec.metric === "economy"
        ? Math.round(entry.value * 100) / 100
        : metricValue(entry, spec.metric),
    detail: detail(entry, spec.metric),
  }));

  const team = spec.teamId ? teams.get(spec.teamId) : null;
  const leader = rowsOut[0];
  const scope = [team?.shortName ?? team?.name, spec.role ? `${spec.role}s` : null]
    .filter(Boolean)
    .join(", ");

  // "Worst economy" reads as a question about the highest economy, so say that
  // rather than claiming the cheapest bowler "leads worst economy".
  const sentence = leader
    ? (spec.metric === "economy"
      ? `${leader.name}${leader.teamShortName ? ` (${leader.teamShortName})` : ""} has the ${spec.direction === "bottom" ? "highest" : "lowest"} economy` +
        `${scope ? ` among ${scope}` : ""} at ${fmt(leader.value, spec.metric)} an over.`
      : `${leader.name}${leader.teamShortName ? ` (${leader.teamShortName})` : ""} has ${phrasing(spec).replace(/^(most|fewest|best|worst) /, "the $1 ")}` +
        `${scope ? ` among ${scope}` : ""} with ${fmt(leader.value, spec.metric)}${spec.metric === "strikeRate" ? " SR" : ""}.`)
    : `Not enough data yet${scope ? ` among ${scope}` : ""}: no player clears the minimum bar for ${phrasing(spec)}.`;

  return {
    spec,
    title: `${phrasing(spec).replace(/^./, (c) => c.toUpperCase())}${scope ? ` · ${scope}` : ""}`,
    unit: unitFor(spec.metric),
    rows: rowsOut,
    answer: sentence,
  };
}

/** A compact, model-friendly description of what can be asked. */
export function queryCatalog(teams = []) {
  return {
    metrics: METRICS,
    roles: ROLES,
    directions: ["top", "bottom"],
    teams: teams.map((team) => ({
      id: team.id,
      name: team.name,
      shortName: team.shortName,
    })),
  };
}

/** The context we send to the model: the question plus the catalog, never rows. */
export const SYSTEM_PROMPT = `You translate cricket questions into a single JSON query spec.
Return ONLY JSON: {"metric": one of METRICS, "direction": "top" | "bottom", "role": one of ROLES or null, "teamId": an id from TEAMS or null, "limit": 1-10}.
Rules:
- "best/worst economy" → metric "economy"; "best strike rate" → "strikeRate"; "most runs/wickets/sixes/fours" → that metric.
- Direction "top" means best/highest; "bottom" means worst/lowest/fewest.
- Only use team ids from TEAMS. If the question is unrelated to cricket stats or you are unsure, use metric "runs", direction "top", role null, teamId null, limit 5.
Never invent numbers; the server computes them from stored balls.`;

export { formatOvers, runRate };
