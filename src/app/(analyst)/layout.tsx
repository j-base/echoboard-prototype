import { NavRail } from "@/components/shell/NavRail";
import styles from "@/components/shell/shell.module.css";
import { requireAnalyst } from "@/server/auth/session";

// Each page checks the session as well: a page renders alongside this layout rather than after its
// check, and a move between pages does not render the layout again.
export default async function AnalystLayout({ children }: LayoutProps<"/">) {
  const analyst = await requireAnalyst();
  return (
    <div className={styles.shell}>
      <NavRail analystName={analyst.name} />
      <main className={styles.canvas}>{children}</main>
    </div>
  );
}
