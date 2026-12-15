import { useSuspenseQuery } from '@tanstack/react-query';

import {
  getGetProductReportApiReportsNotForSaleProductsGetQueryKey,
  getGetProductReportApiReportsNotForSaleProductsGetUrl,
} from '@/api/reports/reports';
import type {
  GetProductReportApiReportsNotForSaleProductsGetParams,
  ReportProductResponse,
} from '@/api/schemas';
import { PAGE_DATA_STALE_TIME_MS } from '@/constants/query';
import { useClientMutator } from '@/hooks/useClientMutator';
import { toPaginatedData } from '@/lib/table';

export const NOT_FOR_SALE_PRODUCTS_PARAMS: GetProductReportApiReportsNotForSaleProductsGetParams =
  {
    limit: 100,
  };

/**
 * Products not reflected in sales. The API answers `200 []` when there are
 * none, which is returned here as an empty table (`{ count: 0, results: [] }`).
 * This is the only place that requests the report, so a page open costs one
 * request: no loader prefetch and no refetch on window focus.
 */
export function useNotForSaleProducts(
  params: GetProductReportApiReportsNotForSaleProductsGetParams = NOT_FOR_SALE_PRODUCTS_PARAMS
) {
  const clientMutator = useClientMutator();

  return useSuspenseQuery({
    queryKey:
      getGetProductReportApiReportsNotForSaleProductsGetQueryKey(params),
    queryFn: () =>
      clientMutator({
        path: getGetProductReportApiReportsNotForSaleProductsGetUrl(params),
      }),
    select: (data) => toPaginatedData<ReportProductResponse>(data),
    refetchOnWindowFocus: false,
    staleTime: PAGE_DATA_STALE_TIME_MS,
  });
}
