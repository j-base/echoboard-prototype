import { expect, test } from "@playwright/test";
import { CASE_STATUS_LABELS } from "@/lib/domain";
import { logIn } from "../helpers";

const ANALYST_SCREENS = ["/dashboard", "/feedback", "/feedback/1", "/cases", "/cases/1", "/feedback/99999", "/cases/99999"];
const NOT_FOUND = [
  { path: "/feedback/99999", text: "No feedback item F-99999", list: "Go to the feedback list", href: "/feedback" },
  { path: "/feedback/01", text: "No feedback item at this address", list: "Go to the feedback list", href: "/feedback" },
  { path: "/cases/99999", text: "No case C-99999", list: "Go to the case list", href: "/cases" },
  { path: "/cases/01", text: "No case at this address", list: "Go to the case list", href: "/cases" },
];
// The seed leaves at least this many cases in each status.
const SEED_CASES_PER_STATUS = 2;

test.beforeEach(async ({ page }) => {
  await logIn(page);
});

for (const path of ANALYST_SCREENS) {
  test(`${path} shows the rail with the Echoboard name, its three sections and Sign out`, async ({ page }) => {
    await page.goto(path);

    const rail = page.getByRole("navigation", { name: "Main" });
    await expect(rail.getByText("Echoboard", { exact: true })).toBeVisible();
    await expect(rail.getByRole("link")).toHaveText(["Dashboard", "Feedback", "Cases"]);
    await expect(rail.getByRole("button", { name: "Sign out" })).toBeVisible();
  });
}

for (const { path, text, list, href } of NOT_FOUND) {
  test(`${path} is not found, with a link to its list`, async ({ page }) => {
    const response = await page.goto(path);

    expect(response?.status()).toBe(404);
    await expect(page.getByText(text, { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: list })).toHaveAttribute("href", href);
  });
}

test("an unknown address is not found, under the Echoboard name, with the signed-in way back to the dashboard", async ({
  page,
}) => {
  const response = await page.goto("/no-such-page");

  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Not found" })).toBeVisible();
  await expect(page.getByRole("banner").getByText("Echoboard", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Go to the dashboard" })).toHaveAttribute("href", "/dashboard");
  await expect(page.getByRole("link", { name: "Staff sign in" })).toHaveCount(0);
});

test("the feedback list's heading counts its rows", async ({ page }) => {
  await page.goto("/feedback");

  const rows = await page.locator("[data-item]").count();
  expect(rows).toBeGreaterThan(1);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Feedback · ${rows} items`);
});

test("the case list shows seed cases in every status", async ({ page }) => {
  await page.goto("/cases");

  for (const status of Object.values(CASE_STATUS_LABELS)) {
    const rows = page.locator("[data-case]").filter({ has: page.getByRole("cell", { name: status, exact: true }) });
    expect(await rows.count(), status).toBeGreaterThanOrEqual(SEED_CASES_PER_STATUS);
  }
});
