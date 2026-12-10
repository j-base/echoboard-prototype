import { expect, type Locator, type Page } from "@playwright/test";
import { DEMO_PASSWORD, DEMO_USERNAME } from "@/server/auth/demo-account";

export type FeedbackFields = {
  message: string;
  name?: string;
  email?: string;
  rating?: number;
  channel?: string;
};

const CUSTOMER = { name: "Tom Okafor", email: "tom@example.com" };

const THANKS = "Thank you for your feedback. We read every message.";

let tagCount = 0;

/** Waits for the dashboard, so the caller's next step starts signed in. */
export async function logIn(page: Page): Promise<void> {
  await page.goto("/login");
  await page.getByRole("textbox", { name: "User name" }).fill(DEMO_USERNAME);
  await page.getByLabel("Password", { exact: true }).fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL(/\/dashboard(\?|$)/);
}

/** Starts from a fresh form, so each call sends a new submission id. */
export async function fillForm(page: Page, fields: FeedbackFields): Promise<void> {
  const { message, name, email, rating, channel } = { ...CUSTOMER, ...fields };
  await page.goto("/");
  await page.getByRole("textbox", { name: "Name", exact: true }).fill(name);
  await page.getByRole("textbox", { name: "Email", exact: true }).fill(email);
  await page.getByRole("textbox", { name: "Message", exact: true }).fill(message);
  if (rating !== undefined) await page.getByRole("radio", { name: String(rating), exact: true }).check();
  if (channel !== undefined) await page.getByRole("combobox", { name: "Channel" }).selectOption(channel);
}

export async function submit(page: Page, fields: FeedbackFields): Promise<void> {
  await fillForm(page, fields);
  await page.getByRole("button", { name: "Send feedback" }).click();
}

export const confirmation = (page: Page) => page.getByRole("status").filter({ hasText: THANKS });

/** A count's text, or its `attribute`: digits only, so a missing or blank count fails here instead of reading as 0. */
export async function readCount(count: Locator, attribute?: string): Promise<number> {
  const text = attribute === undefined ? await count.textContent() : await count.getAttribute(attribute);
  expect(text).toMatch(/^\d+$/);
  return Number(text);
}

/** The parts of a case view that the specs read and drive. */
export function caseView(page: Page) {
  return {
    currentStage: page.getByRole("list", { name: "Case stage" }).locator('[aria-current="step"]'),
    owner: page.locator('dt:text-is("Owner") + dd'),
    ownerChoice: page.getByRole("combobox", { name: "Owner" }),
    moves: page.getByRole("button", { name: /^Move to / }),
    outcome: (text: string) => page.getByRole("status").filter({ hasText: text }),
  };
}

/** Digits only, so a message carrying it matches no classifier keyword. */
export function uniqueTag(): string {
  tagCount += 1;
  return `${Date.now()}${tagCount}`;
}
