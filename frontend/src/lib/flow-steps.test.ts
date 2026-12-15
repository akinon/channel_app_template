// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { resolveSelectedStepId } from '@/lib/flow-steps';

const steps = [{ id: 'step-1' }, { id: 'step-2' }, { id: 'step-3' }];

describe('resolveSelectedStepId: the clicked step is selected in the modal', () => {
  it('selects the clicked step instead of the first one', () => {
    expect(resolveSelectedStepId(steps, null, 'step-3')).toBe('step-3');
  });

  it('accepts numeric ids', () => {
    expect(
      resolveSelectedStepId([{ id: 1 }, { id: 2 }, { id: 3 }], null, 2)
    ).toBe('2');
  });

  it('lets the user switch to another step after opening', () => {
    expect(resolveSelectedStepId(steps, 'step-1', 'step-3')).toBe('step-1');
  });

  it('ignores a stale user selection that is no longer in the list', () => {
    expect(resolveSelectedStepId(steps, 'gone', 'step-2')).toBe('step-2');
  });

  it('falls back to the first step when opened without a step', () => {
    expect(resolveSelectedStepId(steps, null, null)).toBe('step-1');
    expect(resolveSelectedStepId(steps, null, undefined)).toBe('step-1');
  });

  it('falls back to the first step when the clicked step is not loaded', () => {
    expect(resolveSelectedStepId(steps, null, 'missing')).toBe('step-1');
  });

  it('returns null when there are no steps', () => {
    expect(resolveSelectedStepId([], null, 'step-1')).toBeNull();
  });
});
