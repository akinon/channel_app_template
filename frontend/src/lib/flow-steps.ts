type StepId = string | number;

interface StepWithId {
  id?: StepId | null;
}

function toStepId(id: StepId | null | undefined): string | null {
  return id === null || id === undefined || id === '' ? null : String(id);
}

/**
 * Picks the step to show in the transaction modal: the step the user picked
 * in the modal, else the step whose payload icon was clicked, else the first
 * step. Ids that are not in the loaded list are skipped.
 */
export function resolveSelectedStepId(
  steps: ReadonlyArray<StepWithId>,
  userSelectedId: StepId | null | undefined,
  initialStepId: StepId | null | undefined
): string | null {
  const ids = new Set(
    steps.map((step) => toStepId(step.id)).filter((id) => id !== null)
  );

  const candidates = [userSelectedId, initialStepId, steps[0]?.id].map(
    toStepId
  );

  return candidates.find((id) => id !== null && ids.has(id)) ?? null;
}
