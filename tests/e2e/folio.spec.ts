import { test, expect } from "@playwright/test";
import { portablePaper } from "../fixtures/portable-paper";

test("resume, find a mistake and correct it on mobile", async ({
  page,
  request,
  baseURL,
}) => {
  const code = "FOLIO" + Date.now();
  const headers = { origin: baseURL! };
  const created = await request.post("/api/modules", {
    headers,
    data: { code, title: "Computer Organisation" },
  });
  expect(created.ok()).toBeTruthy();
  const { id } = await created.json();
  const paper = await request.post(`/api/modules/${id}/json-import/confirm`, {
    headers,
    data: { text: JSON.stringify(portablePaper()) },
  });
  expect(paper.ok()).toBeTruthy();
  const paperId = (await paper.json()).id;
  await page.goto("/");
  await page.getByRole("button", { name: "Search library" }).click();
  await page.getByRole("searchbox").fill(code);
  await page.getByRole("link", { name: /Practice paper/ }).click();
  await expect(page).toHaveURL(new RegExp(paperId));
  await page.getByRole("radio", { name: "B 255" }).check();
  await page.getByRole("button", { name: "Submit answer" }).click();
  await expect(page.getByRole("heading", { name: "Incorrect" })).toBeVisible();
  await page.getByRole("button", { name: "Next question" }).click();
  await page.getByLabel("Your answer").fill("Partial working");
  await page.getByRole("link", { name: "GimmeA home" }).click();
  await page.getByRole("link", { name: "Resume question 19(a)" }).click();
  await expect(page.getByLabel("Your answer")).toHaveValue("Partial working");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: /Answer sheet/ }).click();
  await expect(
    page
      .getByRole("dialog")
      .getByRole("button", { name: "Go to question 19(a)" }),
  ).toHaveAttribute("aria-current", "step");
  await page.getByRole("button", { name: "Close answer sheet" }).click();
  await page.getByRole("button", { name: /Mistake book/ }).click();
  await page
    .getByRole("link", { name: new RegExp(code + " · Question 1") })
    .click();
  await page.getByRole("button", { name: "Try again" }).click();
  await page.getByRole("radio", { name: "A 127" }).check();
  await page.getByRole("button", { name: "Submit answer" }).click();
  await expect(
    page.getByRole("heading", { name: "Correct", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: /Mistake book/ }).click();
  await expect(
    page.getByRole("dialog").getByText(new RegExp(code)),
  ).toHaveCount(0);
});
