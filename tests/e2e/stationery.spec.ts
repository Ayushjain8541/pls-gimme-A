import { test, expect } from "@playwright/test";
import { portablePaper } from "../fixtures/portable-paper";

test("open a paper from the folder, fold it, compare answers and stamp the cover", async ({
  page,
  request,
  baseURL,
}) => {
  const code = "PF" + Date.now().toString(36).toUpperCase();
  const headers = { origin: baseURL! };
  const created = await request.post("/api/modules", {
    headers,
    data: { code, title: "Computer Organisation" },
  });
  const { id } = await created.json();
  const paper = await request.post(`/api/modules/${id}/json-import/confirm`, {
    headers,
    data: { text: JSON.stringify(portablePaper()) },
  });
  expect(paper.ok()).toBeTruthy();
  const { id: paperId } = await paper.json();
  await page.goto("/");
  const folder = page.locator(`[data-folder="${id}"]`);
  await folder.getByRole("button", { name: /Folder colour/ }).click();
  await page.getByRole("button", { name: "Sage" }).click();
  await expect(folder).toHaveClass(/f2/);
  await folder.getByRole("button", { name: /Browse/ }).click();
  await folder.locator(`[data-leaf="${paperId}"] .leaf-print`).click();
  await page.getByRole("button", { name: "Fold corner for review" }).click();
  await expect(
    page.getByRole("button", { name: "Unfold corner" }),
  ).toBeEnabled();
  await page.getByRole("radio", { name: "B 255" }).check();
  await page.getByRole("button", { name: "Submit answer" }).click();
  await expect(page.getByRole("heading", { name: "Incorrect" })).toBeVisible();
  await expect(page.locator(".exam .pen.incorrect").first()).toBeVisible();
  await page.getByRole("button", { name: "Next question" }).click();
  await page
    .getByLabel("Your answer")
    .fill("Zero takes up one of the positive codes.");
  await page.getByRole("button", { name: "Submit answer" }).click();
  await page.getByRole("button", { name: "Compare on tracing paper" }).click();
  const slider = page.getByRole("slider");
  await slider.press("ArrowUp");
  await expect(slider).toHaveValue("51");
  const track = page.locator(".trace-track");
  await expect(track).toBeVisible();
  const grip = await page.locator(".crease").boundingBox();
  const layer = await page.locator(".trace-layers").boundingBox();
  const x = grip!.x + grip!.width / 2,
    y = grip!.y + grip!.height / 2;
  expect(Math.abs(y - layer!.y - layer!.height * 0.49)).toBeLessThan(2);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y - layer!.height * 0.2, { steps: 8 });
  await page.mouse.up();
  expect(Number(await slider.inputValue())).toBeGreaterThan(65);
  expect(Number(await slider.inputValue())).toBeLessThan(77);
  await page.getByRole("button", { name: "Side by side" }).click();
  await expect(
    page.getByRole("region", { name: "Submitted answer" }),
  ).toContainText("positive codes");
  await page.getByRole("button", { name: "Close comparison" }).click();
  await page
    .getByRole("button", { name: "View summary", exact: true })
    .last()
    .click();
  await expect(page.locator(".result-stack .ink-stamp")).toHaveText(
    "Completed",
  );
  await expect(page.locator(".ink-total")).toContainText("0 / 1");
  await page.getByRole("button", { name: "Replay stamp" }).click();
  await page.getByRole("link", { name: "GimmeA home" }).click();
  await expect(folder).toHaveClass(/f2/);
  await page.getByRole("button", { name: /Mistake book/ }).click();
  await page.getByRole("tab", { name: /Folded/ }).click();
  await page
    .getByRole("tabpanel", { name: /Folded/ })
    .getByRole("link", { name: new RegExp(code + " · Question 1") })
    .click();
  await expect(
    page.getByRole("button", { name: "Unfold corner" }),
  ).toBeVisible();
});

test("thumb through a folder without opening a paper until it is picked", async ({
  page,
  request,
  baseURL,
}) => {
  const headers = { origin: baseURL! };
  const code = "FAN" + Date.now().toString(36).toUpperCase();
  const moduleResponse = await request.post("/api/modules", {
    headers,
    data: { code, title: "Computer Organisation" },
  });
  const { id } = await moduleResponse.json();
  for (const title of ["Midterm", "Final", "Mock exam", "Tutorial"]) {
    const response = await request.post(
      `/api/modules/${id}/json-import/confirm`,
      {
        headers,
        data: { text: JSON.stringify({ ...portablePaper(), title }) },
      },
    );
    expect(response.ok()).toBeTruthy();
  }
  await page.goto("/");
  const folder = page.locator(`[data-folder="${id}"]`);
  const toggle = folder.getByRole("button", { name: /Browse/ });
  await toggle.click();
  const topSheet = folder.locator('[data-slot="0"]');
  await expect(topSheet.locator(".exam-name")).toHaveText("Tutorial");
  await expect(folder.locator(".leaf-print")).toHaveText([
    "Tutorial",
    "Mock exam",
    "Final",
  ]);
  const lifts = () =>
    folder
      .locator(".leaf-link")
      .evaluateAll((links) =>
        links.map((link) =>
          Math.round(
            new DOMMatrixReadOnly(
              getComputedStyle(link).transform === "none"
                ? undefined
                : getComputedStyle(link).transform,
            ).m42,
          ),
        ),
      );
  await folder.locator(".leaf-print").last().hover();
  await expect.poll(lifts).toEqual([0, 0, -10]);
  await folder.locator(".leaf-print").nth(1).hover();
  await expect.poll(lifts).toEqual([0, -10, 0]);
  await toggle.press("ArrowRight");
  await expect(topSheet.locator(".exam-name")).toHaveText("Mock exam");
  await folder.getByRole("button", { name: "Previous paper" }).click();
  await expect(topSheet.locator(".exam-name")).toHaveText("Tutorial");
  await topSheet.locator(".exam-name").hover();
  const rect = await topSheet.locator(".exam-name").boundingBox();
  const x = rect!.x + rect!.width / 2,
    y = rect!.y + rect!.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 61, y, { steps: 8 });
  await page.mouse.up();
  await expect(topSheet.locator(".exam-name")).toHaveText("Mock exam");
  await expect(page).toHaveURL("/");
  await topSheet.locator(".exam-name").click();
  await expect(page.locator(".practice-heading")).toContainText("Mock exam");
});
