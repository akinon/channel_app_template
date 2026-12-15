import { AkinonUiProvider } from '@akinon/ui-system';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { translate } from '@/test/utils';
import type { Flow, FlowStep } from '@/types/log';

import TransactionModal from './-transaction-modal';

const steps = [
  {
    id: 'step-1',
    step_name: 'get_products',
    status: 'SUCCESS',
    step_metadata: { marker: 'payload-of-step-1' },
  },
  {
    id: 'step-2',
    step_name: 'send_products',
    status: 'SUCCESS',
    step_metadata: { marker: 'payload-of-step-2' },
  },
  {
    id: 'step-3',
    step_name: 'check_products',
    status: 'FAILURE',
    step_metadata: { marker: 'payload-of-step-3' },
  },
] as unknown as Array<FlowStep>;

const flow = {
  id: 'flow-1',
  flow_name: 'insert_products',
  created_at: '2026-12-14T10:00:00Z',
  status: 'SUCCESS',
} as Flow;

vi.mock('@/api/flows/flows', () => ({
  useGetFlowStepsApiFlowsFlowIdStepsGet: () => ({
    data: steps,
    isFetching: false,
    isPending: false,
    error: null,
    isError: false,
    refetch: vi.fn(),
  }),
}));

vi.mock('@akinon/app-client', () => ({
  useAppClient: () => ({ showToast: vi.fn() }),
}));

vi.mock('@akinon/akilocale/react', () => ({
  useTranslation: () => ({ t: translate, i18n: { language: 'en' } }),
}));

function Modal({ initialStep }: { initialStep: FlowStep | null }) {
  return (
    <TransactionModal
      flow={flow}
      initialStep={initialStep}
      isTransactionModalOpen
      handleCloseTransactionModal={vi.fn()}
    />
  );
}

function renderModal(initialStep: FlowStep | null) {
  return render(<Modal initialStep={initialStep} />, {
    wrapper: AkinonUiProvider,
  });
}

describe('TransactionModal: opens on the clicked step', () => {
  it('opens with the clicked step selected, not the first step', () => {
    renderModal(steps[2]);

    expect(screen.getByText(/payload-of-step-3/)).toBeInTheDocument();
    expect(screen.queryByText(/payload-of-step-1/)).not.toBeInTheDocument();
  });

  it('follows a different clicked step on the next open', () => {
    const { rerender } = renderModal(steps[2]);

    rerender(<Modal initialStep={steps[1]} />);

    expect(screen.getByText(/payload-of-step-2/)).toBeInTheDocument();
    expect(screen.queryByText(/payload-of-step-3/)).not.toBeInTheDocument();
  });

  it('shows the first step when opened from the flow list', () => {
    renderModal(null);

    expect(screen.getByText(/payload-of-step-1/)).toBeInTheDocument();
  });

  it('closes with a translated Close button instead of OK and Cancel', () => {
    const onClose = vi.fn();
    render(
      <TransactionModal
        flow={flow}
        initialStep={null}
        isTransactionModalOpen
        handleCloseTransactionModal={onClose}
      />,
      { wrapper: AkinonUiProvider }
    );

    fireEvent.click(screen.getByText('Close'));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('OK')).not.toBeInTheDocument();
    expect(screen.queryByText('Cancel')).not.toBeInTheDocument();
  });
});
