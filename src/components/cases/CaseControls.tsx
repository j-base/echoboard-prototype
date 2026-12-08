"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/Button";
import { SubmitButton } from "@/components/ui/SubmitButton";
import ui from "@/components/ui/ui.module.css";
import { CASE_STATUS_LABELS, CASE_STATUSES, STAFF, type CaseStatus, type StaffName } from "@/lib/domain";
import { assignCase, changeCaseStatus, type CaseChangeState } from "@/server/actions/cases";
import styles from "./cases.module.css";

const INITIAL_STATE: CaseChangeState = { status: "idle" };

type CaseControlsProps = {
  caseNumber: number;
  owner: StaffName | null;
  status: CaseStatus;
};

function ChangeError({ state }: { state: CaseChangeState }) {
  if (state.status !== "error") return null;
  return (
    <p role="alert" className={`${ui.fieldError} ${styles.error}`}>
      {state.message}
    </p>
  );
}

function MoveButtons({ status }: { status: CaseStatus }) {
  const { pending } = useFormStatus();
  return CASE_STATUSES.filter((next) => next !== status).map((next) => (
    <Button key={next} type="submit" name="status" value={next} variant="secondary" disabled={pending}>
      {`Move to ${CASE_STATUS_LABELS[next]}`}
    </Button>
  ));
}

// The owner and status arrive from the server after each change: the parent keys this on them, since
// a select shows its default only when it mounts and React resets a form to it after the action.
export function CaseControls({ caseNumber, owner, status }: CaseControlsProps) {
  const [assignState, assign] = useActionState(assignCase, INITIAL_STATE);
  const [moveState, move] = useActionState(changeCaseStatus, INITIAL_STATE);
  return (
    <div className={styles.controls}>
      <form action={assign}>
        <input type="hidden" name="caseNumber" value={caseNumber} />
        <label htmlFor="case-owner" className={ui.label}>
          Owner
        </label>
        <div className={styles.controlRow}>
          <select
            id="case-owner"
            name="owner"
            defaultValue={owner ?? ""}
            className={`${ui.select} ${styles.ownerChoice}`}
          >
            <option value="">Choose a person</option>
            {STAFF.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
          <SubmitButton>Assign</SubmitButton>
        </div>
        <ChangeError state={assignState} />
      </form>
      <form action={move}>
        <input type="hidden" name="caseNumber" value={caseNumber} />
        <div className={styles.controlRow}>
          <MoveButtons status={status} />
        </div>
        <ChangeError state={moveState} />
      </form>
    </div>
  );
}
