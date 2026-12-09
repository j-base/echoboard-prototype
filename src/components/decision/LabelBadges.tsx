import { Badge, SENTIMENT_TONES, URGENCY_TONES } from "@/components/ui/Badge";
import { SENTIMENT_LABELS, THEME_LABELS, URGENCY_LABELS } from "@/lib/domain";
import type { Labels } from "@/server/classifier/types";
import styles from "./decision.module.css";

type LabelBadgesProps = Labels & {
  stacked?: boolean;
};

// Stacked, one badge a line in a fixed order, so a list's rows line up instead of wrapping unevenly.
export function LabelBadges({ theme, sentiment, urgency, stacked = false }: LabelBadgesProps) {
  return (
    <ul aria-label="Labels" className={stacked ? `${styles.labels} ${styles.stacked}` : styles.labels}>
      <li>
        <Badge>{THEME_LABELS[theme]}</Badge>
      </li>
      <li>
        <Badge tone={SENTIMENT_TONES[sentiment]}>{SENTIMENT_LABELS[sentiment]}</Badge>
      </li>
      <li>
        <Badge tone={URGENCY_TONES[urgency]}>{URGENCY_LABELS[urgency]}</Badge>
      </li>
    </ul>
  );
}
