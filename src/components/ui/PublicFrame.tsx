import type { ReactNode } from "react";
import { Card } from "@/components/ui/Card";
import { Wordmark } from "@/components/ui/Wordmark";
import styles from "@/components/ui/ui.module.css";

// The public pages' frame: the light top bar with the wordmark over one centred card.
export function PublicFrame({ children }: { children: ReactNode }) {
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
