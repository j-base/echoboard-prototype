import { Button } from "@/components/ui/Button";
import ui from "@/components/ui/ui.module.css";
import { startOfDay, type LocalDate } from "@/lib/local-date";
import type { DateRange, RangeChoice } from "@/server/queries/date-range";
import styles from "./dashboard.module.css";

// The select lists the choices in this key order, which holds while no key reads as a whole number.
const RANGE_LABELS: Readonly<Record<RangeChoice, string>> = {
  all: "Every day",
  "7d": "Last 7 days",
  "30d": "Last 30 days",
  custom: "Chosen dates",
};

const DAY_FORMAT = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" });

function ShownDay({ day }: { day: LocalDate }) {
  return <time dateTime={day}>{DAY_FORMAT.format(startOfDay(day))}</time>;
}

type DateRangeControlProps = {
  range: DateRange;
  /** The dates the address held, kept in the fields when the range is refused. */
  typed: { from?: string; to?: string };
};

// A plain GET form, so the chosen range lives in the address and needs no script. React applies
// a field's default only when it mounts, so the key remounts the form when a rail link changes the range.
export function DateRangeControl({ range, typed }: DateRangeControlProps) {
  const from = range.ok ? range.from : (typed.from ?? "");
  const to = range.ok ? range.to : (typed.to ?? "");
  return (
    <form
      key={`${range.choice} ${from} ${to}`}
      method="get"
      action="/dashboard"
      className={styles.dateControl}
    >
      <div className={styles.dateFields}>
        <label className={styles.dateField}>
          Dates
          <select name="range" defaultValue={range.choice} className={ui.select}>
            {Object.entries(RANGE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.dateField}>
          From
          <input type="date" name="from" defaultValue={from} className={ui.input} />
        </label>
        <label className={styles.dateField}>
          To
          <input type="date" name="to" defaultValue={to} className={ui.input} />
        </label>
        <Button type="submit">Apply</Button>
      </div>
      {range.ok ? (
        <p className={styles.shownDates}>
          Showing <ShownDay day={range.from} /> to <ShownDay day={range.to} />
        </p>
      ) : null}
    </form>
  );
}
