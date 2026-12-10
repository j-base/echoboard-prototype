"use client";

import { useActionState, useEffect, useRef, type RefObject } from "react";
import { SubmitButton } from "@/components/ui/SubmitButton";
import styles from "@/components/ui/ui.module.css";
import {
  CHANNEL_LABELS,
  CHANNELS,
  HIGHEST_RATING,
  LOWEST_RATING,
  MAX_MESSAGE_LENGTH,
} from "@/lib/domain";
import { submitFeedback, type FeedbackFormState } from "@/server/actions/feedback";
import type { Field } from "@/server/intake/submission-schema";

const INITIAL_STATE: FeedbackFormState = { status: "idle" };
const NO_VALUES: Record<Field, string> = { message: "", name: "", email: "", rating: "", channel: "" };
const RATINGS = Array.from({ length: HIGHEST_RATING - LOWEST_RATING + 1 }, (_, i) =>
  String(LOWEST_RATING + i),
);

const RATING_HINT_ID = "feedback-rating-hint";

const fieldId = (field: Field) => `feedback-${field}`;
const errorId = (field: Field) => `feedback-${field}-error`;

function problemCount(count: number): string {
  return count === 1
    ? "There is 1 problem with your feedback."
    : `There are ${count} problems with your feedback.`;
}

function bannerFor(state: Exclude<FeedbackFormState, { status: "idle" | "saved" }>): string {
  if (state.status === "failed") return "We could not save your feedback. Please try again.";
  if (state.status === "already_sent") {
    return "This form was already sent, so this message was not saved. Press Send feedback to send it as new feedback.";
  }
  return problemCount(Object.keys(state.errors).length);
}

function Required() {
  return (
    <span aria-hidden="true" className={styles.required}>
      {" *"}
    </span>
  );
}

function FieldError({ field, text }: { field: Field; text: string | undefined }) {
  return text ? (
    <p id={errorId(field)} className={styles.fieldError}>
      {text}
    </p>
  ) : null;
}

function errorProps(field: Field, text: string | undefined) {
  return text ? { "aria-invalid": true, "aria-describedby": errorId(field) } : {};
}

type TextFieldProps = {
  field: "name" | "email";
  label: string;
  type: "text" | "email";
  autoComplete: string;
  value: string;
  error: string | undefined;
};

function TextField({ field, label, type, autoComplete, value, error }: TextFieldProps) {
  return (
    <div className={styles.field}>
      <label htmlFor={fieldId(field)} className={styles.label}>
        {label}
        <Required />
      </label>
      <input
        id={fieldId(field)}
        name={field}
        type={type}
        autoComplete={autoComplete}
        required
        defaultValue={value}
        className={styles.input}
        {...errorProps(field, error)}
      />
      <FieldError field={field} text={error} />
    </div>
  );
}

type ChoiceFieldProps = { value: string; error: string | undefined };

function ChannelField({ value, error }: ChoiceFieldProps) {
  return (
    <div className={styles.field}>
      <label htmlFor={fieldId("channel")} className={styles.label}>
        Channel
      </label>
      {/* React applies a select's defaultValue only when it mounts, so the key remounts it with the sent choice. */}
      <select
        key={value}
        id={fieldId("channel")}
        name="channel"
        defaultValue={value}
        className={styles.select}
        {...errorProps("channel", error)}
      >
        <option value="">Not given</option>
        {CHANNELS.map((channel) => (
          <option key={channel} value={channel}>
            {CHANNEL_LABELS[channel]}
          </option>
        ))}
      </select>
      <FieldError field="channel" text={error} />
    </div>
  );
}

// The scale's meaning is a description, so each choice's own name stays its bare number.
function RatingField({ value, error }: ChoiceFieldProps) {
  const describedBy = error ? `${RATING_HINT_ID} ${errorId("rating")}` : RATING_HINT_ID;
  return (
    <fieldset className={styles.field} aria-invalid={error ? true : undefined} aria-describedby={describedBy}>
      <legend className={styles.label}>Rating</legend>
      <p id={RATING_HINT_ID} className={styles.hint}>
        {`${LOWEST_RATING} = poor, ${HIGHEST_RATING} = great`}
      </p>
      <div className={styles.choices}>
        <label className={styles.choice}>
          <input type="radio" name="rating" value="" defaultChecked={value === ""} />
          No rating
        </label>
        {RATINGS.map((rating) => (
          <label key={rating} className={styles.choice}>
            <input type="radio" name="rating" value={rating} defaultChecked={value === rating} />
            {rating}
          </label>
        ))}
      </div>
      <FieldError field="rating" text={error} />
    </fieldset>
  );
}

// Nothing the rules worked out is shown here: the customer sees no number, label or action.
function Confirmation({ ref }: { ref: RefObject<HTMLDivElement | null> }) {
  return (
    <>
      <h1 className={styles.pageTitle}>{"Thanks, we've got it"}</h1>
      <div ref={ref} role="status" tabIndex={-1}>
        <p className={styles.confirmation}>Thank you for your feedback. We read every message.</p>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a full load renders a new form with a new submission id, where a client-side link would keep this confirmation's state */}
        <a href="/">Leave more feedback</a>
      </div>
    </>
  );
}

// The server is the only validator. React clears a form after its action, so a refused or
// failed submission's values come back from the server and refill the fields as their defaults,
// with the submission id the next send uses.
export function FeedbackForm({ submissionId }: { submissionId: string }) {
  const [state, formAction] = useActionState(submitFeedback, INITIAL_STATE);
  const bannerRef = useRef<HTMLDivElement>(null);
  const confirmationRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bannerRef.current?.focus();
    confirmationRef.current?.focus();
  }, [state]);

  if (state.status === "saved") return <Confirmation ref={confirmationRef} />;

  const errors = state.status === "invalid" ? state.errors : {};
  const values = state.status === "idle" ? NO_VALUES : state.values;
  const nextSubmissionId = state.status === "idle" ? submissionId : state.submissionId;

  return (
    <>
      <h1 className={styles.pageTitle}>Leave feedback</h1>
      <p className={styles.lead}>Tell us how your order went. Fields marked * are required.</p>
      <form action={formAction} noValidate>
        {state.status !== "idle" ? (
          <div ref={bannerRef} role="alert" tabIndex={-1} className={styles.banner}>
            {bannerFor(state)}
          </div>
        ) : null}
        <input type="hidden" name="submissionId" value={nextSubmissionId} />
        <div className={styles.fieldRow}>
          <TextField
            field="name"
            label="Name"
            type="text"
            autoComplete="name"
            value={values.name}
            error={errors.name}
          />
          <TextField
            field="email"
            label="Email"
            type="email"
            autoComplete="email"
            value={values.email}
            error={errors.email}
          />
        </div>
        <div className={styles.fieldRow}>
          <ChannelField value={values.channel} error={errors.channel} />
          <RatingField value={values.rating} error={errors.rating} />
        </div>
        <div className={styles.field}>
          <label htmlFor={fieldId("message")} className={styles.label}>
            Message
            <Required />
          </label>
          <textarea
            id={fieldId("message")}
            name="message"
            required
            // The browser cuts a longer paste; the server checks the same limit, a line break counted once.
            maxLength={MAX_MESSAGE_LENGTH}
            defaultValue={values.message}
            className={styles.textarea}
            {...errorProps("message", errors.message)}
          />
          <FieldError field="message" text={errors.message} />
        </div>
        <div className={styles.formActions}>
          <SubmitButton>Send feedback</SubmitButton>
        </div>
      </form>
    </>
  );
}
