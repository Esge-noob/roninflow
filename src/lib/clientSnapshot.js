// Browser-side HTML snapshot builder when no RoninFlow server is reachable (e.g. browser-only / static hosting).
// Mirrors share.js sanitization and embeds IndexedDB screenshots into one self-contained view-only HTML file.
import { imageBlob } from './imageStore';

const TOP = ['version', 'trades', 'accounts', 'strategies', 'diary', 'reviews', 'coachReviews', 'tags', 'settings'];
const TRADE = ['id', 'accountId', 'symbol', 'direction', 'entry', 'exit', 'qty', 'entryPrice', 'exitPrice', 'fees', 'pnl', 'manualPnl', 'tags', 'strategyId', 'notes', 'rating', 'reviewed', 'screenshots', 'blockers', 'fills'];
const ACCOUNT = ['initial', 'profitTarget', 'maxDrawdown', 'ddType', 'ddLock', 'dailyLossLimit', 'market', 'phase', 'plan', 'status', 'createdAt'];
const SETTINGS = ['acctLimits', 'chartColors', 'currency', 'dashLayouts', 'dashboards', 'dashboardWidgets', 'dashView', 'diaryChart', 'ecView', 'execTf', 'hideBreached', 'journalView', 'playbook', 'privacy', 'reviewChart', 'risk', 'riskProfiles', 'theme', 'migrations', 'timeZone', 'homeTimeZone'];
const FILL = ['time', 'price', 'qty', 'side', 'type'];

const pick = (o, keys) => { const out = {}; for (const k of keys) if (o && o[k] !== undefined) out[k] = o[k]; return out; };
const clone = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
const addDays = (key, n) => { const d = new Date(`${key}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const scriptSafe = (json) => json.replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
const get = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(`Couldn’t load ${url}`); return r.text(); };

function periodStart(key) {
  const [, id = ''] = String(key).split(':');
  let m;
  if (id.match(/^(\d{4})-(\d{2})-(\d{2})$/)) return id;
  if ((m = id.match(/^(\d{4})-Q([1-4])$/))) return `${m[1]}-${String((m[2] - 1) * 3 + 1).padStart(2, '0')}-01`;
  if (id.match(/^(\d{4})-(\d{2})$/)) return `${id}-01`;
  if (id.match(/^(\d{4})$/)) return `${id}-01-01`;
  return null;
}

function sanitizeClientState(state, scope = { kind: 'all' }, opts = {}) {
  const s = state || {};
  const alias = new Map((s.accounts || []).map((a, i) => [a.id, `Account ${i + 1}`]));
  const mapId = (id) => alias.get(id) || (id === 'all' ? 'all' : 'Account');
  const out = {};
  for (const k of TOP) if (s[k] !== undefined) out[k] = clone(s[k]);
  out.accounts = (s.accounts || []).map((a) => ({ ...pick(a, ACCOUNT), id: alias.get(a.id), name: alias.get(a.id) }));
  out.trades = (s.trades || []).map((t) => ({ ...pick(t, TRADE), accountId: mapId(t.accountId), fills: Array.isArray(t.fills) ? t.fills.map((f) => pick(f, FILL)) : undefined }));
  const st = s.settings || {};
  out.settings = {
    ...pick(clone(st), SETTINGS),
    account: st.account && st.account !== 'all' ? mapId(st.account) : 'all',
    riskByAccount: st.riskByAccount ? Object.fromEntries(Object.entries(st.riskByAccount).filter(([id]) => alias.has(id)).map(([id, v]) => [alias.get(id), clone(v)])) : undefined,
    setupDone: true,
    privacy: !!(opts.hideMoney || st.privacy),
  };
  out.user = { name: s.user?.name ? String(s.user.name).split(/\s+/)[0] : '' };
  out.payouts = [];
  if (scope.kind === 'page' && scope.from && scope.to) {
    const lo = scope.from, hi = scope.to, tlo = addDays(lo, -1), thi = addDays(hi, 1);
    const day = (iso) => String(iso || '').slice(0, 10);
    out.trades = out.trades.filter((t) => day(t.entry) >= tlo && day(t.entry) <= thi);
    out.diary = Object.fromEntries(Object.entries(out.diary || {}).filter(([d]) => d >= lo && d <= hi));
    const inPeriod = ([k]) => { const p = periodStart(k); return p && p >= lo && p <= hi; };
    out.reviews = Object.fromEntries(Object.entries(out.reviews || {}).filter(inPeriod));
    out.coachReviews = Object.fromEntries(Object.entries(out.coachReviews || {}).filter(inPeriod));
  }
  return out;
}

const blobToDataUrl = (blob) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(r.result);
  r.onerror = () => reject(r.error);
  r.readAsDataURL(blob);
});

async function embedBrowserImages(data, budget = 40e6) {
  const ids = new Set(JSON.stringify(data).match(/img_[a-z0-9_]{4,60}/gi) || []);
  const out = {};
  let used = 0;
  for (const id of ids) {
    const blob = await imageBlob(id).catch(() => null);
    if (!blob || used + blob.size > budget) continue;
    try {
      const url = await blobToDataUrl(blob);
      used += blob.size;
      out[id] = url;
    } catch { /* skip unreadable blob */ }
  }
  return out;
}

export async function clientSnapshot(state, scope, label, hideMoney) {
  const data = sanitizeClientState(state, scope, { hideMoney: !!hideMoney });
  const base = import.meta.env.BASE_URL || '/';
  let html = await get(base);
  html = html.replace(/\s*<link rel="(icon|manifest|apple-touch-icon|modulepreload)"[^>]*>/g, '');
  const sm = html.match(/<script type="module"[^>]*src="([^"]+\.js)"[^>]*><\/script>/);
  if (!sm || /\/src\/main\.jsx/.test(sm[1])) {
    throw new Error('Snapshot needs a built bundle or local server — use Export backup (.json) from the user menu instead.');
  }
  for (const m of [...html.matchAll(/<link rel="stylesheet"[^>]*href="([^"]+\.css)"[^>]*>/g)]) {
    const css = await get(new URL(m[1], location.href).href);
    html = html.replace(m[0], () => `<style>${css}</style>`);
  }
  const code = (await get(new URL(sm[1], location.href).href)).replace(/<\/script/gi, '<\\/script');
  const images = await embedBrowserImages(data);
  const by = state?.user?.name;
  const meta = {
    scope,
    label: String(label || '').slice(0, 80),
    hideMoney: !!hideMoney,
    createdAt: new Date().toISOString(),
    snapshot: true,
    sharedBy: by ? String(by).split(/\s+/)[0] : '',
    images,
    charts: {},
    chartLib: null,
    ticks: {},
  };
  const boot = `<script>window.__RF_SNAPSHOT__=${scriptSafe(JSON.stringify({ meta, state: data }))};</script>\n<script type="module">${code}</script>`;
  html = html.replace(sm[0], () => boot);
  html = html.replace(/<title>[^<]*<\/title>/, () => `<title>${String(label || 'Journal').replace(/[<>&]/g, '')} · RoninFlow (view only)</title>`);
  const name = `roninflow-${(scope.kind === 'page' ? label || 'page' : 'journal').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${new Date().toISOString().slice(0, 10)}.html`;
  return { html, name };
}
