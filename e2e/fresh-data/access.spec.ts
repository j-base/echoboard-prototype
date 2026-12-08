import { expect, test } from "@playwright/test";
import { logIn } from "../helpers";

// The rail's line and a tile's hook: present when signed in, so their absence below means something.
const RAIL_MARKER = "Signed in as";
const PAGE_MARKER = "count-total";

// A browser lands on the login page even when a page renders before its redirect, so this reads the
// unfollowed answer, where the layout's rail or the page's counts would show.
test("with no session, the dashboard redirects to the login page and sends none of its content", async ({
  request,
}) => {
  const response = await request.get("/dashboard", { maxRedirects: 0 });

  expect(response.status()).toBe(307);
  expect(response.headers().location).toMatch(/\/login$/);
  const body = await response.text();
  expect(body).not.toContain(RAIL_MARKER);
  expect(body).not.toContain(PAGE_MARKER);
});

test("signed in, the same request carries the rail and the counts", async ({ page }) => {
  await logIn(page);

  const response = await page.request.get("/dashboard", { maxRedirects: 0 });

  expect(response.status()).toBe(200);
  const body = await response.text();
  expect(body).toContain(RAIL_MARKER);
  expect(body).toContain(PAGE_MARKER);
});

// A move inside the analyst pages keeps the layout and renders only the page, so the page's own check
// is the one that stops it once the session has gone.
test("after the session ends, a move through the rail lands on the login page with no counts", async ({
  page,
}) => {
  await logIn(page);
  await page.goto("/dashboard?range=7d");
  await expect(page.getByTestId(PAGE_MARKER)).toBeVisible();
  await page.context().clearCookies();

  await page.getByRole("link", { name: "Dashboard" }).click();

  await page.waitForURL(/\/login$/);
  await expect(page.getByTestId(PAGE_MARKER)).toHaveCount(0);
});
