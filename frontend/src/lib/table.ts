import type {
  AkitablePaginatedData,
  AkitablePaginationProps,
} from '@akinon/akitable';

export interface PaginatedData<T> {
  count: number;
  results: Array<T>;
}

export const sliceDataByPagination = (
  pagination: AkitablePaginationProps,
  data: AkitablePaginatedData
): AkitablePaginatedData => {
  const { page, size } = pagination;
  const { count, results } = data;

  const startIndex = (page - 1) * size;
  const endIndex = startIndex + size;
  const slicedResults = results.slice(startIndex, endIndex);

  return {
    count,
    results: slicedResults,
  };
};

/**
 * Normalizes a list response for Akitable. Report endpoints answer `200 []`
 * when nothing matches; anything that is not an array is treated as empty.
 */
export function toPaginatedData<T>(data: unknown): PaginatedData<T> {
  const results = Array.isArray(data) ? (data as Array<T>) : [];

  return { count: results.length, results };
}
