import { ACTION_LABELS, type Action } from "@/lib/domain";
import styles from "./decision.module.css";

type ActionReasonProps = {
  action: Action;
  reason: string;
};

// Never the action alone: whoever acts on it sees the rule's reason beside it.
export function ActionReason({ action, reason }: ActionReasonProps) {
  return (
    <dl className={styles.actionReason}>
      <div className={styles.part}>
        <dt>Action</dt>
        <dd className={styles.action}>{ACTION_LABELS[action]}</dd>
      </div>
      <div className={styles.part}>
        <dt>Reason</dt>
        <dd>{reason}</dd>
      </div>
    </dl>
  );
}
