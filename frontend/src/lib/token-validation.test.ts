// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { getErrorStatus } from '@/lib/http-error';
import {
  OMNITRON_TOKEN_MAX_LENGTH,
  validateOmnitronToken,
} from '@/lib/token-validation';

describe('validateOmnitronToken: only well-formed tokens are stored in the session', () => {
  it.each([
    ['hex token', 'a3f9c2d1e4b5a6978877665544332211aabbccdd'],
    ['mixed charset', 'Abc.DEF_123-xyz'],
    ['single char', 'x'],
    ['max length', 'a'.repeat(OMNITRON_TOKEN_MAX_LENGTH)],
  ])('accepts %s', (_, token) => {
    expect(validateOmnitronToken(token)).toBe(token);
  });

  it.each([
    ['empty string', ''],
    ['too long', 'a'.repeat(OMNITRON_TOKEN_MAX_LENGTH + 1)],
    ['whitespace', 'abc def'],
    ['leading space', ' abc'],
    ['trailing newline', 'abc\n'],
    ['header injection', 'abc\r\nX-Evil: 1'],
    ['slash', 'abc/def'],
    ['colon', 'Token:abc'],
    ['non-ascii', 'tökén'],
    ['quote', 'abc"'],
  ])('rejects %s', (_, token) => {
    expect(() => validateOmnitronToken(token)).toThrow(
      /invalid omnitron token/i
    );
  });

  it.each([[undefined], [null], [123], [{ token: 'abc' }], [['abc']]])(
    'rejects non-string value %s',
    (token) => {
      expect(() => validateOmnitronToken(token)).toThrow(
        /invalid omnitron token/i
      );
    }
  );

  it('marks the rejection as a 400 error', () => {
    try {
      validateOmnitronToken('');
      expect.unreachable('should have thrown');
    } catch (error) {
      expect(getErrorStatus(error)).toBe(400);
    }
  });
});
