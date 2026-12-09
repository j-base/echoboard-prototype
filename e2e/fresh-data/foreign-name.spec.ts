import Database from "better-sqlite3";
import { expect, test, type Page } from "@playwright/test";
import { DEMO_ANALYST_NAME, DEMO_PASSWORD, DEMO_USERNAME } from "@/server/auth/demo-account";
import { fillForm } from "../helpers";

// A page on another site can point a name it controls at this computer, and the browser then sends
// that name; the browser here resolves one such name to the server.
const FOREIGN_NAME = "rebound.example";
const NOT_LOCAL = "Echoboard answers only at its own address on this computer, such as";
const PAGE_HOOKS = '[data-item], [data-case], [data-testid="count-total"]';
// What each page sends in the data the browser renders from, which a refusal drawn over it would hide.
const PAGES = [
  { path: "/login", marker: "LoginForm" },
  { path: "/", marker: "submissionId" },
  { path: "/feedback", marker: "data-item" },
];
// The file the test server runs on (playwright.config.ts), opened read-only to count rows.
const E2E_DB = ".data/e2e.db";
// What the browser sends with an action call that a page script can set again itself.
const ACTION_HEADERS = ["next-action", "next-router-state-tree", "content-type", "accept"];
const DASHBOARD_MARKERS = ["count-total", "Feedback by theme", DEMO_ANALYST_NAME];

type ActionCall = { headers: Record<string, string>; body: string };

test.use({ launchOptions: { args: [`--host-resolver-rules=MAP ${FOREIGN_NAME} 127.0.0.1`] } });

function rowCount(table: "sessions" | "feedback_items"): number {
  const db = new Database(E2E_DB, { readonly: true, fileMustExist: true });
  try {
    return (db.prepare(`SELECT count(*) AS n FROM ${table}`).get() as { n: number }).n;
  } finally {
    db.close();
  }
}

/** Learns an action's call as any visitor can: fills its form at the local address and stops the send. */
async function captureAction(page: Page, path: string, fill: (page: Page) => Promise<void>): Promise<ActionCall> {
  const call = new Promise<ActionCall>((resolve) => {
    void page.route(
      (url) => url.pathname === path,
      async (route) => {
        const request = route.request();
        if (request.method() !== "POST") return route.continue();
        const sent = await request.allHeaders();
        resolve({
          headers: Object.fromEntries(ACTION_HEADERS.filter((name) => sent[name]).map((name) => [name, sent[name]])),
          body: request.postData() ?? "",
        });
        await route.abort();
      },
    );
  });
  await fill(page);
  const captured = await call;
  await page.unrouteAll({ behavior: "ignoreErrors" });
  return captured;
}

/** Sends the call from a page on the foreign name; the browser sets Host and Origin itself. */
async function sendFromForeignName(page: Page, port: string, path: string, call: ActionCall) {
  await page.goto(`http://${FOREIGN_NAME}:${port}/login`);
  return page.evaluate(
    async ({ path, call }) => {
      const reply = await fetch(path, { method: "POST", headers: call.headers, body: call.body });
      return { redirect: reply.headers.get("x-action-redirect"), text: await reply.text() };
    },
    { path, call },
  );
}

const logInOnPage = async (page: Page) => {
  await page.goto("/login");
  await page.getByRole("textbox", { name: "User name" }).fill(DEMO_USERNAME);
  await page.getByLabel("Password", { exact: true }).fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
};

const sendFeedbackOnPage = async (page: Page) => {
  await fillForm(page, { message: "The lamp arrived with a cracked shade." });
  await page.getByRole("button", { name: "Send feedback" }).click();
};

for (const { path, marker } of PAGES) {
  test(`${path} asked for by another name shows only the refusal, with no form and no page content`, async ({
    page,
    baseURL,
  }) => {
    const port = new URL(baseURL ?? "").port;
    await page.goto(`http://${FOREIGN_NAME}:${port}${path}`);

    await expect(page.getByText(`${NOT_LOCAL} http://127.0.0.1:${port}.`, { exact: true })).toBeVisible();
    await expect(page.locator("form, input, textarea")).toHaveCount(0);
    await expect(page.locator(PAGE_HOOKS)).toHaveCount(0);
    expect(await page.content()).not.toContain(marker);
  });
}

// Sent to a path whose page does not hold the action, the server passes the call on to the page that
// does under its own local address, so only the browser's Origin still names the foreign site.
test("the login action sent from another name to / is refused, with no session and no dashboard", async ({
  page,
  baseURL,
}) => {
  const call = await captureAction(page, "/login", logInOnPage);
  const sessions = rowCount("sessions");

  const reply = await sendFromForeignName(page, new URL(baseURL ?? "").port, "/", call);

  expect(reply.redirect).toBeNull();
  for (const marker of DASHBOARD_MARKERS) expect(reply.text).not.toContain(marker);
  expect(rowCount("sessions")).toBe(sessions);
});

test("the feedback action sent from another name to /login is refused and saves nothing", async ({ page, baseURL }) => {
  const call = await captureAction(page, "/", sendFeedbackOnPage);
  const items = rowCount("feedback_items");

  await sendFromForeignName(page, new URL(baseURL ?? "").port, "/login", call);

  expect(rowCount("feedback_items")).toBe(items);
});

test("localhost still opens the login page", async ({ page, baseURL }) => {
  await page.goto(`http://localhost:${new URL(baseURL ?? "").port}/login`);

  await expect(page.getByRole("textbox", { name: "User name" })).toBeVisible();
});
