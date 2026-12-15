// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { buildDashboardStats } from '@/lib/dashboard';
import { translate } from '@/test/utils';

const summary = {
  total_sku: 120,
  total_sku_on_sale: 95,
  total_product_stocks: 118,
};

describe('buildDashboardStats: three read-only counts, no stock quantity', () => {
  it('shows exactly the three read-only counts', () => {
    const stats = buildDashboardStats(summary, null, translate);

    expect(stats.map((stat) => [stat.key, stat.value])).toEqual([
      ['total_sku', 120],
      ['total_sku_on_sale', 95],
      ['total_product_stocks', 118],
    ]);
  });

  it('no longer shows the total stock quantity', () => {
    const stats = buildDashboardStats(
      { ...summary, total_stocks: 999 } as typeof summary,
      null,
      translate
    );

    expect(stats.map((stat) => stat.key)).not.toContain('total_stocks');
    expect(stats.map((stat) => stat.value)).not.toContain(999);
  });

  it('explains each metric with its new meaning', () => {
    const tooltips = buildDashboardStats(summary, null, translate).map(
      (stat) => stat.tooltip
    );

    expect(tooltips[0]).toMatch(/simple products in the channel catalog/i);
    expect(tooltips[1]).toMatch(/accepted by the marketplace/i);
    expect(tooltips[2]).toMatch(/stock records in the channel's stock list/i);
    tooltips.forEach((tooltip) => expect(tooltip).not.toMatch(/limit/i));
  });

  it('adds the request time to every card when known', () => {
    const fetchedAt = new Date(2026, 11, 14, 9, 5, 7);
    const stats = buildDashboardStats(summary, fetchedAt, translate);

    stats.forEach((stat) => expect(stat.footer).toBe('Request time: 09:05:07'));
    expect(
      buildDashboardStats(summary, null, translate)[0].footer
    ).toBeUndefined();
  });

  it('shows zero counts as 0', () => {
    const stats = buildDashboardStats(
      { total_sku: 0, total_sku_on_sale: 0, total_product_stocks: 0 },
      null,
      translate
    );

    expect(stats.map((stat) => stat.value)).toEqual([0, 0, 0]);
  });
});
