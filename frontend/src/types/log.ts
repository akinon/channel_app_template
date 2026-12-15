import type { FLOW_STATUSES } from '@/constants/log';

export type FlowStatus = keyof typeof FLOW_STATUSES;

export interface Flow {
  id: string;
  transaction_id?: string | null;
  flow_name: string;
  flow_author?: string | null;
  created_at: string; // ISO
  started_at?: string | null;
  ended_at?: string | null;
  status: FlowStatus;
  /** Rows the marketplace rejected in this run. */
  failed_rows_count?: number;
  /** `{ reason: count }` of the rejected rows. */
  reasons_summary?: Record<string, number> | null;
}

export interface FlowStep {
  id: string;
  name: string;
  status: FlowStatus;
  start_time?: string | null;
  end_time?: string | null;
  metadata?: Record<string, any> | null;
  step_name?: string;
}
