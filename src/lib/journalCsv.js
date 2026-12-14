// CSV export for RoninFlow journal trades (with strategy, tags, blockers, and matching diary notes).
import { fmtHold, holdSeconds } from './stats';

const csvCell = (v) => {
  if (v === null || v === undefined) return '';
  const s = String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const addDays = (key, n) => {
  const d = new Date(`${key}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

export function buildJournalCsv(state, opts = {}) {
  const s = state || {};
  const { trades: customTrades, scope, anonymizeAccounts = false, hideMoney = false, preserveOrder = false } = opts;

  const alias = new Map((s.accounts || []).map((a, i) => [a.id, `Account ${i + 1}`]));
  const accountNames = new Map((s.accounts || []).map((a) => [a.id, a.name || a.id]));
  const acctLabel = (id) => (anonymizeAccounts ? (alias.get(id) || (id === 'all' ? 'all' : 'Account')) : (accountNames.get(id) || id || ''));
  const stratNames = new Map((s.strategies || []).map((st) => [st.id, st.name || '']));
  const diary = s.diary || {};

  let list = Array.isArray(customTrades) ? [...customTrades] : [...(s.trades || [])];
  if (scope?.kind === 'page' && scope.from && scope.to) {
    const tlo = addDays(scope.from, -1);
    const thi = addDays(scope.to, 1);
    list = list.filter((t) => {
      const d = String(t.entry || '').slice(0, 10);
      return d >= tlo && d <= thi;
    });
  }
  if (!preserveOrder) {
    list.sort((a, b) => String(b.entry || '').localeCompare(String(a.entry || '')));
  }

  const header = [
    'Date', 'Entry', 'Exit', 'Account', 'Symbol', 'Direction', 'Qty',
    'Entry Price', 'Exit Price', 'Net P&L', 'Fees', 'Hold Time',
    'Strategy', 'Tags', 'Edge Blockers', 'Rating', 'Reviewed', 'Notes',
    'Diary Mood', 'Diary Notes',
  ];

  const rows = list.map((t) => {
    const day = String(t.entry || '').slice(0, 10);
    const d = diary[day] || {};
    const hold = t.entry && t.exit ? fmtHold(holdSeconds(t)) : '';
    return [
      day,
      String(t.entry || '').replace('T', ' '),
      String(t.exit || '').replace('T', ' '),
      acctLabel(t.accountId),
      t.symbol || '',
      t.direction || '',
      t.qty ?? '',
      t.entryPrice ?? '',
      t.exitPrice ?? '',
      hideMoney ? '' : (t.pnl ?? ''),
      hideMoney ? '' : (t.fees ?? ''),
      hold,
      stratNames.get(t.strategyId) || '',
      Array.isArray(t.tags) ? t.tags.join('; ') : '',
      Array.isArray(t.blockers) ? t.blockers.join('; ') : '',
      t.rating || '',
      t.reviewed ? 'Yes' : 'No',
      t.notes || '',
      d.mood || '',
      d.notes || '',
    ].map(csvCell).join(',');
  });

  return [header.map(csvCell).join(','), ...rows].join('\r\n');
}

export function downloadCsv(csv, filename) {
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
