import type { VIEW_TYPES } from '@/constants/dashboard';

export type { DashboardResponse } from '@/api/schemas';

export type View = (typeof VIEW_TYPES)[keyof typeof VIEW_TYPES];
