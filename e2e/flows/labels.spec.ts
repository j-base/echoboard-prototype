import { expect, test } from "@playwright/test";
import { confirmation, logIn, submit, uniqueTag } from "../helpers";

const EXAMPLES = [
  { message: "Just saying hello.", labels: ["Support", "Neutral", "Low"], action: "No action" },
  {
    message: "Lovely sofa, shame about the price.",
    rating: 2,
    labels: ["Billing", "Negative", "Medium"],
    action: "Open a case",
  },
  { message: "Delivered on Tuesday.", rating: 5, labels: ["Delivery", "Positive", "Low"], action: "Send a thank-you" },
  {
    message: "My parcel is late and I am furious. I need it urgently.",
    labels: ["Delivery", "Negative", "High"],
    action: "Open a case",
  },
  {
    message: "I need to change my delivery address urgently.",
    labels: ["Delivery", "Neutral", "High"],
    action: "Open a case",
  },
  {
    message: "The chocolate tin arrived with the wrong price.",
    labels: ["Billing", "Negative", "Medium"],
    action: "Open a case",
  },
];

test.beforeEach(async ({ page }) => {
  await logIn(page);
});

for (const { message, rating, labels, action } of EXAMPLES) {
  test(`the worklist row for "${message}" shows its labels and action`, async ({ page }) => {
    const tagged = `${message} ${uniqueTag()}`;
    await submit(page, { message: tagged, rating });
    await expect(confirmation(page)).toBeVisible();

    await page.goto("/feedback");
    const row = page.locator("[data-item]").filter({ hasText: tagged });
    await expect(row.getByRole("list", { name: "Labels" }).getByRole("listitem")).toHaveText(labels);
    await expect(row.getByRole("cell", { name: action, exact: true })).toBeVisible();
  });
}
