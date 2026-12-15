import type { NavCard } from '@akinon/ui-layout';
import type { ComponentProps } from 'react';

import type { CARD_KEYS, TASK_STATUSES } from '@/constants/report';

export type Card = {
  key: keyof typeof CARD_KEYS;
  path?: string;
  icon: ComponentProps<typeof NavCard>['icon'];
  label: string;
  triggerModal: boolean;
};

interface BaseFormFields {
  pk: number;
  sku: string;
}

export interface PriceFormFields extends BaseFormFields {
  price: number;
}

export interface StockFormFields extends BaseFormFields {
  stock: number;
}

export type ExportNotSelectedResponse = {
  product_pk: number;
  product_sku: string;
  price_difference?: number;
  stock_difference?: number;
  updated_at: string;
};

export type ExportResponse = {
  /** Download path, e.g. /api/exports/price/price_differences_<ts>.csv */
  file_path: string;
};

export type TaskStatusResponse = {
  task_id: string;
  status: (typeof TASK_STATUSES)[keyof typeof TASK_STATUSES];
  result: null | { file_path: string };
  error: string | null;
  ready: boolean;
};

export type PriceDifferencesBody = {
  items: Array<PriceFormFields>;
};

export type StockDifferencesBody = {
  items: Array<StockFormFields>;
};

export type DifferencesParams = {
  export?: boolean | undefined;
  async_export?: boolean | undefined;
};
