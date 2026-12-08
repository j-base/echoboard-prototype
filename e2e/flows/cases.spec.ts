import { expect, test } from "@playwright/test";
import { caseView, logIn } from "../helpers";

// A seed complaint whose case starts new and unowned; no other spec moves this case.
const SEED_MESSAGE = "The ceramic vase is damaged at the base and leaks. Very disappointed.";
const REFUSED = "That change could not be made. Reload the page and try again.";

// A retry would find the seed case already moved and fail on that instead of the first failure.
test.describe.configure({ retries: 0 });

test.beforeEach(async ({ page }) => {
  await logIn(page);
  await page.goto("/feedback");
  const seedRow = page.locator("[data-item]").filter({ hasText: SEED_MESSAGE });
  await seedRow.getByRole("link", { name: /^C-\d+$/ }).click();
  await expect(page).toHaveURL(/\/cases\/\d+$/);
});

test("an unowned case moved from New to Resolved, then to In progress, still has no owner", async ({ page }) => {
  const view = caseView(page);
  await expect(view.currentStage).toHaveText("New");
  await expect(view.owner).toHaveText("Unassigned");

  await page.getByRole("button", { name: "Move to Resolved" }).click();
  await expect(view.currentStage).toHaveText("Resolved");
  await expect(view.owner).toHaveText("Unassigned");

  await page.getByRole("button", { name: "Move to In progress" }).click();
  await expect(view.currentStage).toHaveText("In progress");
  await page.reload();
  await expect(view.currentStage).toHaveText("In progress");
  await expect(view.owner).toHaveText("Unassigned");
});

test("Assign with no person chosen shows the error and leaves the case unowned", async ({ page }) => {
  const view = caseView(page);
  await expect(view.ownerChoice).toHaveValue("");

  await page.getByRole("button", { name: "Assign" }).click();

  await expect(page.getByRole("alert").filter({ hasText: REFUSED })).toBeVisible();
  await page.reload();
  await expect(view.owner).toHaveText("Unassigned");
});
