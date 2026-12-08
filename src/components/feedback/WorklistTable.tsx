import Link from "next/link";
import { LabelBadges } from "@/components/decision/LabelBadges";
import { DataTable } from "@/components/ui/DataTable";
import ui from "@/components/ui/ui.module.css";
import { ACTION_LABELS } from "@/lib/domain";
import {
  caseHref,
  formatArrival,
  formatCaseNumber,
  formatItemNumber,
  formatMessageStart,
  itemHref,
} from "@/lib/format";
import type { WorklistRow } from "@/server/queries/worklist";
import styles from "./feedback.module.css";

const COLUMNS = ["Arrived", "Item", "Customer", "Message", "Labels", "Action", "Reason", "Case"] as const;

export function WorklistTable({ rows }: { rows: readonly WorklistRow[] }) {
  return (
    <DataTable label="Feedback items, newest first" columns={COLUMNS}>
      {rows.map((row) => (
        <tr key={row.number} data-item={row.number}>
          <td className={ui.nowrap}>
            <time dateTime={row.arrivedAt.toISOString()}>{formatArrival(row.arrivedAt)}</time>
          </td>
          <td className={ui.nowrap}>
            <Link href={itemHref(row.number)}>{formatItemNumber(row.number)}</Link>
          </td>
          <td>{row.customerName}</td>
          <td className={styles.messageStart}>{formatMessageStart(row.message)}</td>
          <td>
            <LabelBadges theme={row.theme} sentiment={row.sentiment} urgency={row.urgency} />
          </td>
          <td className={styles.action}>{ACTION_LABELS[row.action]}</td>
          <td className={styles.reason}>{row.actionReason}</td>
          <td className={ui.nowrap}>
            {row.caseNumber === null ? (
              "None"
            ) : (
              <Link href={caseHref(row.caseNumber)}>{formatCaseNumber(row.caseNumber)}</Link>
            )}
          </td>
        </tr>
      ))}
    </DataTable>
  );
}
