import { expect, test, type Locator } from "@playwright/test";
import { SENTIMENTS, THEMES } from "@/lib/domain";
import { DEMO_USERNAME } from "@/server/auth/demo-account";
import { logIn, readCount } from "../helpers";

const WRONG_LOGIN = "The user name or password is not right.";
const SEED_ITEMS = 50;
// The seed spreads its items over the 42 days before the start; the start day is the 43rd.
const SEED_DAYS = 43;

async function sumOfCounts(counts: readonly Locator[], attribute?: string): Promise<number> {
  let sum = 0;
  for (const count of counts) sum += await readCount(count, attribute);
  return sum;
}

test("the demo login opens the dashboard on every day with the 50 seed items by theme, by sentiment and on 43 daily trend points", async ({
  page,
}) => {
  await logIn(page);

  await expect(page).toHaveURL("/dashboard");
  await expect(page.getByRole("combobox", { name: "Dates" })).toHaveValue("all");
  expect(await readCount(page.getByTestId("count-total"))).toBe(SEED_ITEMS);
  expect(await sumOfCounts(THEMES.map((theme) => page.getByTestId(`count-theme-${theme}`)))).toBe(SEED_ITEMS);
  expect(await sumOfCounts(SENTIMENTS.map((value) => page.getByTestId(`count-sentiment-${value}`)))).toBe(SEED_ITEMS);

  const points = page.locator("[data-day]");
  await expect(points).toHaveCount(SEED_DAYS);
  expect(await sumOfCounts(await points.all(), "data-count")).toBe(SEED_ITEMS);
});

test("a wrong password stays on the login page with the error, a cleared password and no session", async ({
  page,
  context,
}) => {
  await page.goto("/login");
  await page.getByRole("textbox", { name: "User name" }).fill(DEMO_USERNAME);
  const password = page.getByLabel("Password", { exact: true });
  await password.fill("not-the-password");
  await page.getByRole("button", { name: "Log in" }).click();

  await expect(page.getByRole("alert").filter({ hasText: WRONG_LOGIN })).toBeVisible();
  await expect(page).toHaveURL("/login");
  await expect(password).toHaveValue("");
  expect(await context.cookies()).toEqual([]);
});
