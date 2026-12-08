import Link from "next/link";
import { ActionReason } from "@/components/decision/ActionReason";
import { ExplainPanel } from "@/components/decision/ExplainPanel";
import { LabelBadges } from "@/components/decision/LabelBadges";
import { Card } from "@/components/ui/Card";
import ui from "@/components/ui/ui.module.css";
import { CHANNEL_LABELS } from "@/lib/domain";
import { caseHref, formatArrival, formatCaseNumber, formatItemNumber } from "@/lib/format";
import type { ItemDetail } from "@/server/queries/worklist";
import styles from "./feedback.module.css";

const NOT_GIVEN = "Not given";

export function ItemView({ item }: { item: ItemDetail }) {
  return (
    <div className={ui.viewGrid}>
      <Card title="Summary">
        <dl className={styles.facts}>
          <dt>Item</dt>
          <dd>{formatItemNumber(item.number)}</dd>
          <dt>Arrived</dt>
          <dd>
            <time dateTime={item.arrivedAt.toISOString()}>{formatArrival(item.arrivedAt)}</time>
          </dd>
          <dt>Name</dt>
          <dd>{item.customerName}</dd>
          <dt>Email</dt>
          <dd>{item.customerEmail}</dd>
          <dt>Rating</dt>
          <dd>{item.rating ?? NOT_GIVEN}</dd>
          <dt>Channel</dt>
          <dd>{item.channel ? CHANNEL_LABELS[item.channel] : NOT_GIVEN}</dd>
          <dt>Labels</dt>
          <dd>
            <LabelBadges theme={item.theme} sentiment={item.sentiment} urgency={item.urgency} />
          </dd>
        </dl>
      </Card>
      <div className={styles.column}>
        <Card>
          <ActionReason action={item.action} reason={item.actionReason} />
        </Card>
        <Card title="Message">
          <p className={styles.message}>{item.message}</p>
        </Card>
      </div>
      <div className={styles.column}>
        <Card title="Case">
          <p className={styles.plain}>
            {item.caseNumber === null ? (
              "None"
            ) : (
              <Link href={caseHref(item.caseNumber)}>{formatCaseNumber(item.caseNumber)}</Link>
            )}
          </p>
        </Card>
        <Card>
          <ExplainPanel item={item} />
        </Card>
      </div>
    </div>
  );
}
