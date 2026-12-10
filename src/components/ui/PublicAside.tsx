import Link from "next/link";
import styles from "./ui.module.css";

// A quiet way between the customer's pages and the staff's, kept below a public page's own content.
export function PublicAside({ href, children }: { href: string; children: string }) {
  return (
    <p className={styles.publicAside}>
      <Link href={href}>{children}</Link>
    </p>
  );
}
