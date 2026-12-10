import type { Metadata } from "next";
import { PublicFrame } from "@/components/ui/PublicFrame";
import styles from "@/components/ui/ui.module.css";
import { hostRefusal } from "@/server/auth/session";
import "./globals.css";

// A build-time render would read a data file the build machine lacks and bake one
// submission id into every form, so every page renders per request.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    template: "%s | Echoboard",
    default: "Echoboard",
  },
};

// The refusal for a request addressed to another name. Each page and action checks the name as well:
// a page renders alongside this layout, and a move between pages does not render it again.
export default async function RootLayout({ children }: LayoutProps<"/">) {
  const refusal = await hostRefusal();
  return (
    <html lang="en">
      <body>
        {refusal === null ? (
          children
        ) : (
          <PublicFrame>
            <h1 className={styles.pageTitle}>Wrong address</h1>
            <p className={styles.lead}>{refusal}</p>
          </PublicFrame>
        )}
      </body>
    </html>
  );
}
