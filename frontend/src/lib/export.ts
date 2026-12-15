import { TASK_STATUSES } from '@/constants/report';
import { sleep } from '@/lib/general';
import type { TaskStatusResponse } from '@/types/report';

export const TASK_POLL_INTERVAL_MS = 2000;
export const TASK_POLL_TIMEOUT_MS = 2 * 60 * 1000;

const DEFAULT_EXPORT_FILE_NAME = 'export.csv';

export const EXPORT_ERROR_CODES = {
  failed: 'EXPORT_TASK_FAILED',
  timeout: 'EXPORT_TASK_TIMEOUT',
} as const;

type ExportErrorCode =
  (typeof EXPORT_ERROR_CODES)[keyof typeof EXPORT_ERROR_CODES];

export interface ExportError extends Error {
  code: ExportErrorCode;
}

export interface ExportResult {
  file_path: string;
}

export interface PollTaskStatusOptions {
  fetchStatus: (taskId: string) => Promise<TaskStatusResponse>;
  intervalMs?: number;
  timeoutMs?: number;
  wait?: (ms: number) => Promise<unknown>;
  now?: () => number;
}

function createExportError(
  message: string,
  code: ExportErrorCode
): ExportError {
  return Object.assign(new Error(message), { code });
}

function getExportErrorCode(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null) return undefined;

  const { code } = error as { code?: unknown };

  return typeof code === 'string' ? code : undefined;
}

/**
 * Polls the task status endpoint until the export task is ready, then returns
 * its result (`{ file_path }`, the download path). Fails when the task fails,
 * has no file path, or is not ready within `timeoutMs`.
 */
export async function pollTaskStatus(
  taskId: string,
  {
    fetchStatus,
    intervalMs = TASK_POLL_INTERVAL_MS,
    timeoutMs = TASK_POLL_TIMEOUT_MS,
    wait = sleep,
    now = Date.now,
  }: PollTaskStatusOptions
): Promise<ExportResult> {
  const deadline = now() + timeoutMs;

  for (;;) {
    const response = await fetchStatus(taskId);

    if (response.ready) {
      const filePath = response.result?.file_path;

      if (response.status === TASK_STATUSES.success && filePath)
        return { file_path: filePath };

      throw createExportError(
        response.error || `Export task finished with status ${response.status}`,
        EXPORT_ERROR_CODES.failed
      );
    }

    if (now() + intervalMs > deadline) {
      throw createExportError(
        `Export task ${taskId} did not finish in ${Math.round(timeoutMs / 1000)}s`,
        EXPORT_ERROR_CODES.timeout
      );
    }

    await wait(intervalMs);
  }
}

export function getExportFileName(path: string): string {
  const pathname = path.split(/[?#]/, 1)[0];

  return pathname.split('/').pop() || DEFAULT_EXPORT_FILE_NAME;
}

export function getExportErrorMessage(
  error: unknown,
  t: (key: string) => string
): string {
  if (getExportErrorCode(error) === EXPORT_ERROR_CODES.timeout)
    return t('report.export_timeout');

  return (error instanceof Error && error.message) || t('report.export_fail');
}
