import { Card } from "@/components/ui/Card";
import { Wordmark } from "@/components/ui/Wordmark";
import styles from "@/components/ui/ui.module.css";

export default function PublicLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <header className={styles.topBar}>
        <Wordmark />
      </header>
      <main className={styles.publicMain}>
        <Card className={styles.publicCard}>{children}</Card>
      </main>
    </>
  );
}
