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
import { cases, feedbackItems, sessions, surveySends } from "@/server/db/schema";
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
    cookieReads: { count: 0 },
    host: { current: null as string | null },
    origin: { current: null as string | null },
    db: { current: undefined as unknown },
  };
});

vi.mock("next/headers", () => ({
  headers: async () => {
    const sent: Record<string, string | null> = { host: fake.host.current, origin: fake.origin.current };
    return { get: (name: string) => sent[name] ?? null };
  },
  cookies: async () => (fake.cookieReads.count++, {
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
const NO_OWNER_CHOSEN = "Choose a person, then press Assign.";
const NOT_LOCAL = "Echoboard answers only at its own address on this computer, such as http://127.0.0.1:3000.";
const UUID_FORM = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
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
const FAILED = { status: "failed", values: FEEDBACK_VALUES, submissionId: FEEDBACK.submissionId };

type CaseAction = (prev: CaseChangeState, form: FormData) => Promise<CaseChangeState>;

let db: Db;

beforeEach(() => {
  db = createTestDb();
  fake.db.current = db;
  fake.jar.clear();
  fake.cookieReads.count = 0;
  fake.host.current = "127.0.0.1:3000";
  fake.origin.current = "http://127.0.0.1:3000";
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
      submissionId: FEEDBACK.submissionId,
    });
    expect(db.select().from(feedbackItems).all()).toEqual([]);
  });

  it("answers { status: 'failed' } with the values and submission id as sent when the classifier refuses", async () => {
    vi.spyOn(KeywordClassifier.prototype, "classify").mockRejectedValue(new Error("unavailable"));

    expect(await submitFeedback(IDLE, form(FEEDBACK))).toStrictEqual(FAILED);
  });

  it.each<[string, Record<string, string>, Record<string, string>, string]>([
    ["malformed", { submissionId: "resend-1" }, FEEDBACK_VALUES, "failed"],
    ["missing", {}, FEEDBACK_VALUES, "failed"],
    ["malformed, beside a field error", { submissionId: "resend-1" }, { ...FEEDBACK_VALUES, name: " " }, "invalid"],
  ])("hands back a fresh submission id when the one sent is %s, so the next send saves", async (_, id, values, status) => {
    const shown = await submitFeedback(IDLE, form({ ...id, ...values }));

    expect(shown).toMatchObject({ status, values, submissionId: expect.stringMatching(UUID_FORM) });
    if (!("submissionId" in shown)) throw new Error("no submission id handed back");
    expect(db.select().from(feedbackItems).all()).toEqual([]);
    expect(await submitFeedback(IDLE, form({ ...FEEDBACK_VALUES, submissionId: shown.submissionId }))).toStrictEqual({ status: "saved" });
  });

  it("refuses a used submission id sent with a different message, keeping the values and handing out a fresh id that then saves", async () => {
    await submitFeedback(IDLE, form(FEEDBACK));
    const changed = { ...FEEDBACK_VALUES, message: "Also, the lid was missing." };

    const refused = await submitFeedback(IDLE, form({ ...changed, submissionId: FEEDBACK.submissionId }));

    expect(refused).toStrictEqual({ status: "already_sent", values: changed, submissionId: expect.stringMatching(UUID_FORM) });
    if (refused.status !== "already_sent") throw new Error("not refused");
    expect(refused.submissionId).not.toBe(FEEDBACK.submissionId);
    expect(db.select().from(feedbackItems).all().map((item) => item.message)).toEqual([FEEDBACK.message]);
    expect(await submitFeedback(IDLE, form({ ...changed, submissionId: refused.submissionId }))).toStrictEqual({ status: "saved" });
    expect(db.select().from(feedbackItems).all().map((item) => item.message)).toEqual([FEEDBACK.message, changed.message]);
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

  it.each<[string, "owner" | "status", CaseAction, string, string]>([
    ["assignCase", "owner", assignCase, "Ravi Menon", "Assigned to Ravi Menon"],
    ["changeCaseStatus", "status", changeCaseStatus, "resolved", "Moved to Resolved"],
    ["changeCaseStatus", "status", changeCaseStatus, "in_progress", "Moved to In progress"],
  ])("%s with a session sets the case's %s, says what changed, leaves other cases and refreshes every page", async (_, field, action, value, message) => {
    signIn();
    const decoyBefore = allCases().find((row) => row.number === decoy);

    expect(await action(IDLE, form({ caseNumber: String(target), [field]: value }))).toStrictEqual({
      status: "changed",
      message,
    });
    expect(db.select().from(cases).where(eq(cases.number, target)).get()?.[field]).toBe(value);
    expect(allCases().find((row) => row.number === decoy)).toEqual(decoyBefore);
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("changeCaseStatus with a session and the follow-up survey on says the case moved to Resolved and makes its one send", async () => {
    signIn();
    db.$client.prepare("UPDATE survey_settings SET enabled = 1").run();

    expect(await changeCaseStatus(IDLE, form({ caseNumber: String(target), status: "resolved" }))).toStrictEqual({
      status: "changed",
      message: "Moved to Resolved",
    });
    expect(db.select({ caseNumber: surveySends.caseNumber }).from(surveySends).all()).toEqual([{ caseNumber: target }]);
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

  it("with a session, answers Assign with no person chosen by asking for one, leaving the case unowned", async () => {
    signIn();
    const before = allCases();

    expect(await assignCase(IDLE, form({ caseNumber: String(target), owner: "" }))).toStrictEqual({
      status: "error",
      message: NO_OWNER_CHOSEN,
    });
    expect(allCases()).toEqual(before);
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

const EVERY_ACTION: [string, (sent: FormData) => Promise<unknown>, Record<string, string>][] = [
  ["submitFeedback", (sent) => submitFeedback(IDLE, sent), { ...FEEDBACK, submissionId: randomUUID() }],
  ["logIn", (sent) => logIn(IDLE, sent), { username: DEMO_USERNAME, password: DEMO_PASSWORD }],
  ["signOut", () => signOut(), {}],
  ["assignCase", (sent) => assignCase(IDLE, sent), { caseNumber: "1", owner: "Ravi Menon" }],
  ["changeCaseStatus", (sent) => changeCaseStatus(IDLE, sent), { caseNumber: "1", status: "resolved" }],
];

describe.each<[string, () => void]>([
  ["addressed to a name other than this computer's own", () => (fake.host.current = "rebound.example:3000")],
  ["that names no page it was sent from", () => (fake.origin.current = null)],
])("every action, for a request %s", (_request, sendAs) => {
  it.each(EVERY_ACTION)("%s refuses before reading the session or the form, and writes nothing", async (_, action, fields) => {
    await openCase();
    const token = signIn();
    const before = { items: db.select().from(feedbackItems).all(), cases: allCases(), sessions: db.select().from(sessions).all() };
    const sent = form(fields);
    const read = vi.spyOn(sent, "get");
    sendAs();

    await expect(action(sent)).rejects.toThrow(NOT_LOCAL);
    expect(read).not.toHaveBeenCalled();
    expect(fake.cookieReads.count).toBe(0);
    expect({ items: db.select().from(feedbackItems).all(), cases: allCases(), sessions: db.select().from(sessions).all() }).toEqual(before);
    expect([...fake.jar.keys()]).toEqual([COOKIE]);
    expect(fake.jar.get(COOKIE)?.value).toBe(token);
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
