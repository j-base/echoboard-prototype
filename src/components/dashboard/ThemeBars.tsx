import { THEME_LABELS, THEMES, type Theme } from "@/lib/domain";
import styles from "./dashboard.module.css";

const FULL_TRACK_PERCENT = 100;

// The busiest theme fills its track and the others scale to it; with no items every bar is empty.
export function ThemeBars({ byTheme }: { byTheme: Readonly<Record<Theme, number>> }) {
  const most = Math.max(...THEMES.map((theme) => byTheme[theme]));
  return (
    <dl className={styles.bars}>
      {THEMES.map((theme) => {
        const count = byTheme[theme];
        const width = most === 0 ? 0 : (count / most) * FULL_TRACK_PERCENT;
        return (
          <div key={theme} className={styles.barRow}>
            <dt className={styles.barLabel}>{THEME_LABELS[theme]}</dt>
            <dd className={styles.barValue}>
              <span className={styles.barTrack} aria-hidden="true">
                <span className={styles.barFill} style={{ width: `${width}%` }} />
              </span>
              <span className={styles.barCount} data-testid={`count-theme-${theme}`}>
                {count}
              </span>
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
