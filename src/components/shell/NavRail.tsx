import { Briefcase, LayoutDashboard, LogOut, MessageSquareText } from "lucide-react";
import { Wordmark } from "@/components/ui/Wordmark";
import { signOut } from "@/server/actions/auth";
import { NavLink } from "./NavLink";
import styles from "./shell.module.css";

const ICON_SIZE = 18;

const SECTIONS = [
  { href: "/dashboard", label: "Dashboard", Icon: LayoutDashboard },
  { href: "/feedback", label: "Feedback", Icon: MessageSquareText },
  { href: "/cases", label: "Cases", Icon: Briefcase },
] as const;

// Sign out is a form, never a link, so a prefetch can never end the session.
export function NavRail({ analystName }: { analystName: string }) {
  return (
    <nav aria-label="Main" className={styles.rail}>
      <div className={styles.brand}>
        <Wordmark />
      </div>
      <ul className={styles.sections}>
        {SECTIONS.map(({ href, label, Icon }) => (
          <li key={href}>
            <NavLink href={href}>
              <Icon aria-hidden="true" size={ICON_SIZE} />
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
      <div className={styles.railFooter}>
        <p className={styles.signedIn}>
          Signed in as <strong>{analystName}</strong>
        </p>
        <form action={signOut}>
          <button type="submit" className={styles.signOut}>
            <LogOut aria-hidden="true" size={ICON_SIZE} />
            Sign out
          </button>
        </form>
      </div>
    </nav>
  );
}
