import { z } from "zod";
import { CHANNELS, HIGHEST_RATING, LOWEST_RATING, MAX_MESSAGE_LENGTH } from "@/lib/domain";

export const FIELDS = ["message", "name", "email", "rating", "channel"] as const;
export type Field = (typeof FIELDS)[number];

const MAX_NAME_LENGTH = 100;
// The longest address a mail server accepts.
const MAX_EMAIL_LENGTH = 254;

const EMAIL_FORM = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;
const RATING_OR_NONE = new RegExp(`^([${LOWEST_RATING}-${HIGHEST_RATING}])?$`);
const UUID_FORM = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const COUNT = new Intl.NumberFormat("en-US");
const MESSAGE_EMPTY = "Enter your message.";
const MESSAGE_TOO_LONG = `Keep your message to ${COUNT.format(MAX_MESSAGE_LENGTH)} characters.`;
const NAME_EMPTY = "Enter your name.";
const NAME_TOO_LONG = `Keep your name to ${COUNT.format(MAX_NAME_LENGTH)} characters.`;
const EMAIL_MESSAGE = "Enter an email address like name@example.com.";
const RATING_MESSAGE = "Choose a rating from 1 to 5, or none.";
const CHANNEL_MESSAGE = "Choose web, email, phone or chat, or none.";

// A form sends nothing for an optional choice left unset, which means the same as an empty one.
export const missingAsEmpty = (value: unknown) => value ?? "";
// A browser sends each line break in a text area as CR LF, which the page's length limit counts once.
export const foldLineBreaks = (value: unknown) =>
  typeof value === "string" ? value.replace(/\r\n?/g, "\n") : value;

export const submissionSchema = z.object({
  submissionId: z.string().regex(UUID_FORM),
  message: z.preprocess(
    foldLineBreaks,
    z
      .string({ error: MESSAGE_EMPTY })
      .trim()
      .min(1, MESSAGE_EMPTY)
      .max(MAX_MESSAGE_LENGTH, MESSAGE_TOO_LONG),
  ),
  name: z
    .string({ error: NAME_EMPTY })
    .trim()
    .min(1, NAME_EMPTY)
    .max(MAX_NAME_LENGTH, NAME_TOO_LONG),
  email: z
    .string({ error: EMAIL_MESSAGE })
    .trim()
    .max(MAX_EMAIL_LENGTH, EMAIL_MESSAGE)
    .regex(EMAIL_FORM, EMAIL_MESSAGE),
  rating: z
    .preprocess(
      missingAsEmpty,
      z.string({ error: RATING_MESSAGE }).trim().regex(RATING_OR_NONE, RATING_MESSAGE),
    )
    .transform((value) => (value === "" ? null : Number(value))),
  channel: z
    .preprocess(
      missingAsEmpty,
      z
        .string({ error: CHANNEL_MESSAGE })
        .trim()
        .toLowerCase()
        .pipe(z.union([z.literal(""), z.enum(CHANNELS)], { error: CHANNEL_MESSAGE })),
    )
    .transform((value) => (value === "" ? null : value)),
});

export type Submission = z.infer<typeof submissionSchema>;
