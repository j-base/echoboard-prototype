import type { Metadata } from "next";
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

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
