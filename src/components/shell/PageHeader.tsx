import type { ReactNode } from "react";
import styles from "./shell.module.css";

type PageHeaderProps = {
  title: string;
  actions?: ReactNode;
};

export function PageHeader({ title, actions }: PageHeaderProps) {
  return (
    <header className={styles.pageHeader}>
      <h1 className={styles.pageTitle}>{title}</h1>
      {actions ? <div className={styles.headerActions}>{actions}</div> : null}
    </header>
  );
}
