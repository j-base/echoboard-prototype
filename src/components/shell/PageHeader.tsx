import type { ReactNode } from "react";
import styles from "./shell.module.css";

type PageHeaderProps = {
  title: string;
  note?: string;
  actions?: ReactNode;
};

export function PageHeader({ title, note, actions }: PageHeaderProps) {
  return (
    <header className={styles.pageHeader}>
      <h1 className={styles.pageTitle}>
        {title}
        {note ? <span className={styles.titleNote}>{` · ${note}`}</span> : null}
      </h1>
      {actions ? <div className={styles.headerActions}>{actions}</div> : null}
    </header>
  );
}
