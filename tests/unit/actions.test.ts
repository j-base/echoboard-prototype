import { randomBytes, randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { logIn, signOut } from "@/server/actions/auth";
import { assignCase, changeCaseStatus, type CaseChangeState } from "@/server/actions/cases";
import { submitFeedback } from "@/server/actions/feedback";
import { DEMO_PASSWORD, DEMO_USERNAME } from "@/server/auth/demo-account";
import { createSessionRow, readSession } from "@/server/auth/tokens";
import { KeywordClassifier } from "@/server/classifier/keyword-classifier";
import type { Db } from "@/server/db/client";
import { cases, feedbackItems, sessions } from "@/server/db/schema";
import { intake } from "@/server/intake/intake";
import { createTestDb } from "./helpers";

const fake = vi.hoisted(() => {
  class Redirect extends Error {
    constructor(readonly url: string) {
      super(`redirect to ${url}`);
    }
  }
  return {
    Redirect,
    jar: new Map<string, { value: string; options: unknown }>(),
    db: { current: undefined as unknown },
  };
});

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => {
      const cookie = fake.jar.get(name);
      return cookie && { name, value: cookie.value };
    },
    set: (name: string, value: string, options: unknown) => fake.jar.set(name, { value, options }),
    delete: (name: string) => fake.jar.delete(name),
  }),
}));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new fake.Redirect(url);
  },
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/server/db/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/server/db/client")>()),
  getDb: () => fake.db.current,
}));

const COOKIE = "echoboard_session";
const IDLE = { status: "idle" } as const;
const CHANGE_REFUSED = "That change could not be made. Reload the page and try again.";
// 32 random bytes give a token of the right shape, so its refusal comes from the signature check, not the shape check.
const MADE_UP_TOKEN = `${randomBytes(32).toString("base64url")}.${randomBytes(32).toString("base64url")}`;
const FEEDBACK_VALUES = {
  message: "My order arrived early. Thank you!",
  name: "Lena Brandt",
  email: "lena@example.com",
  rating: "5",
  channel: "web",
};
const FEEDBACK = { submissionId: "5c1d2e3f-4a5b-4c6d-8e7f-0a1b2c3d4e5f", ...FEEDBACK_VALUES };
const FAILED = { status: "failed", values: FEEDBACK_VALUES };

type CaseAction = (prev: CaseChangeState, form: FormData) => Promise<CaseChangeState>;

let db: Db;

beforeEach(() => {
  db = createTestDb();
  fake.db.current = db;
  fake.jar.clear();
  vi.mocked(revalidatePath).mockClear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.append(name, value);
  return data;
}

/** The address an action redirected to; anything else it did fails the test. */
async function redirectOf(action: Promise<unknown>): Promise<string> {
  const outcome = await action.then(
    (value) => value,
    (error: unknown) => error,
  );
  if (!(outcome instanceof fake.Redirect)) throw new Error(`expected a redirect, got ${String(outcome)}`);
  return outcome.url;
}

function signIn(): string {
  const token = createSessionRow(db);
  fake.jar.set(COOKIE, { value: token, options: {} });
  return token;
}

/** Opens a new, unowned case from a complaint the keyword classifier escalates. */
async function openCase(): Promise<number> {
  const raw = {
    submissionId: randomUUID(),
    message: "I was charged twice for my order and need it fixed urgently",
    name: "Tom Okafor",
    email: "tom@example.com",
    rating: "1",
    channel: "web",
  };
  const saved = await intake(db, raw);
  if (saved.status !== "saved" || saved.caseNumber === null) throw new Error("the complaint opened no case");
  return saved.caseNumber;
}

const allCases = () => db.select().from(cases).all();

describe("submitFeedback", () => {
  it("answers exactly { status: 'saved' } for a save and for its resend", async () => {
    const sent = form(FEEDBACK);

    expect(await submitFeedback(IDLE, sent)).toStrictEqual({ status: "saved" });
    expect(await submitFeedback(IDLE, sent)).toStrictEqual({ status: "saved" });
    expect(db.select().from(feedbackItems).all()).toHaveLength(1);
  });

  it("returns the field errors with the values as typed for an invalid form, saving nothing", async () => {
    const sent = form({ ...FEEDBACK, message: "   ", email: "lena at example" });

    expect(await submitFeedback(IDLE, sent)).toStrictEqual({
      status: "invalid",
      errors: { message: "Enter your message.", email: "Enter an email address like name@example.com." },
      values: { message: "   ", name: "Lena Brandt", email: "lena at example", rating: "5", channel: "web" },
    });
    expect(db.select().from(feedbackItems).all()).toEqual([]);
  });

  it.each<[string, () => FormData]>([
    ["the classifier refuses", () => {
      vi.spyOn(KeywordClassifier.prototype, "classify").mockRejectedValue(new Error("unavailable"));
      return form(FEEDBACK);
    }],
    ["only the submission id, which no field shows, is refused", () => form({ ...FEEDBACK, submissionId: "resend-1" })],
  ])("answers { status: 'failed' } with the values as typed when %s", async (_, make) => {
    expect(await submitFeedback(IDLE, make())).toStrictEqual(FAILED);
  });

  it("answers { status: 'failed' } with the values as typed when intake throws, and logs the cause on the server", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    db.$client.close();

    expect(await submitFeedback(IDLE, form(FEEDBACK))).toStrictEqual(FAILED);
    expect(logged).toHaveBeenCalledWith("Saving feedback failed:", expect.any(Error));
  });
});

describe("logIn and signOut", () => {
  it("logIn with wrong details answers the error and makes no session row and no cookie", async () => {
    const sent = form({ username: DEMO_USERNAME, password: "echoboard-dem0" });

    expect(await logIn(IDLE, sent)).toStrictEqual({ status: "error" });
    expect(db.select().from(sessions).all()).toEqual([]);
    expect(fake.jar.size).toBe(0);
  });

  it("logIn with the right details makes one session, sets its cookie and goes to the dashboard, whatever else the form holds", async () => {
    const sent = form({ username: DEMO_USERNAME, password: DEMO_PASSWORD, next: "/cases" });

    expect(await redirectOf(logIn(IDLE, sent))).toBe("/dashboard");
    expect(db.select().from(sessions).all()).toHaveLength(1);
    const cookie = fake.jar.get(COOKIE);
    expect(cookie?.options).toStrictEqual({ httpOnly: true, sameSite: "lax", path: "/", secure: false });
    expect(readSession(db, cookie?.value ?? "")).not.toBeNull();
  });

  it("signOut ends only its own session, deletes its cookie and goes to the login page", async () => {
    const other = createSessionRow(db);
    const token = signIn();

    expect(await redirectOf(signOut())).toBe("/login");
    expect(readSession(db, token)).toBeNull();
    expect(readSession(db, other)).not.toBeNull();
    expect(fake.jar.has(COOKIE)).toBe(false);
  });

  it("logIn while signed in ends the earlier session first, so signing out leaves only another browser's", async () => {
    const other = createSessionRow(db);
    const sent = form({ username: DEMO_USERNAME, password: DEMO_PASSWORD });
    await redirectOf(logIn(IDLE, sent));
    const first = fake.jar.get(COOKIE)?.value ?? "";
    expect(readSession(db, first)).not.toBeNull();

    expect(await redirectOf(logIn(IDLE, sent))).toBe("/dashboard");
    expect(await redirectOf(signOut())).toBe("/login");
    expect(readSession(db, first)).toBeNull();
    expect(db.select().from(sessions).all()).toEqual([readSession(db, other)]);
  });
});

describe("case actions", () => {
  let decoy: number;
  let target: number;

  beforeEach(async () => {
    decoy = await openCase();
    target = await openCase();
    // Case 1 is the decoy, so a number such as "01" read loosely would change it.
    expect([decoy, target]).toEqual([1, 2]);
    expect(allCases().map(({ owner, status }) => ({ owner, status }))).toEqual([
      { owner: null, status: "new" },
      { owner: null, status: "new" },
    ]);
  });

  it.each<[string, string, CaseAction, string, string, string | null]>([
    ["assignCase", "no cookie", assignCase, "owner", "Ravi Menon", null],
    ["assignCase", "a made-up cookie", assignCase, "owner", "Ravi Menon", MADE_UP_TOKEN],
    ["changeCaseStatus", "no cookie", changeCaseStatus, "status", "resolved", null],
    ["changeCaseStatus", "a made-up cookie", changeCaseStatus, "status", "resolved", MADE_UP_TOKEN],
  ])("%s with %s goes to the login page before reading the form, changing nothing", async (_, __, action, field, value, token) => {
    if (token !== null) fake.jar.set(COOKIE, { value: token, options: {} });
    const sent = form({ caseNumber: String(target), [field]: value });
    const read = vi.spyOn(sent, "get");
    const before = allCases();

    expect(await redirectOf(action(IDLE, sent))).toBe("/login");
    expect(read).not.toHaveBeenCalled();
    expect(allCases()).toEqual(before);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it.each<[string, "owner" | "status", CaseAction, string]>([
    ["assignCase", "owner", assignCase, "Ravi Menon"],
    ["changeCaseStatus", "status", changeCaseStatus, "resolved"],
  ])("%s with a session sets the case's %s, leaves other cases and refreshes every page", async (_, field, action, value) => {
    signIn();
    const decoyBefore = allCases().find((row) => row.number === decoy);

    expect(await action(IDLE, form({ caseNumber: String(target), [field]: value }))).toStrictEqual(IDLE);
    expect(db.select().from(cases).where(eq(cases.number, target)).get()?.[field]).toBe(value);
    expect(allCases().find((row) => row.number === decoy)).toEqual(decoyBefore);
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it.each<[string, CaseAction, Record<string, string>]>([
    ["an owner outside the staff", assignCase, { owner: "Mallory Grant" }],
    ["an unknown status", changeCaseStatus, { status: "closed" }],
    ["an unknown case number to assign", assignCase, { caseNumber: "999", owner: "Ravi Menon" }],
    ["an unknown case number to move on", changeCaseStatus, { caseNumber: "999", status: "resolved" }],
    ["a case number written with a leading zero", assignCase, { caseNumber: "01", owner: "Ravi Menon" }],
  ])("with a session, refuses %s with the message and changes nothing", async (_, action, fields) => {
    signIn();
    const before = allCases();

    expect(await action(IDLE, form({ caseNumber: String(target), ...fields }))).toStrictEqual({
      status: "error",
      message: CHANGE_REFUSED,
    });
    expect(allCases()).toEqual(before);
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
