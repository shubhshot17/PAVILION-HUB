// Creates a short live match via the API so the scorer page can be inspected.
const BASE = "http://localhost:3000/api";
async function call(method, path, body) {
  const res = await fetch(BASE + path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok)
    throw new Error(
      `${method} ${path} -> ${res.status} ${JSON.stringify(data)}`,
    );
  return data;
}

const stamp = Date.now().toString(36);
const teams = await call("GET", "/teams");
let [a, b] = teams;
if (!a || !b)
  throw new Error("Need two teams in the database to build a QA match");

const squad = (teamId) =>
  call("GET", `/teams/${teamId}`).then((t) => t.players.slice(0, 4));
const [pa, pb] = [await squad(a.id), await squad(b.id)];
if (pa.length < 4 || pb.length < 4)
  throw new Error("Teams need at least 4 players");

const match = await call("POST", "/matches", {
  teamAId: a.id,
  teamBId: b.id,
  overs: 5,
  title: `QA commentary ${stamp}`,
});
await call("POST", `/matches/${match.id}/start`, {
  tossWinnerId: a.id,
  tossDecision: "bat",
  playingXI: { [a.id]: pa.map((p) => p.id), [b.id]: pb.map((p) => p.id) },
  strikerId: pa[0].id,
  nonStrikerId: pa[1].id,
  bowlerId: pb[0].id,
});
for (const [runs, extra] of [
  [4, null],
  [1, null],
  [6, null],
  [0, "wide"],
  [2, null],
]) {
  await call("POST", `/matches/${match.id}/balls`, { runs, extra });
}
console.log(
  JSON.stringify({
    id: match.id,
    url: `http://localhost:5174/matches/${match.id}/score`,
  }),
);
