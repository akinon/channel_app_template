// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { getStatusOptions } from '@/constants/log';
import { getFlowAuthorLabel, getFlowStatusLabel } from '@/lib/log-labels';
import { createTranslator, translate } from '@/test/utils';

import tr from '../../public/locales/tr/translations.json';

const translateTr = createTranslator(tr);

describe('flow and step status labels', () => {
  it.each([
    ['SUCCESS', 'Success', 'Başarılı'],
    ['FAILURE', 'Failure', 'Başarısız'],
    ['IN_PROGRESS', 'In progress', 'Devam ediyor'],
  ])('translates %s', (status, english, turkish) => {
    expect(getFlowStatusLabel(status, translate)).toBe(english);
    expect(getFlowStatusLabel(status, translateTr)).toBe(turkish);
  });

  it('shows an unknown status as it is', () => {
    expect(getFlowStatusLabel('CANCELLED', translate)).toBe('CANCELLED');
    expect(getFlowStatusLabel(null, translate)).toBe('—');
  });
});

describe('flow author labels', () => {
  it.each([
    ['System', 'System', 'Sistem'],
    ['User', 'User', 'Kullanıcı'],
  ])('translates %s', (author, english, turkish) => {
    expect(getFlowAuthorLabel(author, translate)).toBe(english);
    expect(getFlowAuthorLabel(author, translateTr)).toBe(turkish);
  });

  it('shows an unknown author as it is', () => {
    expect(getFlowAuthorLabel('Cron', translate)).toBe('Cron');
    expect(getFlowAuthorLabel(undefined, translate)).toBe('—');
  });
});

describe('status filter options', () => {
  it('offers only statuses the API returns, translated', () => {
    expect(getStatusOptions(translateTr)).toEqual([
      { value: '', label: 'Tümü' },
      { value: 'SUCCESS', label: 'Başarılı' },
      { value: 'FAILURE', label: 'Başarısız' },
      { value: 'IN_PROGRESS', label: 'Devam ediyor' },
    ]);
  });
});
