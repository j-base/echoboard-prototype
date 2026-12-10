import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import NotFound from "@/app/not-found";
import { createSessionRow } from "@/server/auth/tokens";
import type { Db } from "@/server/db/client";
import { createTestDb } from "./helpers";

const fake = vi.hoisted(() => ({
  jar: new Map<string, string>(),
  cookieReads: { count: 0 },
  host: { current: null as string | null },
  origin: { current: null as string | null },
  db: { current: undefined as unknown },
}));

vi.mock("next/headers", () => ({
  headers: async () => ({
    get: (name: string) =>
      name === "host"
        ? fake.host.current
        : name === "origin"
          ? fake.origin.current
          : null,
  }),
  cookies: async () => (
    fake.cookieReads.count++,
    {
      get: (name: string) => {
        const value = fake.jar.get(name);
        return value === undefined ? undefined : { name, value };
      },
    }
  ),
}));
vi.mock("@/server/db/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/server/db/client")>()),
  getDb: () => fake.db.current,
}));

const COOKIE = "echoboard_session";
const NOT_LOCAL =
  "Echoboard answers only at its own address on this computer, such as http://127.0.0.1:3000.";
const DASHBOARD_LINK = '<a href="/dashboard">Go to the dashboard</a>';
const FORM_LINK = '<a href="/">Go to the feedback form</a>';
const LOGIN_LINK = '<a href="/login">Staff sign in</a>';

let db: Db;

const signIn = () => fake.jar.set(COOKIE, createSessionRow(db));

beforeEach(() => {
  db = createTestDb();
  fake.db.current = db;
  fake.jar.clear();
  fake.cookieReads.count = 0;
  fake.host.current = "127.0.0.1:3000";
  fake.origin.current = null;
});

describe("the not-found page", () => {
  it("refuses a request addressed to another name before reading the session", async () => {
    signIn();
    fake.host.current = "rebound.example:3000";

    await expect(NotFound()).rejects.toThrow(NOT_LOCAL);
    expect(fake.cookieReads.count).toBe(0);
  });

  it("refuses a request from another site's page before reading the session", async () => {
    signIn();
    fake.origin.current = "http://rebound.example:3000";

    await expect(NotFound()).rejects.toThrow(NOT_LOCAL);
    expect(fake.cookieReads.count).toBe(0);
  });

  it("at this computer's own address, offers a signed-in analyst the dashboard", async () => {
    signIn();

    const page = renderToStaticMarkup(await NotFound());

    expect(page).toContain(DASHBOARD_LINK);
    expect(page).not.toContain(FORM_LINK);
    expect(page).not.toContain(LOGIN_LINK);
  });

  it("at this computer's own address, offers anyone else the form and the staff sign-in", async () => {
    const page = renderToStaticMarkup(await NotFound());

    expect(page).toContain(FORM_LINK);
    expect(page).toContain(LOGIN_LINK);
    expect(page).not.toContain(DASHBOARD_LINK);
  });
});
