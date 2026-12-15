import { useTranslation } from '@akinon/akilocale/react';
import { Icon } from '@akinon/icons';
import { Card, CardMeta } from '@akinon/ui-card';
import { Col, Layout, Row } from '@akinon/ui-layout';
import { Result } from '@akinon/ui-result';
import { Spin } from '@akinon/ui-spin';
import { Tooltip } from '@akinon/ui-tooltip';
import { Text } from '@akinon/ui-typography';
import { createFileRoute } from '@tanstack/react-router';

import { RouteError } from '@/components/route-error';
import { VIEW_TYPES } from '@/constants/dashboard';
import { ROUTES } from '@/constants/routes';
import { useDashboard } from '@/hooks/useDashboard';
import type { DashboardStat } from '@/lib/dashboard';
import { buildDashboardStats } from '@/lib/dashboard';
import type { DashboardResponse, View } from '@/types/dashboard';

export const Route = createFileRoute('/dashboard/')({
  component: App,
  errorComponent: RouteError,
  pendingComponent: () => <Spin size="large" />,
  // No prefetch here: the loader also runs during SSR and on hover preloads,
  // which would add /api/dashboard calls. `useDashboard` fetches once.
  loader: () => ({
    crumb: ROUTES.dashboard.key,
  }),
});

const getViewState = (
  loading: boolean,
  error: Error | null,
  summary: DashboardResponse | null
): View => {
  if (loading) return VIEW_TYPES.loading;
  if (error) return VIEW_TYPES.error;
  if (summary) return VIEW_TYPES.content;
  return VIEW_TYPES.empty;
};

const CardName = (label: string, tooltip: string, infoLabel: string) => (
  <div className="flex items-center gap-4">
    <span className="text-xs opacity-50 font-medium tracking-tight uppercase">
      {label}
    </span>
    <Tooltip
      placement="top"
      title={tooltip}
      trigger="hover"
      destroyTooltipOnHide
    >
      <Icon
        color="cyan"
        icon="info-outlined"
        size={14}
        className="cursor-pointer opacity-50 hover:opacity-100"
        aria-label={infoLabel}
      />
    </Tooltip>
  </div>
);

function App() {
  const { t } = useTranslation('translations');

  const { data, isFetching, isPending, error, dataUpdatedAt } = useDashboard();

  const isLoading = isFetching || isPending;

  const summary: DashboardResponse | null = data ?? null;
  const fetchedAt = dataUpdatedAt ? new Date(dataUpdatedAt) : null;

  const stats: Array<DashboardStat> = summary
    ? buildDashboardStats(summary, fetchedAt, t)
    : [];

  const view: View = getViewState(isLoading, error as Error, summary);

  const renderContent = () => {
    switch (view) {
      case VIEW_TYPES.loading:
        return (
          <div className="grid place-items-center py-16">
            <Spin size="large" />
          </div>
        );

      case VIEW_TYPES.error:
        return (
          <Result
            status="error"
            title={t('dashboard.error_title')}
            subTitle={(error as Error)?.message ?? ''}
          />
        );

      case VIEW_TYPES.content:
        return (
          <Row gutter={16}>
            {stats.map((s) => (
              <Col span={8} key={s.key}>
                <Card>
                  <CardMeta
                    title={String(s.value)}
                    description={CardName(
                      s.label,
                      s.tooltip,
                      t('dashboard.stat_info', { label: s.label })
                    )}
                  />
                  {s.footer ? (
                    <div className="mt-7">
                      <Text className="opacity-60 mt-10">{s.footer}</Text>
                    </div>
                  ) : null}
                </Card>
              </Col>
            ))}
          </Row>
        );

      default:
        return (
          <Result
            status="404"
            title={t('dashboard.no_data_yet')}
            subTitle={t('dashboard.no_data_yet_description')}
          />
        );
    }
  };

  return (
    <Layout>
      <Layout.Content>{renderContent()}</Layout.Content>
    </Layout>
  );
}
