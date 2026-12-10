import type { Metadata } from "next";
import { CountTiles } from "@/components/dashboard/CountTiles";
import { DailyTrendChart } from "@/components/dashboard/DailyTrendChart";
import styles from "@/components/dashboard/dashboard.module.css";
import { DateRangeControl } from "@/components/dashboard/DateRangeControl";
import { ThemeBars } from "@/components/dashboard/ThemeBars";
import { PageHeader } from "@/components/shell/PageHeader";
import { Card } from "@/components/ui/Card";
import ui from "@/components/ui/ui.module.css";
import { today } from "@/lib/local-date";
import { requireAnalyst } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { dashboardCounts, firstItemDay } from "@/server/queries/dashboard";
import { parseDateRange } from "@/server/queries/date-range";

export const metadata: Metadata = { title: "Dashboard" };

// The first of a repeated name, as URLSearchParams.get reads it.
function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  await requireAnalyst();
  const params = await searchParams;
  const query = { range: first(params.range), from: first(params.from), to: first(params.to) };
  const db = getDb();
  const currentDay = today();
  const range = parseDateRange(query, currentDay, firstItemDay(db));
  const header = (
    <PageHeader title="Dashboard" actions={<DateRangeControl range={range} typed={query} />} />
  );

  if (!range.ok) {
    return (
      <>
        {header}
        <div role="alert" className={ui.banner}>
          {range.error}
        </div>
      </>
    );
  }

  const counts = dashboardCounts(db, range.from, range.to);
  return (
    <>
      {header}
      <CountTiles total={counts.total} bySentiment={counts.bySentiment} />
      <div className={styles.charts}>
        <Card title="Feedback by theme">
          <ThemeBars byTheme={counts.byTheme} />
        </Card>
        <Card title="Daily trend">
          <DailyTrendChart daily={counts.daily} today={currentDay} />
        </Card>
      </div>
    </>
  );
}
