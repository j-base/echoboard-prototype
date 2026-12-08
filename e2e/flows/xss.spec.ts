import { expect, test, type Page } from "@playwright/test";
import { confirmation, logIn, submit, uniqueTag } from "../helpers";

const MARKUP = `<script>window.__xss=1</script><img src=x onerror="window.__xss=2">`;

/** Read after a full load, which waits for the broken image, so an onerror handler has had its turn. */
const xssMark = (page: Page) => page.evaluate(() => (window as Window & { __xss?: unknown }).__xss);

test("a message carrying markup shows as text in the worklist and on the item, and none of it runs", async ({
  page,
}) => {
  const name = `Markup check ${uniqueTag()}`;
  await logIn(page);
  await submit(page, { message: MARKUP, name });
  await expect(confirmation(page)).toBeVisible();

  await page.goto("/feedback");
  const row = page.locator("[data-item]").filter({ hasText: name });
  await expect(row.getByText(MARKUP, { exact: true })).toBeVisible();
  expect(await xssMark(page)).toBeUndefined();

  const number = await row.getAttribute("data-item");
  await page.goto(`/feedback/${number}`);
  await expect(page.getByText(MARKUP, { exact: true })).toBeVisible();
  expect(await xssMark(page)).toBeUndefined();
});
