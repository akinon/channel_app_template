import type { Card } from '@/types/report';

export const CARD_KEYS = {
  product: 'product',
  price: 'price',
  stock: 'stock',
} as const;

export const CARDS: Array<Card> = [
  {
    key: CARD_KEYS.product,
    icon: 'urunlistesi',
    path: '/report/list-products-not-reflected-in-sales/',
    label: 'report.list_products_not_reflected_in_sales',
    triggerModal: false,
  },
  {
    key: CARD_KEYS.price,
    icon: 'fiyat_listeleri',
    label: 'report.list_products_with_price_difference',
    triggerModal: true,
  },
  {
    key: CARD_KEYS.stock,
    icon: 'stok_listeleri',
    label: 'report.list_stock_difference',
    triggerModal: true,
  },
];

export const EXPORT_TYPES = {
  export: {
    labelKey: 'report.export_type.export',
    value: 'export',
  },
  async_export: {
    labelKey: 'report.export_type.async_export',
    value: 'async_export',
  },
} as const;

export function getReportExportTypeOptions(t: (key: string) => string) {
  return (Object.keys(EXPORT_TYPES) as Array<keyof typeof EXPORT_TYPES>).map(
    (key) => ({
      label: t(EXPORT_TYPES[key].labelKey),
      value: key,
    })
  );
}

export const FORM_ITEM_LABEL_COL = { span: 24 };

export const INITIAL_FORM_FIELD_VALUES = {
  pk: undefined as unknown as number,
  price: undefined as unknown as number,
  stock: undefined as unknown as number,
  sku: '',
};

export const TASK_STATUSES = {
  pending: 'PENDING',
  started: 'STARTED',
  success: 'SUCCESS',
  failure: 'FAILURE',
  retry: 'RETRY',
  revoked: 'REVOKED',
} as const;

export const DIFFERENCE_TYPES = {
  price: 'price',
  stock: 'stock',
} as const;
