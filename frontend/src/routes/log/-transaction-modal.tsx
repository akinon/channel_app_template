import { useTranslation } from '@akinon/akilocale/react';
import { useAppClient } from '@akinon/app-client';
import { Button } from '@akinon/ui-button';
import { Card } from '@akinon/ui-card';
import { Col, Row } from '@akinon/ui-layout';
import { Modal } from '@akinon/ui-modal';
import { Select } from '@akinon/ui-select';
import { Spin } from '@akinon/ui-spin';
import { Text } from '@akinon/ui-typography';
import React, { useEffect, useMemo, useState } from 'react';

import { useGetFlowStepsApiFlowsFlowIdStepsGet } from '@/api/flows/flows';
import { formatDateTime } from '@/lib/date';
import { resolveSelectedStepId } from '@/lib/flow-steps';
import { getFlowStatusLabel } from '@/lib/log-labels';
import type { Translate } from '@/types/i18n';
import type { Flow, FlowStep } from '@/types/log';

type TransactionModalProps = {
  flow: Flow | null;
  initialStep?: FlowStep | null;
  copyIcon?: React.ReactNode;
  downloadIcon?: React.ReactNode;
  refreshIcon?: React.ReactNode;
  isTransactionModalOpen: boolean;
  handleCloseTransactionModal: () => void;
};

type StepExtra = {
  id?: string | number;
  name?: string;
  step_name?: string;
  status?: string;
  start_time?: string | number | Date;
  end_time?: string | number | Date;
  duration_ms?: number;
  exceptions?: Array<any>;
  error_message?: unknown;
  step_metadata?: Record<string, unknown>;
  // legacy
  metadata?: unknown;
  payload?: unknown;
  response?: unknown;
  request?: unknown;
  output?: unknown;
  input?: unknown;
  error?: unknown;
  exception_details?: unknown;
  [k: string]: unknown;
};
type Step = FlowStep & StepExtra;

const styles = {
  dimText: { opacity: 0.7 },
  dangerText: { color: '#b91c1c' },
  pre: {
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-word',
    fontSize: 13,
    lineHeight: 1.6,
    margin: 0,
    maxHeight: 480,
    overflow: 'auto',
  } as const,
};

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null;
const nonEmpty = (v: unknown) =>
  v != null &&
  (isObj(v) ? Object.keys(v).length > 0 : String(v).trim().length > 0);

const toText = (v: unknown): string => {
  if (v == null) return '';
  if (typeof v === 'string') return v;
  try {
    return JSON.stringify(v, null, 2);
  } catch {
    return String(v ?? '');
  }
};

const saveAs = (filename: string, text: string) => {
  const url = URL.createObjectURL(
    new Blob([text], { type: 'application/json;charset=utf-8' })
  );
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};
const exceptionsToText = (excs: Array<any>, locale: string): string =>
  Array.isArray(excs) && excs.length
    ? excs
        .map((e) => {
          const type = e?.type ? `[${e.type}]` : '[Exception]';
          const time = e?.created_at
            ? ` ${formatDateTime(e.created_at, locale)}`
            : '';
          const msg = e?.message ? `\nMessage: ${e.message}` : '';
          const tb = e?.traceback ? `\n${e.traceback}` : '';
          return `${type}${time}${msg}${tb}`.trim();
        })
        .filter(Boolean)
        .join('\n\n---\n\n')
    : '';

const pickBestPayload = (
  step: Step | null | undefined,
  locale: string
): unknown | null => {
  if (!step) return null;
  const candidates: Array<unknown> = [
    exceptionsToText(step.exceptions ?? [], locale),
    step.error_message,
    step.step_metadata,
    // legacy
    step.metadata,
    step.payload,
    step.response,
    step.request,
    step.output,
    step.input,
    step.error,
    step.exception_details,
  ];
  const found = candidates.find((c) => nonEmpty(c));
  return found ?? null;
};

const buildOptions = (steps: Array<Step>, t: Translate) =>
  steps.map((s, i) => {
    const name =
      s.step_name ||
      s.name ||
      `${t('log.transaction_modal.step_label')} ${i + 1}`;
    const status = s.status ? ` — ${getFlowStatusLabel(s.status, t)}` : '';

    return { label: `${name}${status}`, value: String(s.id) };
  });

const ActionButton: React.FC<{
  title: string;
  onClick: () => void;
  disabled?: boolean;
  fallbackIcon?: any;
  customIcon?: React.ReactNode;
  children: React.ReactNode;
}> = ({ title, onClick, disabled, fallbackIcon, customIcon, children }) => {
  if (customIcon) {
    return (
      <Button size="small" onClick={onClick} disabled={disabled} title={title}>
        {customIcon} {children}
      </Button>
    );
  }
  return (
    <Button
      size="small"
      onClick={onClick}
      disabled={disabled}
      icon={fallbackIcon}
      title={title}
    >
      {children}
    </Button>
  );
};

const MetaKV = ({ k, v }: { k: string; v?: React.ReactNode }) => (
  <Text style={{ fontSize: 12 }}>
    <b>{k}:</b>{' '}
    <span style={styles.dimText as React.CSSProperties}>{v ?? '—'}</span>
  </Text>
);

export default function TransactionModal({
  flow,
  initialStep,
  copyIcon,
  downloadIcon,
  refreshIcon,
  isTransactionModalOpen,
  handleCloseTransactionModal,
}: TransactionModalProps) {
  const { t, i18n } = useTranslation('translations');
  const locale = i18n.language;
  const { showToast } = useAppClient();

  const flowId = flow?.id ? String(flow.id) : '';

  // Step picked by the user inside the modal; null means "not picked yet".
  const [userSelectedId, setUserSelectedId] = useState<string | null>(null);

  const { data, isFetching, isPending, error, isError, refetch } =
    useGetFlowStepsApiFlowsFlowIdStepsGet(flowId);

  const isLoading = isFetching || isPending;

  const steps = useMemo(
    () => (Array.isArray(data) ? data : []) as Array<Step>,
    [data]
  );

  // Opens on the clicked step (initialStep); falls back to the first step.
  const selectedId = resolveSelectedStepId(
    steps,
    userSelectedId,
    initialStep?.id
  );

  const handleClose = () => {
    setUserSelectedId(null);
    handleCloseTransactionModal();
  };

  const getErrorMessage = (err: unknown): string => {
    const errorMessage =
      (err as Error | null)?.message ??
      t('log.transaction_modal.data_load_error');

    return errorMessage;
  };

  useEffect(() => {
    if (isError) {
      const errorMessage = getErrorMessage(error);
      showToast!(errorMessage, 'error');
    }
  }, [isError, error]);

  const selected =
    steps.find((s) => String(s.id) === String(selectedId)) ?? null;
  const best = pickBestPayload(selected, locale);
  const textToShow = toText(best ?? '');
  const stepTitle =
    selected?.step_name ||
    selected?.name ||
    t('log.transaction_modal.step_label');
  const flowTitle = flow?.flow_name || (flow as any)?.name || 'transaction';
  const selectOptions = buildOptions(steps, t);

  async function onCopy() {
    try {
      await navigator.clipboard.writeText(textToShow);
      showToast?.(t('log.transaction_modal.copy_success'), 'success');
    } catch {
      showToast?.(t('log.transaction_modal.copy_fail'), 'error');
    }
  }

  function onDownload() {
    saveAs(`${flowTitle}_${stepTitle}.json`, textToShow);
  }

  const actions = [
    {
      key: 'refresh',
      title: t('log.transaction_modal.refresh'),
      onClick: () => refetch(),
      disabled: isLoading,
      fallbackIcon: 'refresh' as const,
      customIcon: refreshIcon,
      label: t('log.transaction_modal.refresh'),
    },
    {
      key: 'copy',
      title: t('log.transaction_modal.copy'),
      onClick: onCopy,
      disabled: !best,
      fallbackIcon: 'copy' as const,
      customIcon: copyIcon,
      label: t('log.transaction_modal.copy'),
    },
    {
      key: 'download',
      title: t('log.transaction_modal.download'),
      onClick: onDownload,
      disabled: !best,
      fallbackIcon: 'download' as const,
      customIcon: downloadIcon,
      label: t('log.transaction_modal.download'),
    },
  ] as const;

  const renderBody = () => {
    if (isLoading)
      return (
        <div className="flex items-center gap-2">
          <Spin size="small" />{' '}
          <Text style={styles.dimText}>{t('log.flow_detail.loading')}</Text>
        </div>
      );
    if (isError)
      return <Text style={styles.dangerText}>{getErrorMessage(error)}</Text>;
    if (!selected)
      return (
        <Text style={styles.dimText}>
          {t('log.transaction_modal.step_not_found')}
        </Text>
      );
    if (!best)
      return (
        <Text style={styles.dimText}>
          {t('log.transaction_modal.no_content')}
          <br />
          <small>{t('log.transaction_modal.no_content_note')}</small>
        </Text>
      );
    return <pre style={styles.pre}>{textToShow}</pre>;
  };

  const logSteps = [
    {
      label: t('log.transaction_modal.step_label'),
      value: stepTitle,
    },
    {
      label: t('log.transaction_modal.status_label'),
      value: getFlowStatusLabel(selected?.status, t),
    },
    {
      label: t('log.transaction_modal.start_label'),
      value:
        selected?.start_time && formatDateTime(selected.start_time, locale),
    },
    {
      label: t('log.transaction_modal.end_label'),
      value: selected?.end_time && formatDateTime(selected.end_time, locale),
    },
    {
      label: t('log.transaction_modal.duration_label'),
      value: selected?.duration_ms != null && `${selected.duration_ms} ms`,
    },
  ];

  return (
    <Modal
      width="80vw"
      open={isTransactionModalOpen}
      onCancel={handleClose}
      footer={<Button onClick={handleClose}>{t('common.close')}</Button>}
      title={`${flow?.flow_name} – ${flowId} – ${t('log.main_flow')}`}
    >
      <div className="flex gap-4 flex-col">
        <Row gutter={8} align="middle">
          <Col span={12} md={10} lg={8}>
            <Select
              value={selectedId ?? undefined}
              onChange={(val: unknown) =>
                setUserSelectedId((val as string | undefined) ?? null)
              }
              options={selectOptions}
              placeholder={t('log.transaction_modal.select_step_placeholder')}
              showArrow
              variant="outlined"
              size="middle"
            />
          </Col>
          <Col span={12} md={14} lg={16}>
            <div className="flex flex-wrap gap-2 ml-5">
              {actions.map((a) => (
                <ActionButton
                  key={a.key}
                  title={a.title}
                  onClick={a.onClick}
                  disabled={a.disabled}
                  fallbackIcon={a.fallbackIcon}
                  customIcon={a.customIcon}
                >
                  {a.label}
                </ActionButton>
              ))}
            </div>
          </Col>
        </Row>

        {selected && (
          <Row gutter={12} wrap>
            {logSteps.map((step) => (
              <Col key={step.label}>
                {step.value && <MetaKV k={step.label} v={step.value} />}
              </Col>
            ))}
          </Row>
        )}

        <Card>{renderBody()}</Card>
      </div>
    </Modal>
  );
}
