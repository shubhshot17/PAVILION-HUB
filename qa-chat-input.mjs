export default async function run(page, ui) {
  await page.goto("http://localhost:5180/stats", {
    waitUntil: "domcontentloaded",
  });
  await page.waitForTimeout(3000);

  const readPanel = () =>
    page.evaluate(() => {
      const heading = [...document.querySelectorAll("div")].find(
        (el) => el.textContent?.trim() === "Ask the scorecard",
      );
      return heading?.closest(".rounded-2xl")?.innerText ?? null;
    });

  // Drive the real input path: type a question, press the Ask button.
  const box = page.getByLabel("Ask a cricket stats question");
  await box.fill("who has the worst economy?");
  await page.getByRole("button", { name: "Ask" }).click();
  await page.waitForTimeout(3000);
  const first = await readPanel();

  // Then a team-qualified question through the same input.
  await box.fill("top 3 wicket takers for T2");
  await page.getByRole("button", { name: "Ask" }).click();
  await page.waitForTimeout(3000);
  const second = await readPanel();

  return { first, second };
}
