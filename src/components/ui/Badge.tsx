import type { CaseStatus, Sentiment, Urgency } from "@/lib/domain";
import styles from "./ui.module.css";

export type BadgeTone = "green" | "rose" | "amber" | "slate";

// Themes take the default slate and an escalated marker rose, as the palette groups them.
export const SENTIMENT_TONES: Readonly<Record<Sentiment, BadgeTone>> = {
  positive: "green",
  neutral: "slate",
  negative: "rose",
};

export const URGENCY_TONES: Readonly<Record<Urgency, BadgeTone>> = {
  low: "slate",
  medium: "amber",
  high: "rose",
};

export const STATUS_TONES: Readonly<Record<CaseStatus, BadgeTone>> = {
  new: "slate",
  in_progress: "amber",
  resolved: "green",
};

type BadgeProps = {
  tone?: BadgeTone;
  children: string;
};

// Text only, never a bare colour, so the meaning survives without colour vision.
export function Badge({ tone = "slate", children }: BadgeProps) {
  return <span className={`${styles.badge} ${styles[tone]}`}>{children}</span>;
}
