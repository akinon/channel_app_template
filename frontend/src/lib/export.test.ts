// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';

import { TASK_STATUSES } from '@/constants/report';
import {
  EXPORT_ERROR_CODES,
  getExportErrorMessage,
  getExportFileName,
  pollTaskStatus,
  TASK_POLL_TIMEOUT_MS,
} from '@/lib/export';
import type { TaskStatusResponse } from '@/types/report';

const FILE_PATH = '/api/exports/price/price_differences_20261214_121248.csv';

function taskStatus(
  overrides: Partial<TaskStatusResponse> = {}
): TaskStatusResponse {
  return {
    task_id: 'task-1',
    status: TASK_STATUSES.pending,
    result: null,
    error: null,
    ready: false,
    ...overrides,
  };
}

function createClock() {
  let current = 0;

  return {
    now: () => current,
    wait: vi.fn((ms: number) => {
      current += ms;
      return Promise.resolve();
    }),
  };
}

describe('pollTaskStatus: async export returns the download path or fails in time', () => {
  it('returns the download path from a successful task result as-is', async () => {
    const clock = createClock();
    const fetchStatus = vi
      .fn<(taskId: string) => Promise<TaskStatusResponse>>()
      .mockResolvedValueOnce(taskStatus())
      .mockResolvedValueOnce(taskStatus({ status: TASK_STATUSES.started }))
      .mockResolvedValueOnce(
        taskStatus({
          status: TASK_STATUSES.success,
          ready: true,
          result: { file_path: FILE_PATH },
        })
      );

    const result = await pollTaskStatus('task-1', {
      fetchStatus,
      intervalMs: 1000,
      ...clock,
    });

    expect(result).toEqual({ file_path: FILE_PATH });
    expect(fetchStatus).toHaveBeenCalledTimes(3);
    expect(fetchStatus).toHaveBeenCalledWith('task-1');
    expect(clock.wait).toHaveBeenCalledTimes(2);
  });

  it('gives up with a timeout error instead of polling forever', async () => {
    const clock = createClock();
    const fetchStatus = vi.fn(() => Promise.resolve(taskStatus()));

    const promise = pollTaskStatus('task-1', {
      fetchStatus,
      intervalMs: 2000,
      timeoutMs: 10_000,
      ...clock,
    });

    await expect(promise).rejects.toMatchObject({
      code: EXPORT_ERROR_CODES.timeout,
    });
    expect(fetchStatus.mock.calls.length).toBeLessThanOrEqual(6);
    expect(clock.now()).toBeLessThanOrEqual(10_000);
  });

  it('uses a default timeout of about two minutes', () => {
    expect(TASK_POLL_TIMEOUT_MS).toBeGreaterThanOrEqual(60_000);
    expect(TASK_POLL_TIMEOUT_MS).toBeLessThanOrEqual(180_000);
  });

  it('rejects with the task error when the task fails', async () => {
    const clock = createClock();
    const fetchStatus = vi.fn(() =>
      Promise.resolve(
        taskStatus({
          status: TASK_STATUSES.failure,
          ready: true,
          error: 'Unknown export type: FOO',
        })
      )
    );

    await expect(
      pollTaskStatus('task-1', { fetchStatus, ...clock })
    ).rejects.toMatchObject({
      code: EXPORT_ERROR_CODES.failed,
      message: 'Unknown export type: FOO',
    });
  });

  it('rejects when a successful task has no file path', async () => {
    const clock = createClock();
    const fetchStatus = vi.fn(() =>
      Promise.resolve(
        taskStatus({ status: TASK_STATUSES.success, ready: true, result: null })
      )
    );

    await expect(
      pollTaskStatus('task-1', { fetchStatus, ...clock })
    ).rejects.toMatchObject({ code: EXPORT_ERROR_CODES.failed });
  });

  it('propagates request errors from the status endpoint', async () => {
    const clock = createClock();
    const fetchStatus = vi.fn(() =>
      Promise.reject(new Error('Task not found'))
    );

    await expect(
      pollTaskStatus('task-1', { fetchStatus, ...clock })
    ).rejects.toThrow('Task not found');
  });
});

describe('getExportFileName: download file name from the export path', () => {
  it.each([
    [FILE_PATH, 'price_differences_20261214_121248.csv'],
    [
      '/api/exports/stock/stock_differences_20261214_121248.csv?x=1',
      'stock_differences_20261214_121248.csv',
    ],
    ['/api/exports/stock/', 'export.csv'],
    ['', 'export.csv'],
  ])('derives the file name from %s', (path, expected) => {
    expect(getExportFileName(path)).toBe(expected);
  });
});

describe('getExportErrorMessage: export failures are shown to the user', () => {
  const t = (key: string) => `t:${key}`;

  it('maps a timeout to a translated message', () => {
    const error = Object.assign(new Error('timeout'), {
      code: EXPORT_ERROR_CODES.timeout,
    });

    expect(getExportErrorMessage(error, t)).toBe('t:report.export_timeout');
  });

  it('shows the error message when there is one', () => {
    expect(getExportErrorMessage(new Error('Task not found'), t)).toBe(
      'Task not found'
    );
  });

  it.each([[undefined], [null], ['boom'], [new Error('')]])(
    'falls back to a generic message for %s',
    (error) => {
      expect(getExportErrorMessage(error, t)).toBe('t:report.export_fail');
    }
  );
});
