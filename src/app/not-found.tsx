import Link from "next/link";
import { PublicFrame } from "@/components/ui/PublicFrame";
import styles from "@/components/ui/ui.module.css";

// Outside both page groups, so it draws the public pages' frame itself and asks for no session.
export default function NotFound() {
  return (
    <PublicFrame>
      <h1 className={styles.pageTitle}>Not found</h1>
      <p className={styles.lead}>There is no page at this address.</p>
      <Link href="/">Go to the feedback form</Link>
    </PublicFrame>
  );
}
