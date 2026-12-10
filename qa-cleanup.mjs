dcfg
const BASE = "http://localhost:3000/api";
const res = await fetch(`${BASE}/matches/6b17c70c54a19596667b8c36`, {
  method: "DELETE",
});
console.log("delete QA match ->", res.status);
const list = await fetch(`${BASE}/matches`).then((r) => r.json());
console.log("matches remaining:", list.length);
