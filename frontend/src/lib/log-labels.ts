import type { Translate } from '@/types/i18n';

const MISSING_VALUE = '—';

const FLOW_STATUS_LABEL_KEYS: Record<string, string> = {
  SUCCESS: 'log.status.success',
  FAILURE: 'log.status.failure',
  IN_PROGRESS: 'log.status.in_progress',
};

const FLOW_AUTHOR_LABEL_KEYS: Record<string, string> = {
  System: 'log.author.system',
  User: 'log.author.user',
};

function translateEnum(
  value: string | null | undefined,
  labelKeys: Record<string, string>,
  t: Translate
): string {
  if (!value) return MISSING_VALUE;

  return Object.hasOwn(labelKeys, value) ? t(labelKeys[value]) : value;
}

/** Display text of a flow or step status (SUCCESS, FAILURE, IN_PROGRESS). */
export function getFlowStatusLabel(
  status: string | null | undefined,
  t: Translate
): string {
  return translateEnum(status, FLOW_STATUS_LABEL_KEYS, t);
}

/** Display text of who started a flow (System, User). */
export function getFlowAuthorLabel(
  author: string | null | undefined,
  t: Translate
): string {
  return translateEnum(author, FLOW_AUTHOR_LABEL_KEYS, t);
}
