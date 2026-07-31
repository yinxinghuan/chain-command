import test from 'node:test';
import assert from 'node:assert/strict';
import { detectLocale, makeTranslator } from '../src/i18n.js';

function fake({ host, query = '', stored, navigator = 'en-US' } = {}) {
  return {
    __ALTERU_LOCALE__: host,
    location: { search: query },
    localStorage: { getItem: () => stored },
    navigator: { language: navigator },
  };
}

test('locale priority is host, query, storage, navigator, then English', () => {
  assert.equal(detectLocale(fake({ host: 'en', query: '?lang=zh', stored: 'zh', navigator: 'zh-CN' })), 'en');
  assert.equal(detectLocale(fake({ query: '?lang=zh', stored: 'en', navigator: 'en-US' })), 'zh');
  assert.equal(detectLocale(fake({ stored: 'zh', navigator: 'en-US' })), 'zh');
  assert.equal(detectLocale(fake({ navigator: 'zh-CN' })), 'zh');
  assert.equal(detectLocale(fake({ navigator: 'fr-FR' })), 'en');
});

test('translations return one language rather than bilingual paired copy', () => {
  assert.equal(makeTranslator('zh')('retry'), '再次指挥');
  assert.equal(makeTranslator('en')('retry'), 'COMMAND AGAIN');
});
