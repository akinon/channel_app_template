import { Akifilter } from '@akinon/akifilter';
import type { FieldValues } from '@akinon/akiform';
import { field, FieldType } from '@akinon/akiform-builder';
import { useTranslation } from '@akinon/akilocale/react';
import type { AkitableData, AkitablePaginationProps } from '@akinon/akitable';
import { Akitable } from '@akinon/akitable';
import { Icon } from '@akinon/icons';
import { Button } from '@akinon/ui-button';
import { Flex, Layout } from '@akinon/ui-layout';
import { Tag } from '@akinon/ui-tag';
import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useMemo, useState } from 'react';

import { RouteError } from '@/components/route-error';
import { FLOW_STATUSES, getStatusOptions } from '@/constants/log';
import { ROUTES } from '@/constants/routes';
import { INITIAL_PAGINATION } from '@/constants/table';
import { useFlows } from '@/hooks/useFlows';
import { useOpenLog } from '@/hooks/useOpenLog';
import { useRestoredFilters } from '@/hooks/useRestoredFilters';
import { formatDateTime } from '@/lib/date';
import { getFlowAuthorLabel, getFlowStatusLabel } from '@/lib/log-labels';
import type { LogSearch } from '@/lib/log-search';
import { buildFlowQueryParams, parseLogSearch } from '@/lib/log-search';
import { formatRejectedRowsCount } from '@/lib/rejected-rows';
import type { Flow, FlowStatus, FlowStep } from '@/types/log';

import FlowDetailModal from './-flow-detail-modal';
import TransactionModal from './-transaction-modal';

export const Route = createFileRoute('/log/')({
  component: App,
  errorComponent: RouteError,
  // `?transaction_id=<uuid>` opens the page filtered by one run.
  validateSearch: (search: Record<string, unknown>): LogSearch =>
    parseLogSearch(search),
  // No prefetch here: the loader also runs during server rendering and on
  // hover preloads. `useFlows` fetches once per page open.
  loader: () => ({
    crumb: ROUTES.log.key,
  }),
});

function App() {
  const { t, i18n } = useTranslation('translations');
  const { transaction_id: linkedTransactionId } = Route.useSearch();
  const openLog = useOpenLog();

  const [isFlowDetailModalOpen, setIsFlowDetailModalOpen] = useState(false);
  const [isTransactionModalOpen, setIsTransactionModalOpen] = useState(false);
  const [selectedFlow, setSelectedFlow] = useState<Flow | null>(null);
  const [selectedStep, setSelectedStep] = useState<FlowStep | null>(null);
  const [pagination, setPagination] =
    useState<AkitablePaginationProps>(INITIAL_PAGINATION);

  // A linked transaction ignores the filter bar, so it loads at once.
  const { filters, isRestored, handleFiltersChange } =
    useRestoredFilters(!linkedTransactionId);

  const {
    data: flows,
    isPending,
    isFetching,
    refetch,
  } = useFlows(
    buildFlowQueryParams(pagination, filters, linkedTransactionId),
    Boolean(linkedTransactionId) || isRestored
  );

  useEffect(() => {
    setPagination(INITIAL_PAGINATION);
  }, [linkedTransactionId]);

  const isLoading = isPending || isFetching;

  const flowOptions = useMemo(() => {
    const uniq = Array.from(
      new Set(
        (Array.isArray(flows?.items) ? flows.items : [])
          .map((item: any) => item?.flow_name)
          .filter(
            (item: any) => typeof item === 'string' && item.trim().length > 0
          )
      )
    );

    return uniq.map((n: string) => ({ value: n, label: n }));
  }, [flows]);

  const onValuesChange = (values: FieldValues) => {
    handleFiltersChange(values);
    setPagination(INITIAL_PAGINATION);
  };

  const handlePaginationChange = (page: number, size: number) => {
    const params = { page, size };

    setPagination(params as AkitablePaginationProps);
  };

  const handleOpenFlowDetailModal = (flow: Flow) => () => {
    setSelectedFlow(flow);
    setIsFlowDetailModalOpen(true);
  };

  const handleCloseFlowDetailModal = () => {
    setIsFlowDetailModalOpen(false);
    setSelectedFlow(null);
  };

  const handleOpenTransactionModal = (flow: Flow) => () => {
    setSelectedFlow(flow);
    setSelectedStep(null);
    setIsTransactionModalOpen(true);
  };

  const handleOpenStepPayload = (step: FlowStep, flow: Flow) => {
    setSelectedFlow(flow);
    setSelectedStep(step);
    setIsTransactionModalOpen(true);
  };

  const handleCloseTransactionModal = () => {
    setIsTransactionModalOpen(false);
    setSelectedStep(null);

    if (isFlowDetailModalOpen) return;

    setSelectedFlow(null);
  };

  const renderRefreshButton = () => (
    <Button
      type="primary"
      loading={isLoading}
      onClick={() => refetch()}
      icon="refresh"
    >
      <span>{t('log.list.refresh')}</span>
    </Button>
  );

  const renderStatusColumn = (status: FlowStatus) => {
    return (
      <Tag status={FLOW_STATUSES[status]}>{getFlowStatusLabel(status, t)}</Tag>
    );
  };

  const renderAuthorColumn = (author: string | null) =>
    getFlowAuthorLabel(author, t);

  const renderDateColumn = (date: string | null) =>
    formatDateTime(date, i18n.language);

  const renderRejectedRowsColumn = (count: number | undefined) =>
    count ? (
      <Tag status="error">{formatRejectedRowsCount(count)}</Tag>
    ) : (
      formatRejectedRowsCount(count)
    );

  const renderIdColumn = (id: string, record: AkitableData) => (
    <Button
      type="link"
      className="underline p-0"
      onClick={handleOpenFlowDetailModal(record as Flow)}
    >
      {id}
    </Button>
  );

  const renderSaveFileColumn = (_: unknown, record: AkitableData) => (
    <div className="text-center">
      <Icon
        className="cursor-pointer"
        icon="log"
        onClick={handleOpenTransactionModal(record as Flow)}
        size={24}
      />
    </div>
  );

  const columns = [
    {
      title: t('log.list.id'),
      dataIndex: 'id',
      render: renderIdColumn,
    },
    {
      title: t('log.list.flow_name'),
      dataIndex: 'flow_name',
    },
    {
      title: t('log.list.log_type'),
      render: () => t('log.list.main_log'),
    },
    {
      title: t('log.list.flow_author'),
      dataIndex: 'flow_author',
      render: renderAuthorColumn,
    },
    {
      title: t('log.list.started_at'),
      dataIndex: 'started_at',
      render: renderDateColumn,
    },
    {
      title: t('log.list.ended_at'),
      dataIndex: 'ended_at',
      render: renderDateColumn,
    },
    {
      title: t('log.list.status'),
      dataIndex: 'status',
      key: 'status',
      render: renderStatusColumn,
    },
    {
      title: t('log.list.rejected_rows'),
      dataIndex: 'failed_rows_count',
      render: renderRejectedRowsColumn,
    },
    {
      title: t('log.list.payload_file'),
      render: renderSaveFileColumn,
    },
    {
      title: t('log.list.transaction_id'),
      dataIndex: 'transaction_id',
    },
  ];

  const filterSchema = [
    field()
      .type(FieldType.SELECT)
      .options(flowOptions || [])
      .key('flow_name')
      .placeholder(t('log.list.flow_name'))
      .build(),
    field()
      .type(FieldType.TEXT)
      .key('flow_author')
      .placeholder(t('log.list.flow_author'))
      .build(),
    field()
      .type(FieldType.SELECT)
      .key('status')
      .options(getStatusOptions(t))
      .placeholder(t('log.list.select_status'))
      .build(),
    field()
      .type(FieldType.TEXT)
      .key('id')
      .placeholder(t('log.list.id'))
      .build(),
    field()
      .type(FieldType.TEXT)
      .key('transaction_id')
      .placeholder(t('log.list.transaction_id'))
      .build(),
  ];

  return (
    <Layout>
      <Layout.Content>
        <div className="flex flex-col gap-3">
          {linkedTransactionId ? (
            <Flex align="center" gap={12} wrap>
              <Tag status="info-2">
                {t('log.list.linked_transaction', { id: linkedTransactionId })}
              </Tag>
              <Button type="link" className="p-0" onClick={() => openLog()}>
                {t('log.list.show_all')}
              </Button>
            </Flex>
          ) : (
            <Akifilter
              filterSchema={filterSchema}
              onValuesChange={onValuesChange}
              storageNamespace="channel-app-logs"
            />
          )}

          <Akitable
            rowKey="id"
            isLoading={isLoading}
            columns={columns}
            data={{
              results: flows?.items || [],
              count: flows?.total || 0,
            }}
            header={{
              title: t('log.list.title'),
              extra: renderRefreshButton(),
            }}
            pagination={pagination}
            onPaginationChanged={handlePaginationChange}
          />
        </div>
      </Layout.Content>

      <FlowDetailModal
        flow={selectedFlow}
        isFlowDetailModalOpen={isFlowDetailModalOpen}
        handleCloseFlowDetailModal={handleCloseFlowDetailModal}
        onOpenPayload={handleOpenStepPayload}
      />

      <TransactionModal
        flow={selectedFlow}
        initialStep={selectedStep}
        isTransactionModalOpen={isTransactionModalOpen}
        handleCloseTransactionModal={handleCloseTransactionModal}
      />
    </Layout>
  );
}
