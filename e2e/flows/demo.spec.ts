import { expect, test, type Locator, type Page } from "@playwright/test";
import { caseView, confirmation, logIn, submit, uniqueTag, type FeedbackFields } from "../helpers";

const TOM = {
  message: `I was charged twice for my order and need it fixed urgently ${uniqueTag()}`,
  rating: 1,
  channel: "web",
};
const LENA = {
  message: `My order arrived early. Thank you! ${uniqueTag()}`,
  name: "Lena Brandt",
  email: "lena.brandt@example.com",
};

const TOM_DECISION = {
  labels: ["Billing", "Negative", "High"],
  action: "Escalate to a supervisor",
  reason: "Negative billing feedback with high urgency goes to a supervisor.",
};
const LENA_DECISION = {
  labels: ["Delivery", "Positive", "Low"],
  action: "Send a thank-you",
  reason: "Positive feedback gets a thank-you.",
};

type Decision = typeof TOM_DECISION;

/** The confirmation shows nothing the rules worked out: no label, action, reason or number. */
async function sendAndConfirm(page: Page, fields: FeedbackFields, decision: Decision): Promise<void> {
  await submit(page, fields);
  await expect(confirmation(page)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Thanks, we've got it", level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: "Staff sign in" })).toHaveAttribute("href", "/login");
  const main = page.getByRole("main");
  for (const text of [...decision.labels, decision.action, decision.reason]) {
    await expect(main).not.toContainText(text);
  }
  await expect(main).not.toContainText(/\b[FC]-\d/);
}

async function numberIn(link: Locator): Promise<string> {
  const text = (await link.textContent()) ?? "";
  expect(text).toMatch(/^[FC]-\d+$/);
  return text;
}

test("Tom's and Lena's feedback reach the worklist, Explain and the case list, and Tom's case is assigned and moved on", async ({
  page,
}) => {
  await sendAndConfirm(page, TOM, TOM_DECISION);
  await sendAndConfirm(page, LENA, LENA_DECISION);
  await logIn(page);

  await page.goto("/feedback");
  // The newest rows are this test's own: the config runs one spec at a time (`workers: 1`).
  const [lenaRow, tomRow] = [page.locator("[data-item]").nth(0), page.locator("[data-item]").nth(1)];
  await expect(lenaRow).toContainText(LENA.message);
  await expect(tomRow).toContainText(TOM.message);
  for (const [row, decision] of [
    [lenaRow, LENA_DECISION],
    [tomRow, TOM_DECISION],
  ] as const) {
    await expect(row.getByRole("list", { name: "Labels" }).getByRole("listitem")).toHaveText(decision.labels);
    await expect(row.getByRole("cell", { name: decision.action, exact: true })).toBeVisible();
    await expect(row.getByRole("cell", { name: decision.reason, exact: true })).toBeVisible();
  }
  await expect(lenaRow.getByRole("cell", { name: "No case", exact: true })).toBeVisible();
  const tomCase = await numberIn(tomRow.getByRole("link", { name: /^C-\d+$/ }));
  const tomItem = await numberIn(tomRow.getByRole("link", { name: /^F-\d+$/ }));

  await tomRow.getByRole("link", { name: tomItem, exact: true }).click();
  // Open on arrival, with no click.
  const explain = page.getByRole("group").filter({ hasText: "Explain" });
  await expect(explain).toHaveAttribute("open", "");
  await expect(explain.getByText("Rule 1", { exact: true })).toBeVisible();
  await expect(explain).toContainText('Billing from "charged"');
  await expect(explain).toContainText("Negative from the rating 1");
  await expect(explain).toContainText('High from "urgently"');

  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Cases" }).click();
  const head = page.locator("[data-case]").first();
  await expect(head.getByRole("link", { name: /^C-\d+$/ })).toHaveText(tomCase);
  for (const cell of ["Escalated", "New", "Unassigned"]) {
    await expect(head.getByRole("cell", { name: cell, exact: true })).toBeVisible();
  }

  await head.getByRole("link", { name: tomCase, exact: true }).click();
  const view = caseView(page);
  await expect(view.currentStage).toHaveText("New");
  await expect(view.ownerChoice).toHaveValue("");
  await expect(view.ownerChoice.locator("option:checked")).toHaveText("Choose a person");
  await expect(view.moves).toHaveText(["Move to In progress", "Move to Resolved"]);

  await view.ownerChoice.selectOption("Maya Chen");
  await page.getByRole("button", { name: "Assign" }).click();
  await expect(view.owner).toHaveText("Maya Chen");
  await expect(view.ownerChoice).toHaveValue("Maya Chen");
  // Shown after the page has taken the new owner, so the line outlives that refresh.
  await expect(view.outcome("Assigned to Maya Chen")).toBeVisible();

  await page.getByRole("button", { name: "Move to In progress" }).click();
  await expect(view.currentStage).toHaveText("In progress");
  await expect(view.moves).toHaveText(["Move to New", "Move to Resolved"]);
  await expect(view.owner).toHaveText("Maya Chen");
  await expect(view.outcome("Moved to In progress")).toBeVisible();
  await expect(view.outcome("Assigned to Maya Chen")).toHaveCount(0);

  await page.getByRole("link", { name: tomItem, exact: true }).click();
  await expect(page.getByRole("heading", { name: `Feedback item ${tomItem}` })).toBeVisible();
  await expect(page.getByText(TOM.message, { exact: true })).toBeVisible();
});
