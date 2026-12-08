export default async function run(page, ui) {
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });

  await page.waitForTimeout(2000);
  const body = await page.evaluate(() => document.body.innerText);
  const tickerIndex = body.indexOf("COMMENTARY");
  const ticker =
    tickerIndex >= 0 ? body.slice(tickerIndex, tickerIndex + 500) : null;
  const runPad = await page.evaluate(
    () =>
      [...document.querySelectorAll("button")].filter(
        (b) => b.textContent.trim() === "OUT",
      ).length,
  );
  return { hasTicker: tickerIndex >= 0, runPad, ticker, errors };
}
