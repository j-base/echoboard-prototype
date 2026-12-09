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

// The status line stays in the page, empty until a change lands, so a screen reader announces its text.
function ChangeOutcome({ state }: { state: CaseChangeState }) {
  return (
    <>
      <p role="status" className={`${styles.outcome} ${styles.changed}`}>
        {state.status === "changed" ? state.message : null}
      </p>
      {state.status === "error" ? (
        <p role="alert" className={`${ui.fieldError} ${styles.outcome}`}>
          {state.message}
        </p>
      ) : null}
    </>
  );
}

function MoveButtons({ status }: { status: CaseStatus }) {
  const { pending } = useFormStatus();
  const forward = CASE_STATUSES[CASE_STATUSES.indexOf(status) + 1];
  return CASE_STATUSES.filter((next) => next !== status).map((next) => (
    <Button
      key={next}
      type="submit"
      name="status"
      value={next}
      variant={next === forward ? "primary" : "secondary"}
      disabled={pending}
    >
      {`Move to ${CASE_STATUS_LABELS[next]}`}
    </Button>
  ));
}

// Mounted once per case, so a change's confirmation outlives the refresh that brings the new owner
// and status. A select shows its default only when it mounts and React resets a form to it after the
// action, so the owner choice alone is keyed on the owner.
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
            key={owner ?? ""}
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
        <ChangeOutcome state={assignState} />
      </form>
      <form action={move}>
        <input type="hidden" name="caseNumber" value={caseNumber} />
        <div className={styles.controlRow}>
          <MoveButtons status={status} />
        </div>
        <ChangeOutcome state={moveState} />
      </form>
    </div>
  );
}
