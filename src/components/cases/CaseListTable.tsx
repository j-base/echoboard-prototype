import Link from "next/link";
import { Badge, STATUS_TONES } from "@/components/ui/Badge";
import { DataTable } from "@/components/ui/DataTable";
import ui from "@/components/ui/ui.module.css";
import { CASE_STATUS_LABELS, THEME_LABELS } from "@/lib/domain";
import { caseHref, formatArrival, formatCaseNumber, formatOwner } from "@/lib/format";
import type { CaseRow } from "@/server/queries/cases";

const COLUMNS = ["Case", "Theme", "Escalated", "Status", "Owner", "Item arrived"] as const;

export function CaseListTable({ rows }: { rows: readonly CaseRow[] }) {
  return (
    <DataTable label="Cases, newest first" columns={COLUMNS}>
      {rows.map((row) => (
        <tr key={row.number} data-case={row.number}>
          <td className={ui.nowrap}>
            <Link href={caseHref(row.number)}>{formatCaseNumber(row.number)}</Link>
          </td>
          <td>
            <Badge>{THEME_LABELS[row.theme]}</Badge>
          </td>
          <td>{row.escalated ? <Badge tone="rose">Escalated</Badge> : null}</td>
          <td>
            <Badge tone={STATUS_TONES[row.status]}>{CASE_STATUS_LABELS[row.status]}</Badge>
          </td>
          <td className={ui.nowrap}>{formatOwner(row.owner)}</td>
          <td className={ui.nowrap}>
            <time dateTime={row.arrivedAt.toISOString()}>{formatArrival(row.arrivedAt)}</time>
          </td>
        </tr>
      ))}
    </DataTable>
  );
}
