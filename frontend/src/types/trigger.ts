import type { EXPORT_TYPES } from '@/constants/trigger';

type ExportType = (typeof EXPORT_TYPES)[keyof typeof EXPORT_TYPES]; // 1 | 2

export interface TaskListItem {
  name: string;
  args: Array<string>;
}

interface TriggerFields {
  pk: number;
  sku: string;
  price: number | null;
  stock: number | null;
}

export type FormData = {
  export_type: ExportType;
  fields: Array<TriggerFields>;
};
