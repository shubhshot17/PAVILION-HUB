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
const [a, b] = await call("GET", "/teams");
const squad = (id) =>
  call("GET", `/teams/${id}`).then((t) => t.players.slice(0, 4));
const [pa, pb] = [await squad(a.id), await squad(b.id)];
const match = await call("POST", "/matches", {
  teamAId: a.id,
  teamBId: b.id,
  overs: 5,
  title: `QA ticker ${Date.now()}`,
});
await call("POST", `/matches/${match.id}/start`, {
  tossWinnerId: a.id,
  tossDecision: "bat",
  playingXI: { [a.id]: pa.map((p) => p.id), [b.id]: pb.map((p) => p.id) },
  strikerId: pa[0].id,
  nonStrikerId: pa[1].id,
  bowlerId: pb[0].id,
});
// 4, 1, wide, 6, 2 — the wide must not advance the over number.
for (const [runs, extra] of [
  [4, null],
  [1, null],
  [0, "wide"],
  [6, null],
  [2, null],
]) {
  await call("POST", `/matches/${match.id}/balls`, { runs, extra });
}
console.log(match.id);
