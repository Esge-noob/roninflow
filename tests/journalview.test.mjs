import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeJournalView, journalViewsEqual, DEFAULT_JOURNAL_HIDDEN } from '../src/lib/journalView.js';

const COLS = ['symbol', 'direction', 'date', 'entry', 'exit', 'account', 'qty', 'hold', 'strategy', 'tags', 'pnl'];

test('normalizeJournalView returns safe defaults when nothing is saved', () => {
  const v = normalizeJournalView(undefined, COLS);
  assert.equal(v.view, 'list');
  assert.equal(v.perPage, 25);
  assert.deepEqual(v.sort, { col: 'date', dir: 'desc' });
  assert.deepEqual(v.hidden, DEFAULT_JOURNAL_HIDDEN);
  assert.deepEqual(v.range, { from: null, to: null });
  assert.deepEqual(v.filters.symbol, { mode: 'include', values: [] });
});

test('normalizeJournalView keeps saved filters, columns, sort, range, and rejects invalid values', () => {
  const v = normalizeJournalView({
    view: 'grid',
    perPage: 50,
    sort: { col: 'pnl', dir: 'asc' },
    hidden: ['account', 'nonexistent', 'account'],
    range: { from: '2026-11-01', to: '2026-11-30' },
    filters: {
      symbol: { mode: 'exclude', values: ['MNQZ6'] },
      result: { mode: 'include', values: ['win'] },
    },
  }, COLS);

  assert.equal(v.view, 'grid');
  assert.equal(v.perPage, 50);
  assert.deepEqual(v.sort, { col: 'pnl', dir: 'asc' });
  assert.deepEqual(v.hidden, ['account']);
  assert.deepEqual(v.range, { from: '2026-11-01', to: '2026-11-30' });
  assert.deepEqual(v.filters.symbol, { mode: 'exclude', values: ['MNQZ6'] });
  assert.deepEqual(v.filters.result, { mode: 'include', values: ['win'] });
  assert.ok(journalViewsEqual(v, normalizeJournalView(v, COLS)));
});
