import Link from "next/link";
import { ActionReason } from "@/components/decision/ActionReason";
import { ExplainPanel } from "@/components/decision/ExplainPanel";
import { LabelBadges } from "@/components/decision/LabelBadges";
import { Badge, STATUS_TONES } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { EmailAddress } from "@/components/ui/EmailAddress";
import ui from "@/components/ui/ui.module.css";
import { CASE_STATUS_LABELS } from "@/lib/domain";
import { formatCaseNumber, formatItemNumber, formatOwner, itemHref } from "@/lib/format";
import type { CaseDetail } from "@/server/queries/cases";
import { CaseControls } from "./CaseControls";
import { StageChevrons } from "./StageChevrons";

export function CaseView({ detail }: { detail: CaseDetail }) {
  return (
    <div className={ui.viewGrid}>
      <Card title="Summary" className={ui.summaryArea}>
        <dl className={ui.facts}>
          <dt>Case</dt>
          <dd>{formatCaseNumber(detail.number)}</dd>
          <dt>Status</dt>
          <dd>
            <Badge tone={STATUS_TONES[detail.status]}>{CASE_STATUS_LABELS[detail.status]}</Badge>
          </dd>
          <dt>Owner</dt>
          <dd>{formatOwner(detail.owner)}</dd>
          <dt>Escalated</dt>
          <dd>{detail.escalated ? <Badge tone="rose">Escalated</Badge> : "No"}</dd>
          <dt>Customer</dt>
          <dd>{detail.customerName}</dd>
          <dt>Email</dt>
          <dd>
            <EmailAddress address={detail.customerEmail} />
          </dd>
          <dt>Labels</dt>
          <dd>
            <LabelBadges theme={detail.theme} sentiment={detail.sentiment} urgency={detail.urgency} />
          </dd>
        </dl>
      </Card>
      <div className={`${ui.column} ${ui.workArea}`}>
        <StageChevrons status={detail.status} />
        <Card>
          <ActionReason action={detail.action} reason={detail.actionReason} />
        </Card>
        <Card title="Message">
          <p className={ui.message}>{detail.message}</p>
        </Card>
        <Card title="Work on the case">
          <CaseControls
            key={detail.number}
            caseNumber={detail.number}
            owner={detail.owner}
            status={detail.status}
          />
        </Card>
      </div>
      <div className={`${ui.column} ${ui.asideArea}`}>
        <Card title="Feedback item">
          <p className={ui.plain}>
            <Link href={itemHref(detail.itemNumber)}>{formatItemNumber(detail.itemNumber)}</Link>
          </p>
        </Card>
        <Card>
          <ExplainPanel item={detail} />
        </Card>
      </div>
    </div>
  );
}
