import type { Action, Channel, Sentiment, StaffName, Theme, Urgency } from "@/lib/domain";
import { setCaseOwner, setCaseStatus } from "@/server/db/case-writes";
import type { Db } from "@/server/db/client";
import { intake, type RawSubmission } from "@/server/intake/intake";

/** A fictional piece of feedback, dated in days before the start, with the labels the rules should give it. */
export interface SeedItem {
  seq: number;
  daysAgo: number;
  /** Local "HH:MM", kept clear of 02:00 to 03:00, which a clock change can skip. */
  time: string;
  name: string;
  email: string;
  message: string;
  rating: 1 | 2 | 3 | 4 | 5 | null;
  channel: Channel | null;
  expect: { theme: Theme; sentiment: Sentiment; urgency: Urgency; action: Action };
  caseState?: { status: "in_progress" | "resolved"; owner: StaffName };
}

// The six label sets the seed is written in, each with the action the rules give it.
const ESCALATION = { sentiment: "negative", urgency: "high", action: "escalate" } as const;
const URGENT_COMPLAINT = { sentiment: "negative", urgency: "high", action: "open_case" } as const;
const COMPLAINT = { sentiment: "negative", urgency: "medium", action: "open_case" } as const;
const URGENT_REQUEST = { sentiment: "neutral", urgency: "high", action: "open_case" } as const;
const QUESTION = { sentiment: "neutral", urgency: "low", action: "no_action" } as const;
const PRAISE = { sentiment: "positive", urgency: "low", action: "thank_you" } as const;

/** Fifty items in arrival order, written so the keyword rules give each its expected labels. */
export const SEED_ITEMS: readonly SeedItem[] = [
  {
    seq: 1, daysAgo: 42, time: "09:15", rating: 1, channel: "web",
    name: "Priya Natarajan", email: "priya.natarajan@example.com",
    message: "My parcel turned up three days after the date I was promised.",
    expect: { theme: "delivery", ...COMPLAINT },
    caseState: { status: "resolved", owner: "Maya Chen" },
  },
  {
    seq: 2, daysAgo: 41, time: "14:40", rating: 4, channel: "email",
    name: "Owen Hughes", email: "owen.hughes@example.org",
    message: "The rug was delivered on time and the driver was lovely.",
    expect: { theme: "delivery", ...PRAISE },
  },
  {
    seq: 3, daysAgo: 40, time: "10:15", rating: null, channel: null,
    name: "Fatima Al-Sayed", email: "fatima.alsayed@example.net",
    message: "Do you sell replacement lids for the glass storage jars?",
    expect: { theme: "support", ...QUESTION },
  },
  {
    seq: 4, daysAgo: 40, time: "16:40", rating: 1, channel: "web",
    name: "Daniel Kowalski", email: "daniel.kowalski@example.com",
    message: "I was charged twice for the same set of cushion covers. Please sort it out immediately.",
    expect: { theme: "billing", ...ESCALATION },
    caseState: { status: "resolved", owner: "Ravi Menon" },
  },
  {
    seq: 5, daysAgo: 38, time: "11:05", rating: 5, channel: null,
    name: "Grace Mensah", email: "grace.mensah@example.org",
    message: "The quality of the linen bedding is excellent, and it gets softer with every wash.",
    expect: { theme: "product_quality", ...PRAISE },
  },
  {
    seq: 6, daysAgo: 37, time: "19:20", rating: 2, channel: "email",
    name: "Hiro Tanaka", email: "hiro.tanaka@example.net",
    message: "The teapot lid is cracked along one side and the spout drips.",
    expect: { theme: "product_quality", ...COMPLAINT },
    caseState: { status: "resolved", owner: "Claire Dubois" },
  },
  {
    seq: 7, daysAgo: 36, time: "08:45", rating: null, channel: "email",
    name: "Sofia Marino", email: "sofia.marino@example.com",
    message: "Please send me an invoice for my last order as soon as possible. I need it for an expense claim.",
    expect: { theme: "billing", ...URGENT_REQUEST },
    caseState: { status: "resolved", owner: "Jonas Berg" },
  },
  {
    seq: 8, daysAgo: 35, time: "12:30", rating: 4, channel: "phone",
    name: "Ben Adeyemi", email: "ben.adeyemi@example.org",
    message: "The person on the helpline sorted out my exchange in five minutes.",
    expect: { theme: "support", ...PRAISE },
  },
  {
    seq: 9, daysAgo: 35, time: "21:10", rating: null, channel: "web",
    name: "Chloe Martin", email: "chloe.martin@example.net",
    message: "The checkout keeps going wrong when I enter my card number.",
    expect: { theme: "website", ...COMPLAINT },
    caseState: { status: "resolved", owner: "Maya Chen" },
  },
  {
    seq: 10, daysAgo: 34, time: "13:55", rating: 3, channel: null,
    name: "Ahmed Karim", email: "ahmed.karim@example.com",
    message: "Could the courier leave parcels with a neighbour when I am out?",
    expect: { theme: "delivery", ...QUESTION },
  },
  {
    seq: 11, daysAgo: 33, time: "07:50", rating: 1, channel: "phone",
    name: "Isla Fraser", email: "isla.fraser@example.org",
    message: "My parcel is a week late and I need the curtains urgently for a move this weekend.",
    expect: { theme: "delivery", ...URGENT_COMPLAINT },
    caseState: { status: "resolved", owner: "Ravi Menon" },
  },
  {
    seq: 12, daysAgo: 31, time: "20:05", rating: 5, channel: "web",
    name: "Lucas Moreau", email: "lucas.moreau@example.net",
    message: "The jute rug is thick and well made, and the quality is better than I expected.",
    expect: { theme: "product_quality", ...PRAISE },
  },
  {
    seq: 13, daysAgo: 30, time: "09:05", rating: 3, channel: "email",
    name: "Zara Patel", email: "zara.patel@example.com",
    message: "I emailed support twice about a missing screw and nobody answered. Very disappointed.",
    expect: { theme: "support", ...COMPLAINT },
    caseState: { status: "resolved", owner: "Claire Dubois" },
  },
  {
    seq: 14, daysAgo: 30, time: "18:30", rating: 4, channel: null,
    name: "Ethan Clarke", email: "ethan.clarke@example.org",
    message: "Thanks for the quick refund on the chair I sent back.",
    expect: { theme: "billing", ...PRAISE },
  },
  {
    seq: 15, daysAgo: 29, time: "15:25", rating: 1, channel: "web",
    name: "Mei Wong", email: "mei.wong@example.net",
    message: "I was charged more for the lamp than the price on the product listing.",
    expect: { theme: "billing", ...COMPLAINT },
    caseState: { status: "resolved", owner: "Jonas Berg" },
  },
  {
    seq: 16, daysAgo: 28, time: "11:40", rating: null, channel: "chat",
    name: "Oliver Grant", email: "oliver.grant@example.com",
    message: "Will the courier carry a wardrobe upstairs, or only to the front door?",
    expect: { theme: "delivery", ...QUESTION },
  },
  {
    seq: 17, daysAgo: 27, time: "08:20", rating: 1, channel: "phone",
    name: "Amara Obi", email: "amara.obi@example.org",
    message: "You took the payment for my dinner set three times. I need two of them refunded right away.",
    expect: { theme: "billing", ...ESCALATION },
    caseState: { status: "resolved", owner: "Maya Chen" },
  },
  {
    seq: 18, daysAgo: 26, time: "17:15", rating: 5, channel: null,
    name: "Leo Fischer", email: "leo.fischer@example.net",
    message: "The cast iron pan is great quality and heats evenly.",
    expect: { theme: "product_quality", ...PRAISE },
  },
  {
    seq: 19, daysAgo: 25, time: "10:35", rating: 2, channel: "email",
    name: "Hannah Walsh", email: "hannah.walsh@example.com",
    message: "The courier left my rug out in the rain.",
    expect: { theme: "delivery", ...COMPLAINT },
    caseState: { status: "resolved", owner: "Ravi Menon" },
  },
  {
    seq: 20, daysAgo: 24, time: "11:20", rating: 3, channel: "chat",
    name: "Mateo Silva", email: "mateo.silva@example.org",
    message: "Please change my delivery address immediately. I move house on Friday.",
    expect: { theme: "delivery", ...URGENT_REQUEST },
    caseState: { status: "in_progress", owner: "Claire Dubois" },
  },
  {
    seq: 21, daysAgo: 24, time: "19:45", rating: 4, channel: "web",
    name: "Ruth Campbell", email: "ruth.campbell@example.net",
    message: "The bookcase arrived the day after I ordered it.",
    expect: { theme: "delivery", ...PRAISE },
  },
  {
    seq: 22, daysAgo: 23, time: "14:05", rating: null, channel: null,
    name: "Kofi Asante", email: "kofi.asante@example.com",
    message: "My kettle stopped working after two weeks, which is poor.",
    expect: { theme: "product_quality", ...COMPLAINT },
    caseState: { status: "in_progress", owner: "Jonas Berg" },
  },
  {
    seq: 23, daysAgo: 22, time: "16:50", rating: null, channel: "chat",
    name: "Elena Popescu", email: "elena.popescu@example.org",
    message: "Can I split the payment for a sofa across two cards?",
    expect: { theme: "billing", ...QUESTION },
  },
  {
    seq: 24, daysAgo: 21, time: "09:30", rating: null, channel: "phone",
    name: "Jack Murphy", email: "jack.murphy@example.net",
    message: "The bed frame has two broken slats and is not safe to sleep on. This is awful and I need new slats urgently.",
    expect: { theme: "product_quality", ...URGENT_COMPLAINT },
    caseState: { status: "in_progress", owner: "Jonas Berg" },
  },
  {
    seq: 25, daysAgo: 20, time: "13:10", rating: null, channel: "email",
    name: "Yasmin Rahman", email: "yasmin.rahman@example.com",
    message: "Thank you to the support team for helping me choose a lamp.",
    expect: { theme: "support", ...PRAISE },
  },
  {
    seq: 26, daysAgo: 19, time: "20:30", rating: 1, channel: "web",
    name: "Felix Wagner", email: "felix.wagner@example.org",
    message: "I could not log in to see my orders and the password reset email never came.",
    expect: { theme: "website", ...COMPLAINT },
    caseState: { status: "in_progress", owner: "Ravi Menon" },
  },
  {
    seq: 27, daysAgo: 18, time: "12:00", rating: 5, channel: "web",
    name: "Nadia Farouk", email: "nadia.farouk@example.net",
    message: "Checkout was quick and easy. Love the new layout.",
    expect: { theme: "website", ...PRAISE },
  },
  {
    seq: 28, daysAgo: 17, time: "08:50", rating: null, channel: "email",
    name: "George Bennett", email: "george.bennett@example.com",
    message: "I have waited a week for a reply about my return and I am unhappy about it.",
    expect: { theme: "support", ...COMPLAINT },
    caseState: { status: "in_progress", owner: "Claire Dubois" },
  },
  {
    seq: 29, daysAgo: 17, time: "14:10", rating: 2, channel: "phone",
    name: "Ines Costa", email: "ines.costa@example.org",
    message: "My invoice shows a sofa I never ordered and I was charged for it. Please fix this urgently.",
    expect: { theme: "billing", ...ESCALATION },
    caseState: { status: "in_progress", owner: "Maya Chen" },
  },
  {
    seq: 30, daysAgo: 16, time: "15:35", rating: 3, channel: "chat",
    name: "Arjun Mehta", email: "arjun.mehta@example.net",
    message: "Is the cotton in the bath towels good quality? I would like to know before I order.",
    expect: { theme: "product_quality", ...QUESTION },
  },
  {
    seq: 31, daysAgo: 15, time: "10:50", rating: 4, channel: null,
    name: "Lily Thompson", email: "lily.thompson@example.com",
    message: "The wine glasses are excellent quality and feel lovely to hold.",
    expect: { theme: "product_quality", ...PRAISE },
  },
  {
    seq: 32, daysAgo: 14, time: "18:05", rating: 2, channel: "email",
    name: "Callum Reid", email: "callum.reid@example.org",
    message: "I returned the mirror a month ago and still have no refund.",
    expect: { theme: "billing", ...COMPLAINT },
    caseState: { status: "in_progress", owner: "Ravi Menon" },
  },
  {
    seq: 33, daysAgo: 13, time: "07:40", rating: null, channel: "phone",
    name: "Ana Ribeiro", email: "ana.ribeiro@example.net",
    message: "The heater I bought is faulty and smells of burning. Please tell me what to do immediately.",
    expect: { theme: "product_quality", ...URGENT_REQUEST },
    caseState: { status: "in_progress", owner: "Maya Chen" },
  },
  {
    seq: 34, daysAgo: 12, time: "16:15", rating: null, channel: null,
    name: "Piotr Nowak", email: "piotr.nowak@example.com",
    message: "Great price on the oak dining table, and the invoice was clear.",
    expect: { theme: "billing", ...PRAISE },
  },
  {
    seq: 35, daysAgo: 11, time: "10:30", rating: 3, channel: "web",
    name: "Freya Lund", email: "freya.lund@example.org",
    message: "The tracking said delivered but there was nothing at my door. Terrible.",
    expect: { theme: "delivery", ...COMPLAINT },
  },
  {
    seq: 36, daysAgo: 11, time: "21:05", rating: null, channel: "chat",
    name: "Omar Saleh", email: "omar.saleh@example.net",
    message: "Your website will not let me cancel an order before it ships. Awful. Please cancel it immediately.",
    expect: { theme: "website", ...URGENT_COMPLAINT },
  },
  {
    seq: 37, daysAgo: 10, time: "13:20", rating: null, channel: "email",
    name: "Erin Doyle", email: "erin.doyle@example.com",
    message: "What delivery options do you have for the islands?",
    expect: { theme: "delivery", ...QUESTION },
  },
  {
    seq: 38, daysAgo: 9, time: "11:55", rating: 5, channel: "phone",
    name: "Kwame Boateng", email: "kwame.boateng@example.org",
    message: "The delivery team were excellent and took the old mattress away too.",
    expect: { theme: "delivery", ...PRAISE },
  },
  {
    seq: 39, daysAgo: 8, time: "09:40", rating: null, channel: null,
    name: "Rosa Delgado", email: "rosa.delgado@example.net",
    message: "The ceramic vase is damaged at the base and leaks. Very disappointed.",
    expect: { theme: "product_quality", ...COMPLAINT },
  },
  {
    seq: 40, daysAgo: 8, time: "15:55", rating: 4, channel: "web",
    name: "Finn O'Brien", email: "finn.obrien@example.com",
    message: "Happy with how fast my order arrived.",
    expect: { theme: "delivery", ...PRAISE },
  },
  {
    seq: 41, daysAgo: 7, time: "08:15", rating: null, channel: "phone",
    name: "Aaliyah Brooks", email: "aaliyah.brooks@example.org",
    message: "I have been charged for a cancelled order and I am furious. Refund me immediately.",
    expect: { theme: "billing", ...ESCALATION },
  },
  {
    seq: 42, daysAgo: 7, time: "13:30", rating: 1, channel: "web",
    name: "Marcus Hale", email: "marcus.hale@example.net",
    message: "The handle came off my new saucepan the first time I used it. Poor quality.",
    expect: { theme: "product_quality", ...COMPLAINT },
  },
  {
    // One website and one support keyword: the tie goes to website, which the tie order puts first.
    seq: 43, daysAgo: 6, time: "17:45", rating: 3, channel: "chat",
    name: "Jun Park", email: "jun.park@example.com",
    message: "Could you add a colour filter to the lighting page? I could not find a contact link either.",
    expect: { theme: "website", ...QUESTION },
  },
  {
    seq: 44, daysAgo: 5, time: "10:25", rating: 5, channel: null,
    name: "Elsa Lindqvist", email: "elsa.lindqvist@example.org",
    message: "The wool throw is thicker and softer than the photos suggest. Solid quality.",
    expect: { theme: "product_quality", ...PRAISE },
  },
  {
    seq: 45, daysAgo: 4, time: "12:00", rating: null, channel: "email",
    name: "Ibrahim Yusuf", email: "ibrahim.yusuf@example.net",
    message: "My password reset link has expired three times. I need to get into my account urgently to change an order.",
    expect: { theme: "website", ...URGENT_REQUEST },
  },
  {
    seq: 46, daysAgo: 4, time: "17:25", rating: null, channel: "web",
    name: "Molly Kerr", email: "molly.kerr@example.com",
    message: "The courier rang ahead and carried the sofa into the lounge. Great service.",
    expect: { theme: "delivery", ...PRAISE },
  },
  {
    seq: 47, daysAgo: 3, time: "22:10", rating: null, channel: "phone",
    name: "Diego Herrera", email: "diego.herrera@example.org",
    message: "Nobody on your helpline picks up and my new ceiling light is sparking. I am angry and need someone to call me immediately.",
    expect: { theme: "support", ...URGENT_COMPLAINT },
  },
  {
    seq: 48, daysAgo: 2, time: "14:35", rating: null, channel: "chat",
    name: "Anika Shah", email: "anika.shah@example.net",
    message: "Thank you for the evening delivery slot. It made a busy week much easier.",
    expect: { theme: "delivery", ...PRAISE },
  },
  {
    seq: 49, daysAgo: 1, time: "10:10", rating: null, channel: null,
    name: "Theo Lambert", email: "theo.lambert@example.com",
    message: "Do you have a showroom I can visit to see the sofas?",
    expect: { theme: "support", ...QUESTION },
  },
  {
    seq: 50, daysAgo: 1, time: "16:45", rating: 2, channel: "chat",
    name: "Wren Ashby", email: "wren.ashby@example.org",
    message: "I asked the staff in the chat twice for an update on my return and got nowhere.",
    expect: { theme: "support", ...COMPLAINT },
  },
];

// Fixed ids, ending in the entry's seq, so every fresh seed stores the same submissions.
const SUBMISSION_ID_PREFIX = "00000000-0000-4000-8000-0000000000";
const SEQ_DIGITS = 2;

// Rating and channel go in as a form posts them: text, empty when unset.
function seedSubmission(item: SeedItem): RawSubmission {
  return {
    submissionId: `${SUBMISSION_ID_PREFIX}${String(item.seq).padStart(SEQ_DIGITS, "0")}`,
    message: item.message,
    name: item.name,
    email: item.email,
    rating: item.rating === null ? "" : String(item.rating),
    channel: item.channel ?? "",
  };
}

// Moving the calendar date, not subtracting 24-hour days, keeps each local time across a clock change.
function arrival(now: Date, item: SeedItem): Date {
  const [hours, minutes] = item.time.split(":").map(Number);
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - item.daysAgo, hours, minutes);
}

/**
 * Saves each entry through intake, dated back from `now`, and moves its case where the seed has
 * worked on it. A case state is skipped where the item opened no case, as another classifier may
 * label it differently; a classifier that refuses a seed item still stops setup.
 */
export async function loadSeed(db: Db, now: Date): Promise<void> {
  for (const item of SEED_ITEMS) {
    const result = await intake(db, seedSubmission(item), { now: arrival(now, item) });
    if (result.status !== "saved") throw new Error(`Seed item ${item.seq} was not saved: ${result.status}.`);
    if (!item.caseState || result.caseNumber === null) continue;
    const ownerWrite = setCaseOwner(db, result.caseNumber, item.caseState.owner);
    const statusWrite = setCaseStatus(db, result.caseNumber, item.caseState.status);
    if (ownerWrite === "not_found" || statusWrite === "not_found") {
      throw new Error(`Seed item ${item.seq} could not move its case.`);
    }
  }
}
