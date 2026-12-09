import type { CSSProperties } from "react";
import { axisTicks, chartCaption, itemCount, labelledDays } from "@/lib/daily-chart";
import { formatDay, formatShortDay } from "@/lib/format";
import type { LocalDate } from "@/lib/local-date";
import type { DashboardCounts } from "@/server/queries/dashboard";
import styles from "./dashboard.module.css";

const FULL_HEIGHT_PERCENT = 100;

const heightOf = (value: number, top: number) => `${(value / top) * FULL_HEIGHT_PERCENT}%`;

type DailyTrendChartProps = {
  daily: DashboardCounts["daily"];
  /** Marks this day as still under way wherever it falls in the range. */
  today: LocalDate;
};

// HTML rather than a scaled SVG, so the axis text stays the same size at every card width.
export function DailyTrendChart({ daily, today }: DailyTrendChartProps) {
  if (daily.length === 0) return null;
  const ticks = axisTicks(Math.max(...daily.map(({ count }) => count)));
  const top = ticks[ticks.length - 1];
  const labelled = labelledDays(daily.map(({ day }) => day), today);
  const last = daily.length - 1;
  const hasToday = daily.some(({ day }) => day === today);
  const columns: CSSProperties = { gridTemplateColumns: `repeat(${daily.length}, minmax(0, 1fr))` };
  const caption = chartCaption(daily);
  const summary =
    `Items per day from ${formatDay(daily[0].day)} to ${formatDay(daily[last].day)}: ${caption}` +
    (hasToday ? `. Today, ${formatDay(today)}, is still under way` : "");

  return (
    <>
      <p className={styles.chartCaption}>{caption}</p>
      <div role="img" aria-label={summary} className={styles.dailyChart}>
        <div className={styles.yAxis}>
          {ticks.map((tick) => (
            <span key={tick} className={styles.tick} style={{ bottom: heightOf(tick, top) }}>
              {tick}
            </span>
          ))}
        </div>
        <div className={styles.plot} style={columns}>
          {ticks.map((tick) => (
            <span key={tick} className={styles.gridline} style={{ bottom: heightOf(tick, top) }} />
          ))}
          {daily.map(({ day, count }) => {
            const isToday = day === today;
            return (
              <div
                key={day}
                className={styles.slot}
                data-day={day}
                data-count={count}
                data-today={isToday || undefined}
                title={`${formatShortDay(day)}${isToday ? " (today so far)" : ""}: ${itemCount(count)}`}
              >
                <span
                  className={isToday ? `${styles.bar} ${styles.todayBar}` : styles.bar}
                  style={{ height: heightOf(count, top) }}
                />
              </div>
            );
          })}
        </div>
        <div className={styles.dayLabels} style={columns}>
          {daily.map(({ day }, i) => (
            <span key={day} className={styles.dayLabel}>
              {labelled[i] ? (
                <span className={styles.dayLabelText}>
                  {day === today ? "Today" : formatShortDay(day)}
                </span>
              ) : null}
            </span>
          ))}
        </div>
      </div>
    </>
  );
}
