import { Check } from "lucide-react";
import { CASE_STATUS_LABELS, CASE_STATUSES, type CaseStatus } from "@/lib/domain";
import styles from "./cases.module.css";

const ICON_SIZE = 14;

type StagePlace = "earlier" | "current" | "later";

function placeOf(index: number, currentIndex: number): StagePlace {
  if (index < currentIndex) return "earlier";
  return index === currentIndex ? "current" : "later";
}

// The bar only shows where the case stands; the buttons beside it move it.
export function StageChevrons({ status }: { status: CaseStatus }) {
  const currentIndex = CASE_STATUSES.indexOf(status);
  return (
    <ol aria-label="Case stage" className={styles.chevrons}>
      {CASE_STATUSES.map((stage, index) => {
        const place = placeOf(index, currentIndex);
        return (
          <li
            key={stage}
            className={`${styles.chevron} ${styles[place]}`}
            aria-current={place === "current" ? "step" : undefined}
          >
            {place === "earlier" ? <Check aria-hidden="true" size={ICON_SIZE} /> : null}
            {CASE_STATUS_LABELS[stage]}
          </li>
        );
      })}
    </ol>
  );
}
