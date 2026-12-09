import { expect, test, type Page } from "@playwright/test";
import { addDays, today } from "@/lib/local-date";
import { confirmation, logIn, readCount, submit, uniqueTag } from "../helpers";

const WRONG_ORDER = "The from date must be on or before the to date.";
const DAYS_IN_RANGE = 7;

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

const dates = (page: Page) => page.getByRole("combobox", { name: "Dates" });

async function showLastSevenDays(page: Page): Promise<void> {
  await dates(page).selectOption("7d");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page).toHaveURL(/[?&]range=7d(&|$)/);
}

async function lastSevenDayFigures(page: Page) {
  const days = page.locator("[data-day]");
  await expect(days).toHaveCount(DAYS_IN_RANGE);
  return {
    billing: await readCount(page.getByTestId("count-theme-billing")),
    delivery: await readCount(page.getByTestId("count-theme-delivery")),
    today: await readCount(days.last(), "data-count"),
  };
}

test("after a return through the rail, all dates and the last 7 days count Tom's and Lena's new items, on today's bar", async ({
  page,
  context,
}) => {
  await logIn(page);
  const allDatesTotal = await readCount(page.getByTestId("count-total"));
  await showLastSevenDays(page);
  const before = await lastSevenDayFigures(page);

  const customer = await context.newPage();
  for (const fields of [TOM, LENA]) {
    await submit(customer, fields);
    await expect(confirmation(customer)).toBeVisible();
  }

  const rail = page.getByRole("navigation", { name: "Main" });
  await rail.getByRole("link", { name: "Dashboard" }).click();
  await expect(page).toHaveURL("/dashboard");
  await expect(dates(page)).toHaveValue("all");
  expect(await readCount(page.getByTestId("count-total"))).toBe(allDatesTotal + 2);
  await expect(rail.getByRole("link", { name: "Dashboard" })).toHaveAttribute("aria-current", "page");
  await showLastSevenDays(page);
  expect(await lastSevenDayFigures(page)).toEqual({
    billing: before.billing + 1,
    delivery: before.delivery + 1,
    today: before.today + 2,
  });
  await expect(page.locator("[data-day]").last()).toHaveAttribute("data-today", "true");
  await expect(page.getByText("Today", { exact: true })).toBeVisible();
});

// Three days either side, so today stays inside the range and short of its end even across midnight.
test("chosen dates that run past today mark today's bar where it falls and label it Today", async ({ page }) => {
  await logIn(page);
  const now = today();
  await page.goto(`/dashboard?range=custom&from=${addDays(now, -3)}&to=${addDays(now, 3)}`);

  const days = page.locator("[data-day]");
  await expect(days).toHaveCount(DAYS_IN_RANGE);
  await expect(page.locator("[data-today]")).toHaveCount(1);
  await expect(days.last()).not.toHaveAttribute("data-today");
  await expect(page.getByText("Today", { exact: true })).toBeVisible();
});

test("chosen dates in the wrong order show the error, keep the choice and show no counts", async ({
  page,
}) => {
  await logIn(page);
  await dates(page).selectOption("custom");
  await page.getByLabel("From", { exact: true }).fill("2026-03-10");
  await page.getByLabel("To", { exact: true }).fill("2026-03-01");
  await page.getByRole("button", { name: "Apply" }).click();

  await expect(page.getByRole("alert").filter({ hasText: WRONG_ORDER })).toBeVisible();
  await expect(dates(page)).toHaveValue("custom");
  await expect(page.getByLabel("From", { exact: true })).toHaveValue("2026-03-10");
  await expect(page.getByLabel("To", { exact: true })).toHaveValue("2026-03-01");
  await expect(page.locator('[data-testid^="count-"]')).toHaveCount(0);
  await expect(page.locator("[data-day]")).toHaveCount(0);
});
