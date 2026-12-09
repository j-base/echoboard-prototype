import { expect, test } from "@playwright/test";
import { caseView, confirmation, logIn, submit, uniqueTag } from "../helpers";

// A seed complaint whose case starts new and unowned; no other spec moves this case.
const SEED_MESSAGE = "The ceramic vase is damaged at the base and leaks. Very disappointed.";
const NO_OWNER_CHOSEN = "Choose a person, then press Assign.";

// A retry would find the seed case already moved and fail on that instead of the first failure.
test.describe.configure({ retries: 0 });

test.beforeEach(async ({ page }) => {
  await logIn(page);
  await page.goto("/feedback");
  const seedRow = page.locator("[data-item]").filter({ hasText: SEED_MESSAGE });
  await seedRow.getByRole("link", { name: /^C-\d+$/ }).click();
  await expect(page).toHaveURL(/\/cases\/\d+$/);
});

test("an unowned case moved from New to Resolved, then to In progress, still has no owner, and the move ends an earlier ask for a person", async ({
  page,
}) => {
  const view = caseView(page);
  const askForPerson = page.getByRole("alert").filter({ hasText: NO_OWNER_CHOSEN });
  await expect(view.currentStage).toHaveText("New");
  await expect(view.owner).toHaveText("Unassigned");
  await page.getByRole("button", { name: "Assign" }).click();
  await expect(askForPerson).toBeVisible();

  await page.getByRole("button", { name: "Move to Resolved" }).click();
  await expect(view.currentStage).toHaveText("Resolved");
  await expect(view.owner).toHaveText("Unassigned");
  await expect(view.outcome("Moved to Resolved")).toBeVisible();
  await expect(askForPerson).toHaveCount(0);

  await page.getByRole("button", { name: "Move to In progress" }).click();
  await expect(view.currentStage).toHaveText("In progress");
  await page.reload();
  await expect(view.currentStage).toHaveText("In progress");
  await expect(view.owner).toHaveText("Unassigned");
});

test("Assign with no person chosen asks for one and leaves the case unowned", async ({ page }) => {
  const view = caseView(page);
  await expect(view.ownerChoice).toHaveValue("");

  await page.getByRole("button", { name: "Assign" }).click();

  await expect(page.getByRole("alert").filter({ hasText: NO_OWNER_CHOSEN })).toBeVisible();
  await page.reload();
  await expect(view.owner).toHaveText("Unassigned");
});

// With script off the browser posts each form itself and the page comes back already holding the
// outcome, as it does for a press made before the page's script has loaded.
test.describe("with script off", () => {
  test.use({ javaScriptEnabled: false });

  // A case of each test's own, so the seed case stays as the tests above expect to find it.
  test.beforeEach(async ({ page }) => {
    const message = `I was charged twice for my order and need it fixed urgently ${uniqueTag()}`;
    await submit(page, { message, rating: 1 });
    await expect(confirmation(page)).toBeVisible();
    await page.goto("/feedback");
    await page.locator("[data-item]").filter({ hasText: message }).getByRole("link", { name: /^C-\d+$/ }).click();
    await expect(caseView(page).owner).toHaveText("Unassigned");
  });

  test("Assign with no person chosen asks for one and leaves the case unowned", async ({ page }) => {
    await page.getByRole("button", { name: "Assign" }).click();

    await expect(page.getByRole("alert").filter({ hasText: NO_OWNER_CHOSEN })).toBeVisible();
    await expect(caseView(page).owner).toHaveText("Unassigned");
  });

  test("Assign with a person chosen shows the new owner and says so", async ({ page }) => {
    const view = caseView(page);
    await view.ownerChoice.selectOption("Ravi Menon");
    await page.getByRole("button", { name: "Assign" }).click();

    await expect(view.outcome("Assigned to Ravi Menon")).toBeVisible();
    await expect(view.owner).toHaveText("Ravi Menon");
  });

  test("a move shows the new stage and says so", async ({ page }) => {
    const view = caseView(page);
    await page.getByRole("button", { name: "Move to In progress" }).click();

    await expect(view.outcome("Moved to In progress")).toBeVisible();
    await expect(view.currentStage).toHaveText("In progress");
  });
});
