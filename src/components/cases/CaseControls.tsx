"use client";

import { useActionState, useState } from "react";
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

type CaseForm = "assign" | "move";
type SeenOutcomes = { assign: CaseChangeState; move: CaseChangeState; latest: CaseForm | null };

// A form the browser posts itself, with script off or before the page's script has loaded, comes back
// with its outcome already in the first draw. One press posts one form, so at most one outcome is there.
function postedForm(assignState: CaseChangeState, moveState: CaseChangeState): CaseForm | null {
  if (assignState.status !== "idle") return "assign";
  return moveState.status !== "idle" ? "move" : null;
}

// Each form keeps its own last outcome, but only the newer of the two is shown: the older may no longer
// hold, such as an owner a later move's refresh shows replaced from elsewhere, or an ask for a person
// after a move has landed. Every outcome arrives as a new object, so the one that changed is the newer.
function useLatestOutcome(assignState: CaseChangeState, moveState: CaseChangeState): CaseForm | null {
  const [seen, setSeen] = useState<SeenOutcomes>(() => ({
    assign: assignState,
    move: moveState,
    latest: postedForm(assignState, moveState),
  }));
  if (seen.assign === assignState && seen.move === moveState) return seen.latest;
  const latest = seen.move === moveState ? "assign" : "move";
  setSeen({ assign: assignState, move: moveState, latest });
  return latest;
}

// Mounted once per case, so a change's confirmation outlives the refresh that brings the new owner
// and status. A select shows its default only when it mounts and React resets a form to it after the
// action, so the owner choice alone is keyed on the owner.
export function CaseControls({ caseNumber, owner, status }: CaseControlsProps) {
  const [assignState, assign] = useActionState(assignCase, INITIAL_STATE);
  const [moveState, move] = useActionState(changeCaseStatus, INITIAL_STATE);
  const latest = useLatestOutcome(assignState, moveState);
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
        <ChangeOutcome state={latest === "assign" ? assignState : INITIAL_STATE} />
      </form>
      <form action={move}>
        <input type="hidden" name="caseNumber" value={caseNumber} />
        <div className={styles.controlRow}>
          <MoveButtons status={status} />
        </div>
        <ChangeOutcome state={latest === "move" ? moveState : INITIAL_STATE} />
      </form>
    </div>
  );
}
