import { useTranslation } from '@akinon/akilocale/react';
import type { AkitablePaginationProps } from '@akinon/akitable';
import { Akitable } from '@akinon/akitable';
import { Result } from '@akinon/ui-result';
import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';

import { ROUTES } from '@/constants/routes';
import { INITIAL_PAGINATION } from '@/constants/table';
import {
  NOT_FOR_SALE_PRODUCTS_PARAMS,
  useNotForSaleProducts,
} from '@/hooks/useNotForSaleProducts';
import { formatDateTime } from '@/lib/date';
import { sliceDataByPagination } from '@/lib/table';

export const Route = createFileRoute(
  '/report/list-products-not-reflected-in-sales/'
)({
  component: RouteComponent,
  errorComponent: ErrorComponent,
  // No prefetch here: the loader also runs during server rendering and on
  // hover preloads. `useNotForSaleProducts` fetches once per page open.
  loader: () => ({
    crumb: ROUTES.listProductsNotReflectedInSales.key,
  }),
});

function RouteComponent() {
  const { t, i18n } = useTranslation('translations');

  const [pagination, setPagination] =
    useState<AkitablePaginationProps>(INITIAL_PAGINATION);

  const {
    data: productsList,
    isPending,
    isFetching,
  } = useNotForSaleProducts(NOT_FOR_SALE_PRODUCTS_PARAMS);

  const isLoading = isFetching || isPending;

  const handlePaginationChange = (page: number, size: number) => {
    const params = { page, size };

    setPagination(params as AkitablePaginationProps);
  };

  const renderDateColumn = (date: string) =>
    formatDateTime(date, i18n.language);

  const columns = [
    {
      title: t('common.pk'),
      dataIndex: 'pk',
    },
    {
      title: t('common.name'),
      dataIndex: 'name',
    },
    {
      title: t('common.sku'),
      dataIndex: 'sku',
    },
    {
      title: t('common.created_date'),
      dataIndex: 'created_date',
      render: (date: string) => renderDateColumn(date),
    },
    {
      title: t('common.modified_date'),
      dataIndex: 'modified_date',
      render: (date: string) => renderDateColumn(date),
    },
  ];

  return (
    <Akitable
      pagination={pagination}
      onPaginationChanged={handlePaginationChange}
      data={sliceDataByPagination(pagination, productsList)}
      isLoading={isLoading}
      header={{
        title: t('report.list_products_not_reflected_in_sales'),
      }}
      emptyState={{
        description: t('report.no_products_not_reflected_in_sales'),
      }}
      rowKey="pk"
      columns={columns}
    />
  );
}

function ErrorComponent({ error }: { error: Error }) {
  const { t } = useTranslation('translations');

  return (
    <Result
      status="error"
      title={t('report.products_fetch_fail')}
      subTitle={error.message}
    />
  );
}
