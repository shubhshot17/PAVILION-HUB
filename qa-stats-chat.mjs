export default async function run(page, ui) {
  await page.goto("http://localhost:5180/stats", {
    waitUntil: "domcontentloaded",
  });
  await page.waitForTimeout(3000);

  // The sidebar header proves the component mounted.
  const hasSidebar = await page.getByText("Ask the scorecard").count();
  const snapshot = await ui.snapshot();

  // Click the first shortcut chip ("Most runs") inside the sidebar.
  const chip = snapshot.match(/@(e\d+) button "Most runs"/)?.[1];
  let afterClick = null;
  if (chip) {
    await ui.click(chip);
    await page.waitForTimeout(2500);
    afterClick = await ui.snapshot();
  }

  // Read the rendered answer text out of the DOM.
  const answerText = await page.evaluate(() => {
    const panel = [...document.querySelectorAll("aside div, div")].find((el) =>
      el.textContent?.includes("Ask the scorecard"),
    );
    return panel ? panel.innerText.slice(0, 1500) : null;
  });

  return {
    url: page.url(),
    hasSidebar,
    chipFound: Boolean(chip),
    afterClick,
    answerText,
  };
}
