import type { ReactNode } from "react";
import styles from "./ui.module.css";

type DataTableProps = {
  label: string;
  columns: readonly string[];
  children: ReactNode;
};

export function DataTable({ label, columns, children }: DataTableProps) {
  return (
    <div className={styles.tableWrap}>
      <table className={styles.table} aria-label={label}>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column} scope="col">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
