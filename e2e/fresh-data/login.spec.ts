import { expect, test } from "@playwright/test";
import { DEMO_USERNAME } from "@/server/auth/demo-account";

const WRONG_LOGIN = "The user name or password is not right.";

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
