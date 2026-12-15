// @vitest-environment node
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

import { describe, expect, it } from 'vitest';

import { MENU_ITEMS } from '@/constants/menu';

import en from '../public/locales/en/translations.json';
import tr from '../public/locales/tr/translations.json';

type TranslationTree = { [key: string]: string | TranslationTree };

const SRC_DIR = join(__dirname);
const TURKISH_CHARS = /[çğıöşüÇĞİÖŞÜ]/;
// Turkish words that are written without Turkish-specific characters.
const TURKISH_WORDS = /\b(KAYIT|DOSYASI|Logları|TİPİ|Kayıt)\b/;

// Brand names and acronyms that are the same in Turkish and English.
const SAME_IN_TURKISH = [
  'alarm.box_title',
  'alarm.title',
  'channel_app.title',
  'common.pk',
  'common.sku',
  'log.list.id',
  'log.rejected_rows.entity_type.sku',
];

function flattenKeys(tree: TranslationTree, prefix = ''): Array<string> {
  return Object.entries(tree).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return typeof value === 'string' ? [path] : flattenKeys(value, path);
  });
}

function getValue(tree: TranslationTree, path: string): unknown {
  return path
    .split('.')
    .reduce<unknown>(
      (node, key) =>
        node && typeof node === 'object'
          ? (node as TranslationTree)[key]
          : undefined,
      tree
    );
}

function listSourceFiles(dir: string): Array<string> {
  return readdirSync(dir).flatMap((entry) => {
    const fullPath = join(dir, entry);

    if (statSync(fullPath).isDirectory()) {
      return entry === 'api' ? [] : listSourceFiles(fullPath);
    }

    const isSource = /\.(ts|tsx)$/.test(entry);
    const isTest = /\.test\.(ts|tsx)$/.test(entry);
    const isGenerated = entry.endsWith('.gen.ts');

    return isSource && !isTest && !isGenerated ? [fullPath] : [];
  });
}

describe('translations: English UI has no Turkish text and shows the app name', () => {
  it('has the same keys in en and tr', () => {
    expect(flattenKeys(tr as TranslationTree).sort()).toEqual(
      flattenKeys(en as TranslationTree).sort()
    );
  });

  it('has no Turkish text in the English translations', () => {
    const offending = flattenKeys(en as TranslationTree).filter((key) =>
      TURKISH_CHARS.test(String(getValue(en as TranslationTree, key)))
    );

    expect(offending).toEqual([]);
  });

  it('shows the app name, not the template name, in the root breadcrumb', () => {
    const rootRoute = readFileSync(join(SRC_DIR, 'routes/__root.tsx'), 'utf8');
    const crumb = /crumb:\s*'([^']+)'/.exec(rootRoute)?.[1];

    expect(crumb).toBeDefined();
    expect(getValue(en as TranslationTree, `${crumb}.title`)).toBe(
      'Channel App'
    );
    expect(getValue(tr as TranslationTree, `${crumb}.title`)).toBe(
      'Channel App'
    );
  });

  it('defines every literal translation key used in the source', () => {
    const missing = listSourceFiles(SRC_DIR).flatMap((file) => {
      const source = readFileSync(file, 'utf8');
      const keys = Array.from(
        source.matchAll(/\bt\(\s*'([a-z0-9_.]+)'/g),
        (match) => match[1]
      );

      return keys
        .filter(
          (key) =>
            typeof getValue(en as TranslationTree, key) !== 'string' ||
            typeof getValue(tr as TranslationTree, key) !== 'string'
        )
        .map((key) => `${relative(SRC_DIR, file)}: ${key}`);
    });

    expect(missing).toEqual([]);
  });

  it('has no hard-coded Turkish UI text in the source', () => {
    const offending = listSourceFiles(SRC_DIR).flatMap((file) =>
      readFileSync(file, 'utf8')
        .split('\n')
        .map((line, index) => ({ line: line.trim(), number: index + 1 }))
        // Shell menu labels are localized inline as { en, tr } pairs.
        .filter(({ line }) => !/\btr:\s*'/.test(line))
        .filter(
          ({ line }) => TURKISH_CHARS.test(line) || TURKISH_WORDS.test(line)
        )
        .map(
          ({ line, number }) => `${relative(SRC_DIR, file)}:${number} ${line}`
        )
    );

    expect(offending).toEqual([]);
  });

  it('translates every Turkish text except brand names and acronyms', () => {
    const untranslated = flattenKeys(en as TranslationTree).filter(
      (key) =>
        getValue(en as TranslationTree, key) ===
        getValue(tr as TranslationTree, key)
    );

    expect(untranslated.sort()).toEqual([...SAME_IN_TURKISH].sort());
  });

  it('labels the shell menu like the page titles in both languages', () => {
    MENU_ITEMS.forEach(({ path, label }) => {
      expect(label.en).toBe(getValue(en as TranslationTree, `${path}.title`));
      expect(label.tr).toBe(getValue(tr as TranslationTree, `${path}.title`));
    });
  });
});
