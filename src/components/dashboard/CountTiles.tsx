import { SENTIMENT_TONES, type BadgeTone } from "@/components/ui/Badge";
import ui from "@/components/ui/ui.module.css";
import { SENTIMENT_LABELS, SENTIMENTS, type Sentiment } from "@/lib/domain";
import styles from "./dashboard.module.css";

type CountTilesProps = {
  total: number;
  bySentiment: Readonly<Record<Sentiment, number>>;
};

function Tile({ label, count, testId, tone }: { label: string; count: number; testId: string; tone?: BadgeTone }) {
  return (
    <div className={`${ui.card} ${styles.tile}`}>
      <dt className={styles.tileLabel}>{label}</dt>
      <dd className={[styles.tileCount, tone && styles[tone]].filter(Boolean).join(" ")} data-testid={testId}>
        {count}
      </dd>
    </div>
  );
}

export function CountTiles({ total, bySentiment }: CountTilesProps) {
  return (
    <dl className={styles.tiles}>
      <Tile label="Feedback items" count={total} testId="count-total" />
      {SENTIMENTS.map((sentiment) => (
        <Tile
          key={sentiment}
          label={SENTIMENT_LABELS[sentiment]}
          count={bySentiment[sentiment]}
          testId={`count-sentiment-${sentiment}`}
          tone={SENTIMENT_TONES[sentiment]}
        />
      ))}
    </dl>
  );
}
