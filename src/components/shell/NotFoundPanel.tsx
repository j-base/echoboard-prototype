"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { formatCaseNumber, formatItemNumber, parseRouteNumber } from "@/lib/format";
import { PageHeader } from "./PageHeader";
import styles from "./shell.module.css";

const KINDS = {
  item: { noun: "feedback item", format: formatItemNumber, list: "/feedback", listName: "feedback list" },
  case: { noun: "case", format: formatCaseNumber, list: "/cases", listName: "case list" },
} as const;

// A not-found file is given no params, so the number comes from the address; one that is no plain
// number is never shown back as if it were one.
export function NotFoundPanel({ kind }: { kind: keyof typeof KINDS }) {
  const { noun, format, list, listName } = KINDS[kind];
  const number = parseRouteNumber(usePathname().split("/").pop() ?? "");
  return (
    <>
      <PageHeader title="Not found" />
      <Card>
        <p className={styles.notFound}>
          {number === null ? `No ${noun} at this address` : `No ${noun} ${format(number)}`}
        </p>
        <Link href={list}>{`Go to the ${listName}`}</Link>
      </Card>
    </>
  );
}
