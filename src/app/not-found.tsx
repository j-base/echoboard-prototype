import Link from "next/link";
import { PublicAside } from "@/components/ui/PublicAside";
import { PublicFrame } from "@/components/ui/PublicFrame";
import styles from "@/components/ui/ui.module.css";
import { getSession, requireLocalHost } from "@/server/auth/session";

// Outside both page groups, so it draws the public pages' frame itself. It refuses a request addressed
// to another name first, then reads whether someone is signed in without asking them to be, so a
// signed-in analyst is pointed back to their own pages.
export default async function NotFound() {
  await requireLocalHost();
  const analyst = await getSession();
  return (
    <PublicFrame>
      <h1 className={styles.pageTitle}>Not found</h1>
      <p className={styles.lead}>There is no page at this address.</p>
      {analyst ? (
        <Link href="/dashboard">Go to the dashboard</Link>
      ) : (
        <>
          <Link href="/">Go to the feedback form</Link>
          <PublicAside href="/login">Staff sign in</PublicAside>
        </>
      )}
    </PublicFrame>
  );
}
