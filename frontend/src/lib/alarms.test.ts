// @vitest-environment node
import { describe, expect, it } from 'vitest';

import type { AlarmRead } from '@/api/schemas';
import {
  describeAlarm,
  formatDurationMinutes,
  formatRelativeTime,
  getSeverityLabel,
  getSeverityTagStatus,
  sortAlarms,
  toAlarmRows,
} from '@/lib/alarms';
import { createTranslator, translate } from '@/test/utils';

import tr from '../../public/locales/tr/translations.json';

const translateTr = createTranslator(tr);

function alarm(overrides: Partial<AlarmRead> = {}): AlarmRead {
  return {
    type: 'failing',
    severity: 'critical',
    flow_name: 'Insert Products',
    message: 'Last run failed',
    last_run_at: '2026-12-14T10:00:00Z',
    transaction_id: null,
    details: {},
    ...overrides,
  };
}

const staleAlarm = alarm({
  type: 'stale',
  flow_name: 'Update Stocks',
  message: 'Update Stocks has not run for 185 minutes',
  details: { max_silence_minutes: 120, silent_minutes: 185 },
});

const neverRanAlarm = alarm({
  type: 'never_ran',
  severity: 'warning',
  flow_name: 'Update Prices',
  message: 'Update Prices has never run',
  last_run_at: null,
  details: { max_silence_minutes: 30 },
});

const failingAlarm = alarm({
  transaction_id: '0b6c8f8e-8d2a-4c1e-9f57-2b8f0c7d5a11',
});

const rejectedRowsAlarm = alarm({
  type: 'rejected_rows',
  severity: 'warning',
  flow_name: 'Insert Products',
  message: '12 rows rejected in the last 60 minutes',
  transaction_id: '6f1d1c3e-1a2b-4c3d-8e9f-0a1b2c3d4e5f',
  details: {
    rejected_count: 12,
    window_minutes: 60,
    threshold: 1,
    top_reasons: [
      { reason: 'Invalid barcode', count: 7 },
      { reason: 'Price too low', count: 4 },
      { reason: 'Missing image', count: 1 },
      { reason: 'Fourth reason', count: 1 },
    ],
  },
});

describe('describeAlarm: localized description from type and details', () => {
  it('describes a stale flow from its details', () => {
    expect(describeAlarm(staleAlarm, translate)).toEqual({
      title: 'Not running',
      description: 'No run for 3 h 5 min; expected at least every 2 h.',
      reasons: [],
    });
  });

  it('describes a flow that never ran', () => {
    expect(describeAlarm(neverRanAlarm, translate)).toEqual({
      title: 'Never ran',
      description: 'No run recorded yet; expected at least every 30 min.',
      reasons: [],
    });
  });

  it('describes a failing flow', () => {
    expect(describeAlarm(failingAlarm, translate)).toEqual({
      title: 'Last run failed',
      description: 'The last run ended with an error.',
      reasons: [],
    });
  });

  it('shows the rejected count, window and top three reasons', () => {
    expect(describeAlarm(rejectedRowsAlarm, translate)).toEqual({
      title: 'Rejected rows',
      description: 'Rejected rows in the last 1 h: 12 (threshold: 1).',
      reasons: [
        'Invalid barcode (7)',
        'Price too low (4)',
        'Missing image (1)',
      ],
    });
  });

  it('does not show the English backend message for known types', () => {
    [staleAlarm, neverRanAlarm, failingAlarm, rejectedRowsAlarm].forEach(
      (item) => {
        const { description } = describeAlarm(item, translateTr);

        expect(description).not.toBe(item.message);
      }
    );
  });

  it('localizes descriptions in Turkish', () => {
    expect(describeAlarm(staleAlarm, translateTr).description).toBe(
      '3 sa 5 dk süredir çalışmadı; en az 2 sa aralıkla çalışması bekleniyor.'
    );
    expect(describeAlarm(rejectedRowsAlarm, translateTr).description).toBe(
      'Son 1 sa içinde reddedilen satır: 12 (eşik: 1).'
    );
  });

  it('falls back to the backend message for an unknown type', () => {
    const unknown = alarm({
      type: 'disk_full' as AlarmRead['type'],
      message: 'Disk is full',
    });

    expect(describeAlarm(unknown, translate)).toEqual({
      title: 'disk_full',
      description: 'Disk is full',
      reasons: [],
    });
  });

  it('uses a generic text for an unknown type without a message', () => {
    const unknown = alarm({
      type: 'disk_full' as AlarmRead['type'],
      message: '',
    });

    expect(describeAlarm(unknown, translate).description).toBe(
      'No description available.'
    );
  });

  it('tolerates missing or malformed details', () => {
    expect(
      describeAlarm({ ...staleAlarm, details: undefined }, translate)
        .description
    ).toBe('No run for —; expected at least every —.');

    expect(
      describeAlarm(
        {
          ...rejectedRowsAlarm,
          details: {
            rejected_count: '12',
            top_reasons: [null, { reason: 'Only valid', count: 2 }, 'x'],
          },
        },
        translate
      )
    ).toEqual({
      title: 'Rejected rows',
      description: 'Rejected rows in the last —: — (threshold: —).',
      reasons: ['Only valid (2)'],
    });
  });
});

describe('formatDurationMinutes', () => {
  it.each([
    [0, '0 min'],
    [45, '45 min'],
    [60, '1 h'],
    [125, '2 h 5 min'],
    [1440, '1 d'],
    [1500, '1 d 1 h'],
    [3 * 1440 + 59, '3 d'],
    [44.6, '45 min'],
  ])('formats %s minutes as %s', (minutes, expected) => {
    expect(formatDurationMinutes(minutes, translate)).toBe(expected);
  });

  it.each([[undefined], [null], [-5], ['60'], [Number.NaN]])(
    'shows a dash for %s',
    (minutes) => {
      expect(formatDurationMinutes(minutes, translate)).toBe('—');
    }
  );
});

describe('severity: labels, colors and ordering', () => {
  it('labels severities', () => {
    expect(getSeverityLabel('critical', translate)).toBe('Critical');
    expect(getSeverityLabel('warning', translate)).toBe('Warning');
    expect(getSeverityLabel('critical', translateTr)).toBe('Kritik');
    expect(getSeverityLabel('warning', translateTr)).toBe('Uyarı');
    expect(getSeverityLabel('info', translate)).toBe('info');
  });

  it('colors critical red and warning orange', () => {
    expect(getSeverityTagStatus('critical')).toBe('error');
    expect(getSeverityTagStatus('warning')).toBe('info-1');
    expect(getSeverityTagStatus('info')).toBe('empty');
  });

  it('orders critical first, then the oldest last run first', () => {
    const items = [
      alarm({
        severity: 'warning',
        flow_name: 'W-new',
        last_run_at: '2026-12-14T10:00:00Z',
      }),
      alarm({
        severity: 'critical',
        flow_name: 'C-new',
        last_run_at: '2026-12-14T09:00:00Z',
      }),
      alarm({ severity: 'warning', flow_name: 'W-never', last_run_at: null }),
      alarm({
        severity: 'critical',
        flow_name: 'C-old',
        last_run_at: '2026-12-13T09:00:00Z',
      }),
      alarm({
        severity: 'warning',
        flow_name: 'W-old',
        last_run_at: '2026-12-14T08:00:00Z',
      }),
      alarm({ severity: 'info' as AlarmRead['severity'], flow_name: 'Other' }),
    ];

    expect(sortAlarms(items).map((item) => item.flow_name)).toEqual([
      'C-old',
      'C-new',
      'W-never',
      'W-old',
      'W-new',
      'Other',
    ]);
    expect(items[0].flow_name).toBe('W-new');
  });
});

describe('toAlarmRows: alarms become sorted table rows', () => {
  it('maps alarms to sorted table rows', () => {
    const rows = toAlarmRows(
      [rejectedRowsAlarm, neverRanAlarm, staleAlarm, failingAlarm],
      translate
    );

    expect(rows.map((row) => [row.severityLabel, row.flowName])).toEqual([
      ['Critical', 'Update Stocks'],
      ['Critical', 'Insert Products'],
      ['Warning', 'Update Prices'],
      ['Warning', 'Insert Products'],
    ]);
    expect(rows[1]).toMatchObject({
      severity: 'critical',
      tagStatus: 'error',
      title: 'Last run failed',
      description: 'The last run ended with an error.',
      lastRunAt: '2026-12-14T10:00:00Z',
      transactionId: failingAlarm.transaction_id,
    });
    expect(rows[2]).toMatchObject({ lastRunAt: null, transactionId: null });
    expect(new Set(rows.map((row) => row.key)).size).toBe(rows.length);
  });

  it('returns no rows when there are no alarms', () => {
    expect(toAlarmRows([], translate)).toEqual([]);
  });
});

describe('formatRelativeTime: last run shown as relative time', () => {
  const now = new Date('2026-12-14T12:00:00Z');

  it.each([
    ['2026-12-14T11:59:30Z', 'en', '30 seconds ago'],
    ['2026-12-14T11:55:00Z', 'en', '5 minutes ago'],
    ['2026-12-14T10:00:00Z', 'en', '2 hours ago'],
    ['2026-12-11T12:00:00Z', 'en', '3 days ago'],
    ['2026-12-14T11:55:00Z', 'tr', '5 dakika önce'],
  ])('formats %s in %s as "%s"', (iso, locale, expected) => {
    expect(formatRelativeTime(iso, now, locale)).toBe(expected);
  });

  it.each([[null], [undefined], ['not-a-date']])(
    'returns null for %s',
    (value) => {
      expect(formatRelativeTime(value, now, 'en')).toBeNull();
    }
  );
});
