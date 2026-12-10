import { and, gte, lt, min } from "drizzle-orm";
import { SENTIMENTS, THEMES, type Sentiment, type Theme } from "@/lib/domain";
import { addDays, daysBetween, localDay, startOfDay, type LocalDate } from "@/lib/local-date";
import type { Db } from "@/server/db/client";
import { feedbackItems } from "@/server/db/schema";

export type DashboardCounts = {
  total: number;
  byTheme: Record<Theme, number>;
  bySentiment: Record<Sentiment, number>;
  daily: { day: LocalDate; count: number }[];
};

function zeroCounts<T extends string>(values: readonly T[]): Record<T, number> {
  return Object.fromEntries(values.map((value) => [value, 0])) as Record<T, number>;
}

/** Counts the items that arrived from the start of `from` to the end of `to`, by local day. */
export function dashboardCounts(db: Db, from: LocalDate, to: LocalDate): DashboardCounts {
  const items = db
    .select({
      arrivedAt: feedbackItems.arrivedAt,
      theme: feedbackItems.theme,
      sentiment: feedbackItems.sentiment,
    })
    .from(feedbackItems)
    .where(
      and(
        gte(feedbackItems.arrivedAt, startOfDay(from)),
        lt(feedbackItems.arrivedAt, startOfDay(addDays(to, 1))),
      ),
    )
    .all();

  const byTheme = zeroCounts(THEMES);
  const bySentiment = zeroCounts(SENTIMENTS);
  const perDay = new Map<LocalDate, number>();
  for (const item of items) {
    byTheme[item.theme] += 1;
    bySentiment[item.sentiment] += 1;
    const day = localDay(item.arrivedAt);
    perDay.set(day, (perDay.get(day) ?? 0) + 1);
  }

  const daily: DashboardCounts["daily"] = [];
  const days = daysBetween(from, to);
  for (let i = 0; i <= days; i += 1) {
    const day = addDays(from, i);
    daily.push({ day, count: perDay.get(day) ?? 0 });
  }
  return { total: items.length, byTheme, bySentiment, daily };
}

export function firstItemDay(db: Db): LocalDate | null {
  const first = db.select({ arrivedAt: min(feedbackItems.arrivedAt) }).from(feedbackItems).get();
  return first?.arrivedAt ? localDay(first.arrivedAt) : null;
}
