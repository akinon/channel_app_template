export const EXPORT_TYPES = {
  EXPORT: 1,
  ASYNC_EXPORT: 2,
} as const;

export const FORM_ITEM_LABEL_COL = { span: 24 };

export const INITIAL_FIELDS = {
  pk: undefined as unknown as number,
  sku: '',
  price: undefined as unknown as number,
  stock: undefined as unknown as number,
};

export const EXPORT_TYPE_CONFIG = {
  [EXPORT_TYPES.EXPORT]: {
    key: 'stock',
    value: EXPORT_TYPES.EXPORT,
  },
  [EXPORT_TYPES.ASYNC_EXPORT]: {
    key: 'price',
    value: EXPORT_TYPES.ASYNC_EXPORT,
  },
};

export const getExportTypeOptions = (t: (key: string) => string) =>
  Object.values(EXPORT_TYPE_CONFIG).map((type) => ({
    label: t(`common.${type.key}`),
    value: type.value,
  }));
