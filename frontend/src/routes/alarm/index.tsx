import { useTranslation } from '@akinon/akilocale/react';
import type { AkitableData } from '@akinon/akitable';
import { Akitable } from '@akinon/akitable';
import { Button } from '@akinon/ui-button';
import { Flex, Layout } from '@akinon/ui-layout';
import { Result } from '@akinon/ui-result';
import { Spin } from '@akinon/ui-spin';
import { Tag } from '@akinon/ui-tag';
import { Text } from '@akinon/ui-typography';
import { createFileRoute } from '@tanstack/react-router';
import { useMemo } from 'react';

import { RouteError } from '@/components/route-error';
import { ROUTES } from '@/constants/routes';
import { useAlarms } from '@/hooks/useAlarms';
import { useOpenLog } from '@/hooks/useOpenLog';
import type { AlarmRow } from '@/lib/alarms';
import {
  formatRelativeTime,
  getSeverityTagStatus,
  toAlarmRows,
} from '@/lib/alarms';
import { formatDateTime } from '@/lib/date';

export const Route = createFileRoute('/alarm/')({
  component: App,
  errorComponent: RouteError,
  loader: () => {
    return {
      crumb: ROUTES.alarm.key,
    };
  },
});

function App() {
  const { t, i18n } = useTranslation('translations');
  const openLog = useOpenLog();

  const { data, isPending, isFetching, isError, error, refetch } = useAlarms();

  const locale = i18n.language || 'en';
  const now = new Date();

  const rows = useMemo(() => toAlarmRows(data?.items ?? [], t), [data, t]);

  const evaluatedAt = data ? formatDateTime(data.evaluated_at, locale) : '';
  const lastEvaluatedText = t('alarm.last_evaluated', { time: evaluatedAt });

  const renderRefreshButton = () => (
    <Button
      type="primary"
      icon="refresh"
      loading={isFetching}
      onClick={() => refetch()}
    >
      <span>{t('alarm.refresh')}</span>
    </Button>
  );

  const renderSeverityColumn = (_: unknown, row: AkitableData) => {
    const alarm = row as AlarmRow;

    return <Tag status={alarm.tagStatus}>{alarm.severityLabel}</Tag>;
  };

  const renderDescriptionColumn = (_: unknown, row: AkitableData) => {
    const alarm = row as AlarmRow;

    return (
      <Flex vertical gap={2}>
        <Text strong>{alarm.title}</Text>
        <Text>{alarm.description}</Text>
        {alarm.reasons.length > 0 && (
          <div>
            <Text className="opacity-70">{t('alarm.top_reasons')}</Text>
            <ul className="list-disc pl-5 m-0">
              {alarm.reasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          </div>
        )}
      </Flex>
    );
  };

  const renderLastRunColumn = (lastRunAt: string | null) =>
    lastRunAt ? (
      <span title={formatDateTime(lastRunAt, locale)}>
        {formatRelativeTime(lastRunAt, now, locale)}
      </span>
    ) : (
      t('alarm.never')
    );

  const renderLogColumn = (transactionId: string | null) =>
    transactionId ? (
      <Button
        type="link"
        className="p-0"
        onClick={() => openLog(transactionId)}
      >
        {t('alarm.open_log')}
      </Button>
    ) : null;

  const columns = [
    {
      title: t('alarm.column.severity'),
      dataIndex: 'severity',
      render: renderSeverityColumn,
    },
    {
      title: t('alarm.column.flow'),
      dataIndex: 'flowName',
    },
    {
      title: t('alarm.column.description'),
      dataIndex: 'description',
      render: renderDescriptionColumn,
    },
    {
      title: t('alarm.column.last_run'),
      dataIndex: 'lastRunAt',
      render: renderLastRunColumn,
    },
    {
      title: t('alarm.column.log'),
      dataIndex: 'transactionId',
      render: renderLogColumn,
    },
  ];

  if (isError && !data) {
    return (
      <Result
        status="error"
        title={t('alarm.error_title')}
        subTitle={error?.message}
        extra={
          <Button type="primary" onClick={() => refetch()}>
            {t('alarm.retry')}
          </Button>
        }
      />
    );
  }

  if (isPending || !data) {
    return (
      <div className="grid place-items-center py-16">
        <Spin size="large" />
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <Result
        status="success"
        title={t('alarm.empty_title')}
        subTitle={lastEvaluatedText}
        extra={renderRefreshButton()}
      />
    );
  }

  return (
    <Layout>
      <Layout.Content>
        <Flex vertical gap={12}>
          <Flex align="center" gap={8} wrap>
            <Tag status={getSeverityTagStatus('critical')}>
              {t('alarm.summary.critical', { value: data.counts.critical })}
            </Tag>
            <Tag status={getSeverityTagStatus('warning')}>
              {t('alarm.summary.warning', { value: data.counts.warning })}
            </Tag>
            <Text className="opacity-70">{lastEvaluatedText}</Text>
          </Flex>

          {isError && (
            <Text className="text-red-700">
              {t('alarm.refresh_failed', { message: error?.message })}
            </Text>
          )}

          <Akitable
            rowKey="key"
            isLoading={isFetching}
            columns={columns}
            data={rows as unknown as Array<AkitableData>}
            header={{
              title: t('alarm.list_title'),
              extra: renderRefreshButton(),
            }}
          />
        </Flex>
      </Layout.Content>
    </Layout>
  );
}
