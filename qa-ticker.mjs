export default async function run(page, ui) {
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error" && !m.text().includes("401"))
      errors.push(m.text());
  });
  await page.waitForTimeout(2000);
  const rows = await page.evaluate(() =>
    [...document.querySelectorAll("ol > li")].map((li) =>
      li.innerText.replace(/\n+/g, " | "),
    ),
  );
  return { rows, errors };
}
