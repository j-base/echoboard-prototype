import { startOfDay, type LocalDate } from "@/lib/local-date";
import type { DashboardCounts } from "@/server/queries/dashboard";
import styles from "./dashboard.module.css";

const WIDTH = 640;
const HEIGHT = 200;
const PAD_X = 8;
// Room above the highest point for its label.
const PAD_TOP = 28;
const PAD_BOTTOM = 8;
const POINT_RADIUS = 3;
const LABEL_GAP = 8;
// A label within this share of the width from either end runs inward, away from the edge.
const EDGE_SHARE = 0.2;

const SHORT_DAY = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
const LONG_DAY = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" });

type Point = { day: LocalDate; count: number; x: number; y: number };
type Anchor = "start" | "middle" | "end";

function plot(daily: DashboardCounts["daily"]): Point[] {
  // At least 1, so a range with no items draws a flat line on the axis rather than dividing by zero.
  const top = Math.max(1, ...daily.map(({ count }) => count));
  const step = daily.length > 1 ? (WIDTH - 2 * PAD_X) / (daily.length - 1) : 0;
  const left = daily.length > 1 ? PAD_X : WIDTH / 2;
  const plotHeight = HEIGHT - PAD_TOP - PAD_BOTTOM;
  return daily.map(({ day, count }, i) => ({
    day,
    count,
    x: left + i * step,
    y: HEIGHT - PAD_BOTTOM - (count / top) * plotHeight,
  }));
}

// The first of the busiest days, when several tie.
function peakIndex(points: Point[]): number {
  return points.reduce((best, point, i) => (point.count > points[best].count ? i : best), 0);
}

function anchorAt(x: number): Anchor {
  if (x < WIDTH * EDGE_SHARE) return "start";
  if (x > WIDTH * (1 - EDGE_SHARE)) return "end";
  return "middle";
}

const dayAndCount = ({ day, count }: Point) => `${SHORT_DAY.format(startOfDay(day))}: ${count}`;
const longDay = (day: LocalDate) => LONG_DAY.format(startOfDay(day));

export function TrendLine({ daily }: { daily: DashboardCounts["daily"] }) {
  const points = plot(daily);
  if (points.length === 0) return null;
  const last = points.length - 1;
  const peakAt = peakIndex(points);
  const peak = points[peakAt];
  const summary =
    `Items per day from ${longDay(points[0].day)} to ${longDay(points[last].day)}, ` +
    `the most ${peak.count} on ${longDay(peak.day)}`;

  return (
    <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={summary} className={styles.trend}>
      <line
        x1={PAD_X}
        x2={WIDTH - PAD_X}
        y1={HEIGHT - PAD_BOTTOM}
        y2={HEIGHT - PAD_BOTTOM}
        className={styles.trendAxis}
      />
      <polyline points={points.map(({ x, y }) => `${x},${y}`).join(" ")} className={styles.trendLine} />
      {points.map((point) => (
        <circle
          key={point.day}
          cx={point.x}
          cy={point.y}
          r={POINT_RADIUS}
          data-day={point.day}
          data-count={point.count}
          className={styles.trendPoint}
        >
          <title>{dayAndCount(point)}</title>
        </circle>
      ))}
      {/* A day that is both the first and the peak, say, is labelled once. */}
      {[...new Set([0, peakAt, last])].map((i) => (
        <text
          key={points[i].day}
          x={points[i].x}
          y={points[i].y - LABEL_GAP}
          textAnchor={anchorAt(points[i].x)}
          className={styles.trendLabel}
        >
          {dayAndCount(points[i])}
        </text>
      ))}
    </svg>
  );
}
