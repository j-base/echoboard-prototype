import { expect, test, type Page } from "@playwright/test";
import { confirmation, fillForm, logIn, readCount, submit, uniqueTag } from "../helpers";

const ONE_PROBLEM = "There is 1 problem with your feedback.";
const NOT_SAVED = "We could not save your feedback. Please try again.";
const ALREADY_SENT =
  "This form was already sent, so this message was not saved. Press Send feedback to send it as new feedback.";

const textbox = (page: Page, name: string) => page.getByRole("textbox", { name, exact: true });
const banner = (page: Page) => page.getByRole("alert").filter({ hasText: ONE_PROBLEM });

/** Other specs add items too, so each test compares this before and after. */
async function itemTotal(page: Page): Promise<number> {
  await page.goto("/dashboard");
  return readCount(page.getByTestId("count-total"));
}

test.beforeEach(async ({ page }) => {
  await logIn(page);
});

test.describe("the feedback form refuses", () => {
  test("an empty message, with the banner, the field's message and the typed values kept, saving nothing", async ({
    page,
  }) => {
    const before = await itemTotal(page);
    await submit(page, { message: "", rating: 4, channel: "phone" });

    await expect(banner(page)).toBeFocused();
    await expect(textbox(page, "Message")).toHaveAccessibleDescription("Enter your message.");
    await expect(textbox(page, "Name")).toHaveValue("Tom Okafor");
    await expect(textbox(page, "Email")).toHaveValue("tom@example.com");
    await expect(page.getByRole("radio", { name: "4", exact: true })).toBeChecked();
    await expect(page.getByRole("combobox", { name: "Channel" })).toHaveValue("phone");
    expect(await itemTotal(page)).toBe(before);
  });

  test("an email with no dot after the @, with the banner, the field's message and the typed values kept, saving nothing", async ({
    page,
  }) => {
    const before = await itemTotal(page);
    const message = `Form check ${uniqueTag()}`;
    await submit(page, { message, email: "tom@example" });

    await expect(banner(page)).toBeVisible();
    await expect(textbox(page, "Email")).toHaveAccessibleDescription(
      "Enter an email address like name@example.com.",
    );
    await expect(textbox(page, "Email")).toHaveValue("tom@example");
    await expect(textbox(page, "Message")).toHaveValue(message);
    await expect(textbox(page, "Name")).toHaveValue("Tom Okafor");
    expect(await itemTotal(page)).toBe(before);
  });
});

test("a save that fails shows the try-again banner, keeps the typed values and saves nothing", async ({
  page,
}) => {
  const before = await itemTotal(page);
  const message = `Save check ${uniqueTag()}`;
  await fillForm(page, { message, rating: 2, channel: "chat" });
  await page.locator('input[name="submissionId"]').evaluate((input: HTMLInputElement) => {
    input.value = "x";
  });
  await page.getByRole("button", { name: "Send feedback" }).click();

  await expect(page.getByRole("alert").filter({ hasText: NOT_SAVED })).toBeVisible();
  await expect(textbox(page, "Name")).toHaveValue("Tom Okafor");
  await expect(textbox(page, "Email")).toHaveValue("tom@example.com");
  await expect(textbox(page, "Message")).toHaveValue(message);
  await expect(page.getByRole("radio", { name: "2", exact: true })).toBeChecked();
  await expect(page.getByRole("combobox", { name: "Channel" })).toHaveValue("chat");
  expect(await itemTotal(page)).toBe(before);
});

// With script on the form sends a fetch and a reload asks only for the page; a plain form post is
// what a reload sends again.
test.describe("with script off", () => {
  test.use({ javaScriptEnabled: false });

  test("a reload that sends the confirmed form again saves no second item", async ({ page }) => {
    const before = await itemTotal(page);
    await submit(page, { message: `Reload check ${uniqueTag()}` });
    await expect(confirmation(page)).toBeVisible();

    const reloads: string[] = [];
    page.on("request", (request) => {
      if (request.isNavigationRequest()) reloads.push(`${request.method()} ${new URL(request.url()).pathname}`);
    });
    await page.reload();
    expect(reloads).toEqual(["POST /"]);
    await expect(confirmation(page)).toBeVisible();
    expect(await itemTotal(page)).toBe(before + 1);
  });
});

test("a double-click on submit sends once, saves one item and keeps one confirmation", async ({ page }) => {
  const before = await itemTotal(page);
  await fillForm(page, { message: `Double-click check ${uniqueTag()}` });
  // One send proves the button blocks the second click; one saved item and one confirmation prove the outcome,
  // whichever layer stops the second send. The form is gone once the confirmation shows, so every send has started by then.
  const sends: Promise<unknown>[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && new URL(request.url()).pathname === "/") sends.push(request.response());
  });

  await page.getByRole("button", { name: "Send feedback" }).dblclick();
  await expect(confirmation(page)).toBeVisible();
  await Promise.all(sends);
  await expect(confirmation(page)).toBeVisible();
  expect(sends).toHaveLength(1);
  expect(await itemTotal(page)).toBe(before + 1);
});

test("a form sent again under its used submission id with a new message is refused, keeps the message and saves it once on the next press", async ({
  page,
}) => {
  const submissionId = page.locator('input[name="submissionId"]');
  const send = page.getByRole("button", { name: "Send feedback" });
  const first = `Resend check ${uniqueTag()}`;
  await fillForm(page, { message: first });
  const used = await submissionId.inputValue();
  await send.click();
  await expect(confirmation(page)).toBeVisible();
  const second = `Resend check ${uniqueTag()}`;
  await fillForm(page, { message: second });
  // Stands in for a form the browser shows again still holding the id it already sent.
  await submissionId.evaluate((input: HTMLInputElement, id) => {
    input.value = id;
  }, used);
  await send.click();

  await expect(page.getByRole("alert").filter({ hasText: ALREADY_SENT })).toBeVisible();
  await expect(confirmation(page)).toHaveCount(0);
  await expect(textbox(page, "Message")).toHaveValue(second);
  await send.click();
  await expect(confirmation(page)).toBeVisible();

  await page.goto("/feedback");
  await expect(page.locator("[data-item]").filter({ hasText: second })).toHaveCount(1);
  await expect(page.locator("[data-item]").filter({ hasText: first })).toHaveCount(1);
});
