import { connect } from "node:net";
import { networkInterfaces } from "node:os";
import { expect, test, type Page } from "@playwright/test";
import { caseView, logIn } from "../helpers";

// The rail's line: on every analyst page when signed in, so its absence below means something.
const RAIL_MARKER = "Signed in as";
// A 404 answer carries the framework's not-found signal; its panel's text is drawn in the browser.
const NOT_FOUND_SIGNAL = "NEXT_HTTP_ERROR_FALLBACK;404";
// Markers only the page itself renders, so a page that renders before its redirect is caught, even if all it leaks is that the number exists.
const PAGES = [
  { path: "/dashboard", marker: "count-total", status: 200 },
  { path: "/feedback", marker: "data-item", status: 200 },
  { path: "/feedback/1", marker: "Feedback item F-1", status: 200 },
  { path: "/feedback/99999", marker: NOT_FOUND_SIGNAL, status: 404 },
  { path: "/cases", marker: "data-case", status: 200 },
  { path: "/cases/1", marker: "Case C-1", status: 200 },
  { path: "/cases/99999", marker: NOT_FOUND_SIGNAL, status: 404 },
];
const PAGE_HOOKS = '[data-item], [data-case], [data-testid="count-total"]';
// Shaped like a real signature, so only the signature check can refuse it.
const MADE_UP_SIGNATURE = "A".repeat(43);
const CONNECT_WAIT_MS = 2_000;

const rail = (page: Page) => page.getByRole("navigation", { name: "Main" });
const railLink = (name: string) => (page: Page) => rail(page).getByRole("link", { name, exact: true });
const firstRowLink = (row: string, name: RegExp) => (page: Page) =>
  page.locator(row).first().getByRole("link", { name });

const MOVES = [
  { move: "the rail's Dashboard link", from: "/feedback", link: railLink("Dashboard") },
  { move: "the rail's Feedback link", from: "/dashboard", link: railLink("Feedback") },
  { move: "the rail's Cases link", from: "/dashboard", link: railLink("Cases") },
  { move: "a worklist row's item link", from: "/feedback", link: firstRowLink("[data-item]", /^F-\d+$/) },
  { move: "a case-list row's case link", from: "/cases", link: firstRowLink("[data-case]", /^C-\d+$/) },
];

function firstNonLoopbackIPv4(): string | undefined {
  return Object.values(networkInterfaces())
    .flat()
    .find((address) => address?.family === "IPv4" && !address.internal)?.address;
}

/** True only when a connection opens; a refusal, an error or no answer in time is false. */
function connects(host: string, port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = connect({ host, port, timeout: CONNECT_WAIT_MS });
    const settle = (opened: boolean) => {
      socket.destroy();
      resolve(opened);
    };
    socket.once("connect", () => settle(true));
    socket.once("error", () => settle(false));
    socket.once("timeout", () => settle(false));
  });
}

// A browser lands on the login page even when a page renders before its redirect, so these read the
// unfollowed answer, where the layout's rail or the page's own content would show.
for (const { path, marker } of PAGES) {
  test(`with no session, ${path} redirects to the login page and sends none of its content`, async ({
    request,
  }) => {
    const response = await request.get(path, { maxRedirects: 0 });

    expect(response.status()).toBe(307);
    expect(response.headers().location).toMatch(/\/login$/);
    const body = await response.text();
    expect(body).not.toContain(RAIL_MARKER);
    expect(body).not.toContain(marker);
  });
}

test("signed in, the same requests carry the rail and each page's content", async ({ page }) => {
  await logIn(page);

  for (const { path, marker, status } of PAGES) {
    const response = await page.request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBe(status);
    const body = await response.text();
    expect(body, path).toContain(RAIL_MARKER);
    expect(body, path).toContain(marker);
  }
});

// A move inside the analyst pages keeps the layout and renders only the page, so the page's own check
// is the one that stops it once the session has gone.
for (const { move, from, link } of MOVES) {
  test(`after the session ends, ${move} lands on the login page with no analyst content`, async ({ page }) => {
    await logIn(page);
    await page.goto(from);
    await expect(page.locator(PAGE_HOOKS).first()).toBeVisible();
    await page.context().clearCookies();

    await link(page).click();

    await expect(page).toHaveURL(/\/login$/);
    await expect(page.locator(PAGE_HOOKS)).toHaveCount(0);
    await expect(page.getByText(RAIL_MARKER)).toHaveCount(0);
  });
}

test("after the session ends, Assign on an open case lands on the login page and the case keeps no owner", async ({
  page,
}) => {
  await logIn(page);
  await page.goto("/cases");
  const unowned = page.locator("[data-case]").filter({ hasText: "Unassigned" }).first();
  await unowned.getByRole("link", { name: /^C-\d+$/ }).click();
  await expect(page).toHaveURL(/\/cases\/\d+$/);
  const casePath = new URL(page.url()).pathname;
  const view = caseView(page);
  await view.ownerChoice.selectOption("Maya Chen");
  await page.context().clearCookies();

  await page.getByRole("button", { name: "Assign" }).click();

  await expect(page).toHaveURL(/\/login$/);
  await logIn(page);
  await page.goto(casePath);
  await expect(view.owner).toHaveText("Unassigned");
});

test("after sign-out, the old session cookie opens the login page instead of the worklist", async ({
  page,
  context,
}) => {
  await logIn(page);
  const signedIn = await context.cookies();
  await rail(page).getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);

  await context.addCookies(signedIn);
  await page.goto("/feedback");

  await expect(page).toHaveURL(/\/login$/);
  await expect(page.locator(PAGE_HOOKS)).toHaveCount(0);
});

test("a made-up session cookie opens the login page instead of the dashboard", async ({ page, context }) => {
  await logIn(page);
  const session = (await context.cookies()).find((cookie) => cookie.name === "echoboard_session");
  if (!session) throw new Error("no session cookie after logging in");
  const id = session.value.slice(0, session.value.lastIndexOf("."));
  await context.clearCookies();
  await context.addCookies([{ ...session, value: `${id}.${MADE_UP_SIGNATURE}` }]);

  await page.goto("/dashboard");

  await expect(page).toHaveURL(/\/login$/);
  await expect(page.locator(PAGE_HOOKS)).toHaveCount(0);
});

test("the server's port refuses a connection on this machine's first address outside loopback", async ({
  baseURL,
}) => {
  const address = firstNonLoopbackIPv4();
  if (address === undefined) {
    test.skip(true, "this machine has no IPv4 address outside loopback");
    return;
  }

  expect(await connects(address, Number(new URL(baseURL ?? "").port))).toBe(false);
});
