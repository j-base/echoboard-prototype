import { expect, test } from "@playwright/test";

// Signed out throughout: these pages are the customer's, with one quiet link to the staff side.

test("the form's Staff sign in link opens the login page, whose own link leads back to the form", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Staff sign in" }).click();

  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Staff sign in" })).toHaveCount(0);

  await page.getByRole("link", { name: "Back to the feedback form" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { name: "Leave feedback" })).toBeVisible();
});

test("signed out, an unknown address offers the form and the staff sign-in, not the dashboard", async ({ page }) => {
  const response = await page.goto("/no-such-page");

  expect(response?.status()).toBe(404);
  await expect(page.getByRole("link", { name: "Go to the feedback form" })).toHaveAttribute("href", "/");
  await expect(page.getByRole("link", { name: "Staff sign in" })).toHaveAttribute("href", "/login");
  await expect(page.getByRole("link", { name: "Go to the dashboard" })).toHaveCount(0);
});

test("the rating scale says what its ends mean, and each choice is still named by its number", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("group", { name: "Rating" })).toHaveAccessibleDescription("1 = poor, 5 = great");
  await expect(page.getByRole("radio", { name: "1", exact: true })).toBeVisible();
  await expect(page.getByRole("radio", { name: "5", exact: true })).toBeVisible();
});
