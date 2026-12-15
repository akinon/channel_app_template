import type { IconName } from '@akinon/icons';

import type { FileRoutesByTo } from '../routeTree.gen';

export type RoutePath = keyof FileRoutesByTo;

export type RouteConfig = {
  key: string;
  path: RoutePath;
  showOnHome: boolean;
  label: string;
  description: string;
  title?: string;
  icon?: IconName;
};

export const ROUTES: Record<string, RouteConfig> = {
  home: {
    key: 'home',
    path: '/',
    showOnHome: false,
    label: 'home.box_title',
    title: 'home.title',
    description: 'home.description',
  },
  dashboard: {
    key: 'dashboard',
    path: '/dashboard',
    icon: 'dashboard1',
    showOnHome: true,
    label: 'dashboard.box_title',
    description: 'dashboard.description',
  },
  log: {
    key: 'log',
    path: '/log',
    icon: 'log',
    showOnHome: true,
    label: 'log.box_title',
    description: 'log.description',
  },
  report: {
    key: 'report',
    path: '/report',
    icon: 'report',
    label: 'report.box_title',
    description: 'report.description',
    showOnHome: true,
  },
  alarm: {
    key: 'alarm',
    path: '/alarm',
    icon: 'warning_tri',
    showOnHome: true,
    label: 'alarm.box_title',
    description: 'alarm.description',
  },
  trigger: {
    key: 'trigger',
    path: '/trigger',
    icon: 'alarm-trigger',
    showOnHome: true,
    label: 'trigger.box_title',
    description: 'trigger.description',
  },
  listProductsNotReflectedInSales: {
    key: 'list_products_not_reflected_in_sales',
    path: '/report/list-products-not-reflected-in-sales',
    icon: 'report',
    showOnHome: false,
    label: 'list_products_not_reflected_in_sales.box_title',
    description: 'list_products_not_reflected_in_sales.description',
  },
} as const;
