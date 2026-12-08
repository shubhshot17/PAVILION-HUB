export default async function run(page, ui) {
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });

  const res = await page.goto(
    "http://localhost:5174/matches/6b17c4a954a19596667b8c0e",
    { waitUntil: "domcontentloaded" },
  );
  await page.waitForTimeout(1500);
  const tree = await ui.snapshot({ full: true });
  const body = await page.evaluate(() => document.body.innerText);
  const commentaryHeading = body.includes("Commentary");
  const feedItems = await page.evaluate(
    () => document.querySelectorAll("ol > li").length,
  );
  return {
    status: res && res.status(),
    title: await page.title(),
    bodyChars: body.length,
    commentaryHeading,
    feedItems,
    snippet: body.slice(0, 600),
    tree: tree.slice(0, 1500),
    errors,
  };
}
