// Pure helpers for normalizing and comparing saved Trading Journal default views.
import { EMPTY_FILTERS, FILTER_KEYS, normFilterField } from './filters';

export const DEFAULT_JOURNAL_HIDDEN = ['qty', 'hold', 'strategy'];
export const DEFAULT_JOURNAL_SORT = { col: 'date', dir: 'desc' };

export function normalizeFilters(raw) {
  const out = {};
  for (const k of FILTER_KEYS) {
    out[k] = raw ? normFilterField(raw[k]) : { mode: EMPTY_FILTERS[k].mode, values: [] };
  }
  return out;
}

export function normalizeJournalView(raw, validColIds, defaultHidden = DEFAULT_JOURNAL_HIDDEN) {
  const colSet = new Set(validColIds);
  const view = raw?.view === 'grid' || raw?.view === 'calendar' ? raw.view : 'list';
  const perPage = [10, 25, 50, 100].includes(Number(raw?.perPage)) ? Number(raw.perPage) : 25;
  const sortCol = raw?.sort?.col && colSet.has(raw.sort.col) ? raw.sort.col : DEFAULT_JOURNAL_SORT.col;
  const sortDir = raw?.sort?.dir === 'asc' ? 'asc' : 'desc';
  const hidden = Array.isArray(raw?.hidden)
    ? [...new Set(raw.hidden.filter((id) => colSet.has(id)))]
    : [...defaultHidden];
  // Never leave zero visible columns if saved data hid everything
  if (hidden.length >= colSet.size) hidden.length = 0;
  const range = {
    from: typeof raw?.range?.from === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.range.from) ? raw.range.from : null,
    to: typeof raw?.range?.to === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.range.to) ? raw.range.to : null,
  };
  return {
    view,
    perPage,
    sort: { col: sortCol, dir: sortDir },
    hidden,
    filters: normalizeFilters(raw?.filters),
    range,
  };
}

export function journalViewsEqual(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}
