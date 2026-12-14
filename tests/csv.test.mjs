import test from 'node:test';
import assert from 'node:assert/strict';
import { buildJournalCsv } from '../src/lib/journalCsv.js';

const sampleState = () => ({
  accounts: [
    { id: 'ACC-1', name: 'Apex 50K' },
    { id: 'ACC-2', name: 'Topstep 100K' },
  ],
  strategies: [{ id: 's1', name: 'ORB Breakout' }],
  diary: {
    '2026-12-10': { mood: 'Focused', notes: 'Wait for clean open, avoid chop' },
  },
  trades: [
    {
      id: 't1',
      accountId: 'ACC-1',
      symbol: 'MNQZ6',
      direction: 'Long',
      entry: '2026-12-10T09:35:00',
      exit: '2026-12-10T09:50:00',
      qty: 2,
      entryPrice: 21500.25,
      exitPrice: 21520.5,
      pnl: 81,
      fees: 2.5,
      strategyId: 's1',
      tags: ['A+ setup', 'Followed plan'],
      blockers: ['Late entry'],
      rating: 5,
      reviewed: true,
      notes: 'Clean "retest", held to target',
    },
    {
      id: 't2',
      accountId: 'ACC-2',
      symbol: 'MESZ6',
      direction: 'Short',
      entry: '2026-12-01T10:00:00',
      exit: '2026-12-01T10:05:00',
      qty: 1,
      pnl: -25,
      reviewed: false,
      notes: 'FOMO',
    },
  ],
});

test('buildJournalCsv exports trades with escaped cells, strategy, and diary context', () => {
  const csv = buildJournalCsv(sampleState());
  const lines = csv.split('\r\n');
  assert.equal(lines.length, 3);
  assert.match(lines[0], /^Date,Entry,Exit,Account,Symbol,/);
  assert.ok(lines[1].includes('Apex 50K'));
  assert.ok(lines[1].includes('ORB Breakout'));
  assert.ok(lines[1].includes('"Clean ""retest"", held to target"'));
  assert.ok(lines[1].includes('Focused'));
  assert.ok(lines[1].includes('"Wait for clean open, avoid chop"'));
  assert.ok(lines[2].includes('Topstep 100K'));
});

test('buildJournalCsv respects anonymizeAccounts, hideMoney, and page date scope', () => {
  const csv = buildJournalCsv(sampleState(), {
    anonymizeAccounts: true,
    hideMoney: true,
    scope: { kind: 'page', from: '2026-12-09', to: '2026-12-11' },
  });
  const lines = csv.split('\r\n');
  assert.equal(lines.length, 2);
  assert.ok(lines[1].includes('Account 1'));
  assert.ok(!lines[1].includes('Apex 50K'));
  assert.ok(!lines[1].includes(',81,2.5,'));
});
