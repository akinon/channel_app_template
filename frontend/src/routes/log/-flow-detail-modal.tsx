import { useTranslation } from '@akinon/akilocale/react';
import type { AkitableData, AkitablePaginationProps } from '@akinon/akitable';
import { Akitable } from '@akinon/akitable';
import { useAppClient } from '@akinon/app-client';
import { Icon } from '@akinon/icons';
import { Button } from '@akinon/ui-button';
import { Card } from '@akinon/ui-card';
import { Col, Flex, Row } from '@akinon/ui-layout';
import { Modal } from '@akinon/ui-modal';
import { Select } from '@akinon/ui-select';
import { Spin } from '@akinon/ui-spin';
import { Tag } from '@akinon/ui-tag';
import { Text } from '@akinon/ui-typography';
import { useEffect, useMemo, useState } from 'react';

import { useGetFlowStepsApiFlowsFlowIdStepsGet } from '@/api/flows/flows';
import type { LogStepRead } from '@/api/schemas/logStepRead';
import { FLOW_STATUSES } from '@/constants/log';
import { INITIAL_PAGINATION } from '@/constants/table';
import { useFlowRejectedRows } from '@/hooks/useFlowRejectedRows';
import { formatDateTime } from '@/lib/date';
import { getFlowStatusLabel } from '@/lib/log-labels';
import type { RejectedRow } from '@/lib/rejected-rows';
import { toReasonCounts, toRejectedRows } from '@/lib/rejected-rows';
import type { Flow, FlowStep } from '@/types/log';

type FlowDetailModalProps = {
  flow: Flow | null;
  onOpenPayload: (step: FlowStep, flow: Flow) => void;
  isFlowDetailModalOpen: boolean;
  handleCloseFlowDetailModal: () => void;
};

type LocalFilters = '' | 'SUCCESS' | 'FAILURE' | 'IN_PROGRESS';

function RowKV({ k, v }: { k: string; v: string }) {
  return (
    <Row gutter={8}>
      <Col span={8}>
        <Text className="opacity-70">{k}</Text>
      </Col>
      <Col span={14}>
        <Text className="text-xs" strong>
          {v}
        </Text>
      </Col>
    </Row>
  );
}

export default function FlowDetailModal({
  isFlowDetailModalOpen,
  handleCloseFlowDetailModal,
  flow,
  onOpenPayload,
}: FlowDetailModalProps) {
  const { t, i18n } = useTranslation('translations');
  const { showToast } = useAppClient();

  const [statusFilter, setStatusFilter] = useState<LocalFilters>('');
  const [rejectedPagination, setRejectedPagination] =
    useState<AkitablePaginationProps>(INITIAL_PAGINATION);

  const flowId = flow?.id ? String(flow.id) : '';
  const failedRowsCount = flow?.failed_rows_count ?? 0;
  const hasRejectedRows = failedRowsCount > 0;

  const { data: rejectedRowsData, isFetching: isFetchingRejectedRows } =
    useFlowRejectedRows(
      flowId,
      rejectedPagination,
      hasRejectedRows && isFlowDetailModalOpen
    );

  const rejectedRows = toRejectedRows(rejectedRowsData?.items ?? [], t);
  const reasonCounts = toReasonCounts(flow?.reasons_summary);

  const { data, isFetching, isPending, error, isError } =
    useGetFlowStepsApiFlowsFlowIdStepsGet(flowId);

  const flowSteps = data as unknown as Array<LogStepRead> | undefined;

  const isLoading = isFetching || isPending;

  const onCancel = () => {
    setStatusFilter('');
    setRejectedPagination(INITIAL_PAGINATION);
    handleCloseFlowDetailModal();
  };

  const handleRejectedPaginationChange = (page: number, size: number) => {
    setRejectedPagination({ page, size } as AkitablePaginationProps);
  };

  // Summary statistics (based on steps)
  const stats = useMemo(() => {
    const results = flowSteps || [];
    const count = results?.length || 0;

    const success = results.filter((s) => s.status === 'SUCCESS').length;
    const failure = results.filter((s) => s.status === 'FAILURE').length;
    const times = results.flatMap(
      (s) => [s?.start_time, s?.end_time].filter(Boolean) as Array<string>
    );
    const start = times?.length
      ? new Date(Math.min(...times.map((time) => +new Date(time))))
      : null;
    const end = times?.length
      ? new Date(Math.max(...times.map((time) => +new Date(time))))
      : null;
    return { total: count, success, failure, start, end };
  }, [flowSteps]);

  const filtered = useMemo(
    () =>
      statusFilter
        ? flowSteps?.filter((s) => s.status === statusFilter)
        : flowSteps,
    [flowSteps, statusFilter]
  );

  const getErrorMessage = (err: unknown): string => {
    const errorMessage =
      (err as Error | null)?.message || t('log.flow_detail.detail_not_loaded');

    return errorMessage;
  };

  useEffect(() => {
    if (isError) {
      const errorMessage = getErrorMessage(error);
      showToast!(errorMessage, 'error');
    }
  }, [isError, error]);

  const renderStatusColumn = (status: FlowStep['status']) => {
    return (
      <Tag status={FLOW_STATUSES[status]}>{getFlowStatusLabel(status, t)}</Tag>
    );
  };

  const renderDateColumn = (date?: string | null) =>
    formatDateTime(date, i18n.language);

  const renderEntityColumn = (_: unknown, record: AkitableData) => {
    const row = record as RejectedRow;

    return (
      <Flex align="center" gap={8}>
        <Tag status="empty">{row.entityTypeLabel}</Tag>
        <Text>{row.entityId}</Text>
      </Flex>
    );
  };

  const rejectedRowsColumns = [
    {
      title: t('log.rejected_rows.entity'),
      dataIndex: 'entityId',
      render: renderEntityColumn,
    },
    {
      title: t('log.rejected_rows.step'),
      dataIndex: 'stepName',
    },
    {
      title: t('log.rejected_rows.reason'),
      dataIndex: 'reason',
    },
  ];

  const renderPayloadFileColumn = (_: unknown, record: AkitableData) => {
    return (
      <div className="text-center">
        <Icon
          icon="log"
          onClick={() => flow && onOpenPayload(record as FlowStep, flow)}
          size={24}
          className="cursor-pointer"
        />
      </div>
    );
  };

  const columns = [
    {
      title: t('log.flow_detail.log_id'),
      dataIndex: 'id',
    },
    {
      title: t('log.flow_detail.step'),
      dataIndex: 'step_name',
    },
    {
      title: t('log.flow_detail.status'),
      dataIndex: 'status',
      render: renderStatusColumn,
    },
    {
      title: t('log.flow_detail.request_time'),
      dataIndex: 'start_time',
      render: renderDateColumn,
    },
    {
      title: t('log.flow_detail.response_time'),
      dataIndex: 'end_time',
      render: renderDateColumn,
    },
    {
      title: t('log.flow_detail.payload_file'),
      render: renderPayloadFileColumn,
    },
  ];

  const logDetailData = [
    {
      label: t('log.flow_detail.flow_name'),
      value: flow?.flow_name ?? '—',
    },
    {
      label: t('log.flow_detail.flow_id'),
      value: flow?.id ?? '—',
    },
    {
      label: t('log.flow_detail.flow_start_time'),
      value: formatDateTime(stats.start, i18n.language),
    },
    {
      label: t('log.flow_detail.flow_end_time'),
      value: formatDateTime(stats.end, i18n.language),
    },
    {
      label: t('log.flow_detail.total_steps'),
      value: String(stats.total),
    },
    {
      label: t('log.flow_detail.total_success'),
      value: String(stats.success),
    },
    {
      label: t('log.flow_detail.total_failure'),
      value: String(stats.failure),
    },
  ];

  return (
    <Modal
      open={isFlowDetailModalOpen}
      onCancel={onCancel}
      title={`${flow?.flow_name} – ${flow?.id} – ${t('log.main_flow')}`}
      width="80vw"
      footer={<Button onClick={onCancel}>{t('common.close')}</Button>}
    >
      <Flex vertical gap={12}>
        <Row gutter={16}>
          <Col span={16}>
            <Card title={t('log.flow_detail.detail_title')} size="small">
              <div className="grid gap-2">
                {logDetailData.map((item) => (
                  <RowKV key={item.label} k={item.label} v={item.value} />
                ))}
              </div>

              {isError && (
                <Text className="mt-2 text-xs text-red-700">
                  {getErrorMessage(error)}
                </Text>
              )}
            </Card>
          </Col>

          <Col span={8}>
            <Card title={t('log.flow_detail.process_status')} size="small">
              {isLoading ? (
                <div className="flex items-center gap-2">
                  <Spin size="small" />
                  <Text className="text-sm opacity-70">
                    {t('log.flow_detail.loading')}
                  </Text>
                </div>
              ) : flowSteps?.length === 0 ? (
                <Text className="text-sm opacity-70">
                  {t('log.flow_detail.no_data')}
                </Text>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {flowSteps?.map((s) => (
                    <Tag
                      key={s.id}
                      status={
                        s.status === 'SUCCESS'
                          ? 'success'
                          : s.status === 'FAILURE'
                            ? 'error'
                            : 'warning'
                      }
                      className="w-4 h-4 p-0 rounded-sm"
                      bordered={false}
                    />
                  ))}
                </div>
              )}
            </Card>
          </Col>
        </Row>

        {/* Filter */}
        <Row gutter={16}>
          <Col span={24}>
            <Card title={t('log.flow_detail.filter_title')} size="small">
              <div
                style={{
                  display: 'grid',
                  gap: 8,
                  gridTemplateColumns: 'minmax(0,240px)',
                }}
              >
                <Select
                  placeholder={t('log.flow_detail.status_all_placeholder')}
                  value={statusFilter || undefined}
                  size="middle"
                  onChange={(value) => setStatusFilter(value as LocalFilters)}
                  options={[
                    {
                      label: t('log.flow_detail.filter_all'),
                      value: '',
                    },
                    {
                      label: t('log.flow_detail.filter_success'),
                      value: 'SUCCESS',
                    },
                    {
                      label: t('log.flow_detail.filter_failure'),
                      value: 'FAILURE',
                    },
                    {
                      label: t('log.flow_detail.filter_in_progress'),
                      value: 'IN_PROGRESS',
                    },
                  ]}
                  allowClear
                />
              </div>
            </Card>
          </Col>
        </Row>

        {/* Table */}
        <Row gutter={16}>
          <Col span={24}>
            <Akitable
              rowKey="id"
              isLoading={isLoading || isPending}
              columns={columns}
              data={filtered?.length ? filtered : []}
              header={{ title: t('log.flow_detail.step_list_title') }}
            />
          </Col>
        </Row>

        {hasRejectedRows && (
          <Row gutter={16}>
            <Col span={24}>
              <Card
                title={t('log.rejected_rows.title_with_count', {
                  value: failedRowsCount,
                })}
                size="small"
              >
                <Flex vertical gap={12}>
                  {reasonCounts.length > 0 && (
                    <Flex align="center" gap={8} wrap>
                      <Text className="opacity-70">
                        {t('log.rejected_rows.reasons')}
                      </Text>
                      {reasonCounts.map(({ reason, count }) => (
                        <Tag key={reason} status="error">
                          {`${reason} (${count})`}
                        </Tag>
                      ))}
                    </Flex>
                  )}

                  <Akitable
                    rowKey="key"
                    isLoading={isFetchingRejectedRows}
                    columns={rejectedRowsColumns}
                    data={{
                      count: rejectedRowsData?.total ?? 0,
                      results: rejectedRows,
                    }}
                    pagination={rejectedPagination}
                    onPaginationChanged={handleRejectedPaginationChange}
                    emptyState={{
                      description: t('log.rejected_rows.empty'),
                    }}
                  />
                </Flex>
              </Card>
            </Col>
          </Row>
        )}
      </Flex>
    </Modal>
  );
}
