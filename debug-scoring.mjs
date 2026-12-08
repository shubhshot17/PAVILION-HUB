import { computeInnings } from "./frontend/src/lib/scoring.ts";
const ball = (f = {}) => ({
  innings: 0,
  seq: 1,
  strikerId: "s",
  nonStrikerId: "n",
  bowlerId: "b",
  runs: 0,
  extra: null,
  wicket: null,
  ...f,
});
const r = computeInnings(
  [
    ball({ runs: 4 }),
    ball({ runs: 1 }),
    ball({ extra: "wide", runs: 1, strikerId: "n", nonStrikerId: "s" }),
    ball({ extra: "legbye", runs: 1 }),
    ball({ strikerId: "n", nonStrikerId: "s", runs: 1 }),
  ],
  {
    battingTeamId: "A",
    bowlingTeamId: "B",
    xiSize: 11,
    maxBalls: 12,
    target: null,
    closed: false,
    name: (id) => id.toUpperCase(),
  },
);
console.log(JSON.stringify(r.batting, null, 1));
console.log(
  "runs",
  r.runs,
  "legalBalls",
  r.legalBalls,
  "extras",
  JSON.stringify(r.extras),
);
