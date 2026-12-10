import Link from "next/link";
import { LabelBadges } from "@/components/decision/LabelBadges";
import { DataTable } from "@/components/ui/DataTable";
import ui from "@/components/ui/ui.module.css";
import { ACTION_LABELS } from "@/lib/domain";
import {
  caseHref,
  formatCaseNumber,
  formatItemNumber,
  formatMessageStart,
  itemHref,
} from "@/lib/format";
import type { WorklistRow } from "@/server/queries/worklist";
import styles from "./feedback.module.css";

const COLUMNS = ["Arrived", "Item", "Customer", "Message", "Labels", "Action", "Reason", "Case"] as const;
const ARRIVAL_DAY = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" });
const ARRIVAL_TIME = new Intl.DateTimeFormat("en-GB", { timeStyle: "short" });

// The day over the time, so the column takes the width of a date rather than of a date and a time.
function Arrival({ at }: { at: Date }) {
  return (
    <time dateTime={at.toISOString()}>
      {ARRIVAL_DAY.format(at)}
      <br />
      {ARRIVAL_TIME.format(at)}
    </time>
  );
}

// A dash reads as nothing at a glance; the hidden words name it for a screen reader.
function NoCase() {
  return (
    <>
      <span aria-hidden="true" className={styles.noCase}>
        —
      </span>
      <span className={ui.visuallyHidden}>No case</span>
    </>
  );
}

export function WorklistTable({ rows }: { rows: readonly WorklistRow[] }) {
  return (
    <DataTable label="Feedback items, newest first" columns={COLUMNS}>
      {rows.map((row) => (
        <tr key={row.number} data-item={row.number}>
          <td className={ui.nowrap}>
            <Arrival at={row.arrivedAt} />
          </td>
          <td className={ui.nowrap}>
            <Link href={itemHref(row.number)}>{formatItemNumber(row.number)}</Link>
          </td>
          <td>{row.customerName}</td>
          <td className={styles.messageStart}>{formatMessageStart(row.message)}</td>
          <td>
            <LabelBadges theme={row.theme} sentiment={row.sentiment} urgency={row.urgency} stacked />
          </td>
          <td className={styles.action}>{ACTION_LABELS[row.action]}</td>
          <td className={styles.reason}>{row.actionReason}</td>
          <td className={ui.nowrap}>
            {row.caseNumber === null ? (
              <NoCase />
            ) : (
              <Link href={caseHref(row.caseNumber)}>{formatCaseNumber(row.caseNumber)}</Link>
            )}
          </td>
        </tr>
      ))}
    </DataTable>
  );
}
