import { buildCommentary } from "./frontend/src/lib/commentary.ts";
const ball = (f) => ({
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
const events = buildCommentary({
  balls: [
    ball({ seq: 1, runs: 4 }),
    ball({ seq: 2, runs: 1 }),
    ball({ seq: 3, runs: 6 }),
    ball({ seq: 4, extra: "wide" }),
    ball({ seq: 5, runs: 2 }),
  ],
  name: (id) => id,
});
console.log(
  events
    .map((e) => `${e.seq}:${e.over}:${e.chip}`)
    .reverse()
    .join("  "),
);
