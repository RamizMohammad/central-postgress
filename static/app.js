/* central-postgres admin panel — no build step, no dependencies. */
'use strict';

// ============================================================ tiny DOM helpers
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === 'value') el.value = v;
      else if (k === 'checked') el.checked = !!v;
      else if (k === 'selected') el.selected = !!v;
      else if (k === 'disabled') el.disabled = !!v;
      else if (k === 'html') el.innerHTML = v; // only ever used with trusted constants (icons)
      else el.setAttribute(k, v === true ? '' : v);
    }
  }
  append(el, kids);
  return el;
}
function append(el, kids) {
  for (const k of kids.flat(Infinity)) {
    if (k == null || k === false || k === true) continue;
    el.appendChild(k instanceof Node ? k : document.createTextNode(String(k)));
  }
  return el;
}
function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }

const ICONS = {
  db: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M17 14c2.3 0 4 1.5 4.6 4.5"/>',
  sql: '<path d="M8 9l-4 3 4 3"/><path d="M16 9l4 3-4 3"/><path d="M13.5 6l-3 12"/>',
  table: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M9 10v10"/>',
  view: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16v4z"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  archive: '<rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8M10 12h4"/>',
  upload: '<path d="M12 20V9M7 14l5-5 5 5M5 4h14"/>',
  filter: '<path d="M3 5h18l-7 8v6l-4 2v-8z"/>',
  play: '<path d="M7 4l13 8-13 8z"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  logout: '<path d="M15 4h4v16h-4"/><path d="M10 8l-4 4 4 4M6 12h11"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5M12 8v4l3 2"/>',
  file: '<path d="M6 3h8l5 5v13H6z"/><path d="M14 3v5h5"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>',
  monitor: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
  plug: '<path d="M9 3v5M15 3v5"/><path d="M6 8h12v3a6 6 0 0 1-12 0z"/><path d="M12 17v4"/>',
  server: '<rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 7.5h.01M7 16.5h.01"/>',
  layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
  activity: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
  gauge: '<path d="M4 18a9 9 0 1 1 16 0"/><path d="M12 13l4-4"/>',
  hdd: '<path d="M3 13l3-8h12l3 8v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M3 13h18M7 16h.01"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>',
  chevron: '<path d="M9 6l6 6-6 6"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  terminal: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l3 3-3 3M13 15h4"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  folder: '<path d="M3 6a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  book: '<path d="M4 4h6a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4z"/><path d="M20 4h-6a3 3 0 0 0-3 3"/><path d="M20 4v14h-7"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  dashboard: '<rect x="3" y="3" width="8" height="10" rx="1.5"/><rect x="13" y="3" width="8" height="6" rx="1.5"/><rect x="13" y="11" width="8" height="10" rx="1.5"/><rect x="3" y="15" width="8" height="6" rx="1.5"/>',
  chevronDown: '<path d="M6 9l6 6 6-6"/>',
  bookmark: '<path d="M6 3h12v18l-6-4-6 4z"/>',
  dot: '<circle cx="12" cy="12" r="3"/>',
  share: '<rect x="3" y="3" width="7" height="6" rx="1.5"/><rect x="14" y="15" width="7" height="6" rx="1.5"/><rect x="14" y="3" width="7" height="6" rx="1.5"/><path d="M10 6h4M6.5 9v6a3 3 0 0 0 3 3H14"/>',
  minus: '<path d="M5 12h14"/>',
};
const GOOGLE_G = '<svg width="18" height="18" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.5z"/></svg>';
function icon(name, size) {
  const s = size || 16;
  return h('span', {
    style: { display: 'inline-flex' },
    html: `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ''}</svg>`,
  });
}
// white database mark for the blue tile (.logo); SIZE is replaced by the caller
const LOGO_MARK = '<svg width="SIZE" height="SIZE" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5.5" rx="7.5" ry="3"/><path d="M4.5 5.5v13c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3v-13"/><path d="M4.5 12c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3"/></svg>';
const LOGO = '<svg width="28" height="28" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#2f62ea"/><ellipse cx="16" cy="10" rx="8" ry="3.2" fill="white"/><path d="M8 10v12c0 1.8 3.6 3.2 8 3.2s8-1.4 8-3.2V10" fill="none" stroke="white" stroke-width="2.2"/><path d="M8 16c0 1.8 3.6 3.2 8 3.2s8-1.4 8-3.2" fill="none" stroke="white" stroke-width="2.2"/></svg>';

function btn(label, onClick, opts = {}) {
  return h('button', {
    type: opts.type || 'button',
    class: 'btn ' + (opts.class || ''),
    onclick: onClick,
    title: opts.title,
    disabled: opts.disabled,
  }, opts.icon ? icon(opts.icon) : null, label);
}

// ============================================================ formatting
const nf = new Intl.NumberFormat();
function fmtNum(n) { return n == null ? '—' : nf.format(n); }
function fmtBytes(b) {
  if (b == null) return '—';
  const u = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0; let v = Number(b);
  while (v >= 1024 && i < u.length - 1) { v /= 1024; i++; }
  return (i === 0 ? v : v.toFixed(v < 10 ? 1 : 0)) + ' ' + u[i];
}
function until(ms) {
  const s = Math.max(0, (ms - Date.now()) / 1000);
  if (s < 3600) return Math.ceil(s / 60) + 'm';
  return Math.floor(s / 3600) + 'h ' + Math.floor((s % 3600) / 60) + 'm';
}
function shortNum(n) {
  if (n == null) return '';
  if (n < 1000) return String(n);
  if (n < 1e6) return (n / 1e3).toFixed(n < 1e4 ? 1 : 0) + 'k';
  if (n < 1e9) return (n / 1e6).toFixed(n < 1e7 ? 1 : 0) + 'M';
  return (n / 1e9).toFixed(1) + 'B';
}
function since(iso) {
  if (!iso) return '—';
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return Math.floor(s) + 's';
  if (s < 3600) return Math.floor(s / 60) + 'm';
  if (s < 86400) return Math.floor(s / 3600) + 'h ' + Math.floor((s % 3600) / 60) + 'm';
  return Math.floor(s / 86400) + 'd ' + Math.floor((s % 86400) / 3600) + 'h';
}
const enc = encodeURIComponent;

// ============================================================ storage (best-effort)
const store = {
  get(k, d) { try { const v = localStorage.getItem('cp:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('cp:' + k, JSON.stringify(v)); } catch { /* ignore */ } },
};

// ============================================================ API
class ApiError extends Error {
  constructor(status, body) {
    let msg = (body && (typeof body.detail === 'string' ? body.detail : JSON.stringify(body.detail))) || `HTTP ${status}`;
    super(msg);
    this.status = status;
    this.body = body || {};
  }
  get full() {
    const b = this.body;
    return [this.message, b.pg_detail && ('Detail: ' + b.pg_detail), b.pg_hint && ('Hint: ' + b.pg_hint)].filter(Boolean).join('\n');
  }
}
let inflight = 0;
let busyTimer = null;
function busy(delta) {
  inflight = Math.max(0, inflight + delta);
  if (inflight && !busyTimer) busyTimer = setTimeout(() => document.body.classList.add('busy'), 120);
  if (!inflight) { clearTimeout(busyTimer); busyTimer = null; document.body.classList.remove('busy'); }
}
async function api(method, path, body, opts2 = {}) {
  const quiet = path.startsWith('/api/backup/jobs/'); // polled every second; no progress bar
  if (!quiet) busy(1);
  try { return await apiCall(method, path, body, opts2); } finally { if (!quiet) busy(-1); }
}
async function apiCall(method, path, body, { raw = false } = {}) {
  const opts = { method, headers: { 'X-CP-Client': 'panel' }, credentials: 'same-origin' };
  if (body instanceof FormData) opts.body = body;
  else if (body !== undefined) { opts.body = JSON.stringify(body); opts.headers['Content-Type'] = 'application/json'; }
  const res = await fetch(path, opts);
  if (raw) return res;
  let data = null;
  const text = await res.text();
  try { data = text ? JSON.parse(text) : null; } catch { data = { detail: text }; }
  if (res.status === 401 && !path.startsWith('/api/auth/')) {
    state.user = null;
    renderLogin('Your session ended. Please sign in again.');
    throw new ApiError(401, data);
  }
  if (!res.ok) {
    if (Array.isArray(data && data.detail)) data.detail = data.detail.map(d => `${(d.loc || []).slice(1).join('.')}: ${d.msg}`).join('\n');
    throw new ApiError(res.status, data);
  }
  return data;
}
const GET = (p) => api('GET', p);
const POST = (p, b) => api('POST', p, b ?? {});
const PATCH = (p, b) => api('PATCH', p, b ?? {});
const DEL = (p, b) => api('DELETE', p, b);
function qs(obj) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(obj)) if (v != null && v !== '') p.set(k, v);
  const s = p.toString();
  return s ? '?' + s : '';
}
function download(url) {
  const a = h('a', { href: url, download: '' });
  document.body.appendChild(a); a.click(); a.remove();
}

// ============================================================ toasts & modals
function toast(msg, type = 'ok', title) {
  const el = h('div', { class: 'toast ' + (type === 'error' ? 'error' : '') }, h('span', { class: 'ti' }, icon(type === 'error' ? 'alert' : 'check')),
    h('div', null, title ? h('div', { class: 't' }, title) : null, msg));
  document.getElementById('toasts').appendChild(el);
  const all = document.querySelectorAll('#toasts .toast');
  if (all.length > 4) all[0].remove();
  setTimeout(() => el.remove(), type === 'error' ? 9000 : 2600);
}
function toastErr(e, title = 'Something went wrong') {
  if (e && e.status === 401) return;
  toast(e instanceof ApiError ? e.full : String(e && e.message || e), 'error', title);
}

/**
 * modal({ title, body, size, actions: [{label, primary, danger, left, onClick: async () => result|false }] })
 * Returns a promise resolving to the onClick result (or null when dismissed).
 * If onClick returns false (or throws), the modal stays open.
 */
function modal({ title, body, size = '', actions = [], dismissable = true, drawer = false }) {
  let closeFn = null;
  const p = new Promise((resolve) => {
    const prevFocus = document.activeElement;
    const close = (val) => { overlay.remove(); document.removeEventListener('keydown', onKey); resolve(val); prevFocus && prevFocus.focus && prevFocus.focus(); };
    const onKey = (e) => {
      if (e.key === 'Escape' && dismissable) close(null);
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { const p = foot.querySelector('.btn.primary'); p && p.click(); }
    };
    const foot = h('div', { class: 'modal-foot' });
    for (const a of actions) {
      const b = h('button', { type: 'button', class: 'btn ' + (a.primary ? 'primary ' : '') + (a.danger ? 'danger solid ' : '') + (a.left ? 'left ' : '') }, a.label);
      b.addEventListener('click', async () => {
        if (!a.onClick) return close(null);
        b.disabled = true;
        try {
          const r = await a.onClick();
          if (r !== false) close(r === undefined ? true : r);
        } catch (e) { toastErr(e); } finally { b.disabled = false; }
      });
      foot.appendChild(b);
    }
    const m = h('div', { class: 'modal ' + size, role: 'dialog', 'aria-modal': 'true' },
      h('div', { class: 'modal-head' }, h('h2', null, title), h('button', { class: 'btn ghost icon', onclick: () => close(null), 'aria-label': 'Close' }, icon('x'))),
      h('div', { class: 'modal-body' }, body),
      actions.length ? foot : null);
    const overlay = h('div', { class: 'overlay' + (drawer ? ' drawer' : ''), onmousedown: (e) => { if (e.target === overlay && dismissable) close(null); } }, m);
    document.body.appendChild(overlay);
    document.addEventListener('keydown', onKey);
    closeFn = close;
    const first = m.querySelector('input:not([type=checkbox]), textarea, select');
    if (first) setTimeout(() => first.focus(), 20);
  });
  p.close = (v = null) => closeFn && closeFn(v);
  return p;
}
function confirmDanger({ title, message, confirmLabel = 'Delete', typeToConfirm = null, extra = null }) {
  const input = typeToConfirm ? h('input', { class: 'input mono', placeholder: typeToConfirm, autocomplete: 'off' }) : null;
  return modal({
    title,
    body: [h('p', { style: { margin: 0 } }, message),
      extra,
      typeToConfirm ? h('label', { class: 'field' }, h('span', null, 'Type ', h('code', null, typeToConfirm), ' to confirm'), input) : null],
    actions: [
      { label: 'Cancel' },
      {
        label: confirmLabel, danger: true, onClick: () => {
          if (typeToConfirm && input.value !== typeToConfirm) { toast('The name does not match', 'error'); return false; }
          return true;
        },
      },
    ],
  });
}
function field(label, input, hint) {
  return h('label', { class: 'field' }, h('span', null, label, hint ? h('span', { class: 'hint' }, ' — ' + hint) : null), input);
}
function checkbox(label, checked = false, attrs = {}) {
  const input = h('input', Object.assign({ type: 'checkbox', checked }, attrs));
  const el = h('label', { class: 'check' }, input, label);
  el.input = input;
  return el;
}
function select(options, value, attrs = {}) {
  return h('select', Object.assign({ class: 'input' }, attrs),
    options.map(o => {
      const [v, l] = Array.isArray(o) ? o : [o, o];
      return h('option', { value: v, selected: v === value }, l);
    }));
}
function copyText(text) {
  const done = () => toast('Copied to clipboard');
  if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text).then(done, () => fallback());
  fallback();
  function fallback() {
    const t = h('textarea', { style: { position: 'fixed', opacity: '0' } }); t.value = text;
    document.body.appendChild(t); t.select();
    try { document.execCommand('copy'); done(); } catch { toast('Copy failed', 'error'); }
    t.remove();
  }
}
function secretBox(value) {
  const input = h('input', { class: 'input', value, readonly: true, onfocus: (e) => e.target.select() });
  return h('div', { class: 'secret' }, input, btn('Copy', () => copyText(value), { icon: 'copy' }));
}

// ============================================================ state & routing
const state = {
  user: null,
  me: null,
  authCfg: null,
  serverVersion: null,
  dbs: [],
  db: null,
  schema: store.get('schema', 'public'),
  schemas: [],
  tables: [],
  tableFilter: '',
  grids: {},
  defaultDb: null,
  instance: null,     // { name, version, settings, first_run }
  publicInfo: null,   // what the log-in page shows
  about: null,        // version + latest release (update pill)
  conn: null,         // non-secret connection facts
};
let renderSeq = 0;
const IS_MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

function parseRoute() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  if (!parts.length || parts[0] === 'overview') return { page: 'overview' };
  if (parts[0] === 'databases') return { page: 'databases' };
  if (parts[0] === 'roles') return { page: 'roles' };
  if (parts[0] === 'keys') return { page: 'keys' };
  if (parts[0] === 'backups') return { page: 'backups' };
  if (parts[0] === 'connect') return { page: 'connect' };
  if (parts[0] === 'activity') return { page: 'activity' };
  if (parts[0] === 'settings') return { page: 'settings', tab: parts[1] || 'general' };
  if (parts[0] === 'setup') return { page: 'setup' };
  if (parts[0] === 'redis') {
    if (parts[1] === 'p' && parts[2]) return { page: 'redisProject', project: parts[2], tab: parts[3] || 'browser' };
    return { page: 'redis' };
  }
  if (parts[0] === 'db' && parts[1]) {
    const db = parts[1];
    if (parts[2] === 'sql') return { page: 'sql', db };
    if (parts[2] === 'access') return { page: 'access', db };
    if (parts[2] === 'diagram') return { page: 'diagram', db, schema: parts[3] || null };
    if (parts[2] === 't' && parts[3] && parts[4]) return { page: 'table', db, schema: parts[3], table: parts[4], tab: parts[5] || 'data' };
    return { page: 'db', db };
  }
  return { page: 'overview' };
}
const link = {
  overview: () => '#/overview',
  databases: () => '#/databases',
  roles: () => '#/roles',
  keys: () => '#/keys',
  backups: () => '#/backups',
  connect: () => '#/connect',
  activity: () => '#/activity',
  settings: (tab = 'general') => `#/settings/${tab}`,
  redis: () => '#/redis',
  redisProject: (id, tab = 'browser') => `#/redis/p/${enc(id)}/${tab}`,
  db: (db) => `#/db/${enc(db)}`,
  sql: (db) => `#/db/${enc(db)}/sql`,
  access: (db) => `#/db/${enc(db)}/access`,
  diagram: (db, schema) => `#/db/${enc(db)}/diagram` + (schema ? '/' + enc(schema) : ''),
  table: (db, s, t, tab = 'data') => `#/db/${enc(db)}/t/${enc(s)}/${enc(t)}/${tab}`,
};
function go(hash) { if (location.hash === hash) route(); else location.hash = hash; }
window.addEventListener('hashchange', () => route());

// ============================================================ theme
const THEMES = { auto: ['monitor', 'System theme'], light: ['sun', 'Light theme'], dark: ['moon', 'Dark theme'] };
function applyTheme(t) {
  if (t === 'light' || t === 'dark') document.documentElement.setAttribute('data-theme', t);
  else document.documentElement.removeAttribute('data-theme');
  store.set('theme', t);
}
function themeButton() {
  const b = h('button', { type: 'button', class: 'btn ghost icon' });
  const current = () => store.get('theme', null) || (state.instance && state.instance.settings && state.instance.settings.default_theme) || (state.publicInfo && state.publicInfo.default_theme) || 'auto';
  const paint = () => {
    const t = current();
    clear(b).appendChild(icon(THEMES[t][0]));
    b.title = THEMES[t][1] + ' (click to change)';
    b.setAttribute('aria-label', b.title);
  };
  b.addEventListener('click', () => {
    const order = ['auto', 'light', 'dark'];
    applyTheme(order[(order.indexOf(current()) + 1) % 3]);
    paint();
  });
  paint();
  return b;
}

// ============================================================ login
function instanceName() { return (state.instance && state.instance.name) || 'Central Postgres'; }
function versionLabel() { return state.instance && state.instance.version ? 'v' + state.instance.version : ''; }
function logoMark(size = 17) { return h('span', { class: 'logo', html: LOGO_MARK.replace(/SIZE/g, size) }); }

async function renderLogin(message) {
  $shell = null;
  stopPolling();
  const params = new URLSearchParams(location.search);
  if (params.get('auth_error')) {
    message = params.get('auth_error');
    history.replaceState(null, '', location.pathname + location.hash);
  }
  let cfg = state.authCfg;
  if (!cfg) {
    try { cfg = state.authCfg = await api('GET', '/api/auth/config'); } catch { cfg = { password: true, google: false }; }
  }
  if (!state.publicInfo) {
    try { state.publicInfo = await api('GET', '/api/instance/public'); } catch { state.publicInfo = { name: 'Central Postgres', version: '' }; }
    applyDefaultTheme(state.publicInfo.default_theme);
  }
  const info = state.publicInfo;
  clear($app);
  const err = h('div', { class: 'err', role: 'alert' }, message || '');
  let first = null;
  let form = null;
  if (cfg.password) {
    const user = h('input', { class: 'input', name: 'username', autocomplete: 'username', value: store.get('lastUser', '') });
    const pass = h('input', { class: 'input', name: 'password', type: 'password', autocomplete: 'current-password', placeholder: '••••••••' });
    const submit = h('button', { class: 'btn primary block', type: 'submit' }, 'Log in');
    form = h('form', {
      onsubmit: async (e) => {
        e.preventDefault();
        submit.disabled = true; err.textContent = '';
        try {
          await api('POST', '/api/auth/login', { username: user.value, password: pass.value });
          store.set('lastUser', user.value);
          await boot();
        } catch (ex) { err.textContent = ex.message; pass.select(); } finally { submit.disabled = false; }
      },
    }, field('Username', user), field('Password', pass), submit);
    first = user.value ? pass : user;
  }
  const google = cfg.google && h('a', { class: 'btn google', href: '/api/auth/google/start' }, h('span', { html: GOOGLE_G, style: { display: 'inline-flex' } }), 'Continue with Google');
  const card = h('div', { class: 'login-card' },
    h('div', { class: 'head' },
      logoMark(24),
      h('div', null, h('h1', null, 'Log in to ' + (info.name || 'Central Postgres')), h('p', null, 'Self-hosted PostgreSQL panel'))),
    h('div', { class: 'body' }, err, google, google && form && h('div', { class: 'divider' }, 'or'), form,
      !cfg.password && !cfg.google ? h('div', { class: 'callout' }, 'No sign-in method is configured. Set ADMIN_PASSWORD or Google sign-in in .env.') : null));
  $app.appendChild(h('div', { class: 'login' }, card,
    h('div', { class: 'login-under' }, h('span', null, `Central Postgres${info.version ? ' v' + info.version : ''} · self-hosted`), h('span', null, '·'), h('span', { class: 'mono' }, location.host))));
  if (first) setTimeout(() => first.focus(), 20);
}

// ============================================================ shell
const $app = document.getElementById('app');
let $sidebar, $main, $shell, $content, $crumbs, $topExtras;

function renderShell() {
  clear($app);
  sidebarSig = '';
  $sidebar = h('aside', { class: 'sidebar' });
  $crumbs = h('nav', { class: 'crumbs', 'aria-label': 'Breadcrumb' });
  $content = h('div', { class: 'content' });
  $topExtras = {
    health: h('span', { class: 'pill health', title: 'Database connection' }, h('span', { class: 'dot idle' }), 'Checking…'),
    update: h('a', { class: 'pill update', href: link.settings('about'), style: { display: 'none' } }, icon('upload', 14), 'Update available'),
    bell: h('button', { type: 'button', class: 'btn ghost icon icon-btn', title: 'Notifications', 'aria-label': 'Notifications', onclick: (e) => openNotifications(e.currentTarget) }, icon('bell')),
    user: h('button', { type: 'button', class: 'user-btn', onclick: (e) => openUserMenu(e.currentTarget) }),
  };
  paintUserButton();
  const topbar = h('header', { class: 'topbar' },
    btn('', () => $shell.classList.toggle('nav-open'), { class: 'ghost icon menu-btn', icon: 'menu', title: 'Menu' }),
    $crumbs,
    h('div', { class: 'spacer' }),
    h('button', { type: 'button', class: 'search-btn', onclick: () => openPalette() }, icon('search', 15), h('span', { class: 'lbl' }, 'Search tables, pages…'), h('kbd', null, IS_MAC ? '⌘K' : 'Ctrl K')),
    $topExtras.health,
    $topExtras.update,
    themeButton(),
    $topExtras.bell,
    $topExtras.user);
  $main = h('main', { class: 'main' }, topbar, $content);
  $shell = h('div', { class: 'shell', onclick: (e) => { if (e.target === $shell) $shell.classList.remove('nav-open'); } }, $sidebar, $main);
  $app.appendChild($shell);
  paintUpdatePill();
}

function paintUserButton() {
  if (!$topExtras) return;
  const me = state.me || { user: state.user };
  const who = me.name && me.name !== me.user ? me.name : me.user;
  clear($topExtras.user);
  append($topExtras.user, [h('span', { class: 'avatar' }, initials(who)), h('span', { class: 'who' }, who), icon('chevronDown', 14)]);
  $topExtras.user.title = me.user || '';
}

function paintHealth(ok, text) {
  if (!$topExtras) return;
  const el = $topExtras.health;
  clear(el);
  append(el, [h('span', { class: 'dot ' + (ok === true ? '' : ok === false ? 'danger' : 'idle') }), text]);
}

function paintUpdatePill() {
  if (!$topExtras) return;
  const l = state.about && state.about.latest;
  const show = l && l.status === 'update';
  $topExtras.update.style.display = show ? '' : 'none';
  if (show) {
    clear($topExtras.update);
    append($topExtras.update, [icon('upload', 14), 'Update available · v' + l.latest]);
  }
}

// small positioned menu under a top-bar button
function dropdown(anchor, content, { width } = {}) {
  closeDropdown();
  const r = anchor.getBoundingClientRect();
  const el = h('div', { class: 'dropdown', role: 'menu' }, content);
  if (width) el.style.width = width + 'px';
  document.body.appendChild(el);
  const w = el.offsetWidth;
  el.style.top = (r.bottom + 6) + 'px';
  el.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, r.right - w)) + 'px';
  const off = (e) => { if (!el.contains(e.target) && !anchor.contains(e.target)) closeDropdown(); };
  const esc = (e) => { if (e.key === 'Escape') closeDropdown(); };
  setTimeout(() => { document.addEventListener('mousedown', off); document.addEventListener('keydown', esc); }, 0);
  el._cleanup = () => { document.removeEventListener('mousedown', off); document.removeEventListener('keydown', esc); };
  window.addEventListener('hashchange', closeDropdown, { once: true });
  return el;
}
function closeDropdown() {
  document.querySelectorAll('.dropdown').forEach((d) => { d._cleanup && d._cleanup(); d.remove(); });
}

function openUserMenu(anchor) {
  if (document.querySelector('.dropdown.user-menu')) return closeDropdown();
  const me = state.me || { user: state.user };
  const item = (ic, label, fn) => h('button', { type: 'button', class: 'dd-item', onclick: () => { closeDropdown(); fn(); } }, icon(ic, 15), label);
  const el = dropdown(anchor, [
    h('div', { class: 'dd-head' }, h('span', { class: 'avatar' }, initials(me.name || me.user)),
      h('div', null, h('b', null, me.name || me.user), h('small', null, me.method === 'google' ? 'Google · ' + me.user : me.method === 'api-key' ? 'Admin API key' : 'Password sign-in'))),
    h('div', { style: { padding: '4px 0' } },
      item('settings', 'Settings', () => go(link.settings('general'))),
      item('history', 'Activity log', () => go(link.activity())),
      item('book', 'API reference', () => window.open('/api/docs', '_blank', 'noopener')),
      h('div', { class: 'dd-sep' }),
      item('logout', 'Log out', logout)),
    h('div', { class: 'dd-foot' }, h('span', { class: 'faint' }, 'Central Postgres ' + versionLabel()), h('span', { class: 'faint mono' }, location.host)),
  ], { width: 260 });
  el.classList.add('user-menu');
}

// ---------- notifications: recent changes by others, failed sign-ins, finished backup jobs
const CAT_ICON = { auth: 'lock', database: 'db', schema: 'table', data: 'edit', role: 'users', key: 'key', backup: 'archive', sql: 'terminal', connection: 'plug', redis: 'layers', settings: 'settings', other: 'activity' };
function isNotable(a) {
  const me = state.me && state.me.user;
  return !a.ok || a.actor !== me;
}
async function pollNotifications() {
  if (!state.user || !$topExtras) return;
  try {
    const seen = store.get('notifSeen', 0);
    const rows = await apiCall('GET', '/api/activity' + qs({ limit: 50, since: seen || null }));
    const n = rows.filter(isNotable).length;
    const b = $topExtras.bell;
    const old = b.querySelector('.badge-n');
    if (old) old.remove();
    if (n) b.appendChild(h('span', { class: 'badge-n' }, n > 9 ? '9+' : String(n)));
  } catch { /* the bell just stays quiet */ }
}
async function openNotifications(anchor) {
  if (document.querySelector('.dropdown.notifs')) return closeDropdown();
  const list = h('div', { class: 'notif-list' }, loadingView());
  const el = dropdown(anchor, [
    h('div', { class: 'dd-head' }, h('b', { style: { flex: 1 } }, 'Notifications'), h('span', { class: 'faint small' }, 'Changes by others, failures and backup jobs')),
    list,
    h('div', { class: 'dd-foot' }, h('a', { href: link.activity(), onclick: closeDropdown }, 'Open activity log'), h('span', { class: 'faint' }, 'Kept ' + ((state.activityFacets && state.activityFacets.retention_days) || 180) + ' days')),
  ], { width: 400 });
  el.classList.add('notifs');
  try {
    const seen = store.get('notifSeen', 0);
    const rows = (await GET('/api/activity?limit=60')).filter(isNotable).slice(0, 20);
    clear(list);
    if (!rows.length) list.appendChild(h('div', { class: 'loading' }, 'Nothing new. Changes made by others, failed sign-ins and backup jobs show up here.'));
    for (const a of rows) {
      list.appendChild(h('div', { class: 'notif' + (a.id > seen ? ' new' : '') },
        h('span', { class: 'ic' + (a.ok ? '' : ' bad') }, icon(a.ok ? (CAT_ICON[a.category] || 'activity') : 'alert', 14)),
        h('div', { style: { minWidth: 0 } },
          h('div', null, h('b', null, a.action), a.target ? [' ', h('span', { class: 'tgt' }, a.target)] : null),
          a.detail && h('div', { class: 'meta' }, a.detail),
          h('div', { class: 'meta' }, a.actor + ' · ' + since(a.at) + ' ago' + (a.database ? ' · ' + a.database : '')))));
    }
    const top = rows.length ? rows[0].id : 0;
    const all = await GET('/api/activity?limit=1');
    store.set('notifSeen', Math.max(top, all.length ? all[0].id : 0, seen));
    const badge = $topExtras.bell.querySelector('.badge-n');
    if (badge) badge.remove();
  } catch (e) {
    clear(list).appendChild(h('div', { class: 'loading' }, e.message));
  }
}

async function pollHealth() {
  if (!state.user) return;
  try {
    const res = await fetch('/healthz', { credentials: 'same-origin' });
    paintHealth(res.ok, res.ok ? 'Healthy' : 'Database down');
  } catch { paintHealth(false, 'Offline'); }
}
let pollTimer = null;
function startPolling() {
  stopPolling();
  pollHealth(); pollNotifications();
  pollTimer = setInterval(() => { if (!document.hidden) { pollHealth(); pollNotifications(); } }, 60000);
}
function stopPolling() { if (pollTimer) clearInterval(pollTimer); pollTimer = null; }

async function loadDatabases() {
  state.dbs = await GET('/api/databases');
  const def = state.dbs.find(d => d.is_default);
  state.defaultDb = def ? def.name : (state.dbs[0] && state.dbs[0].name);
  if (!state.db || !state.dbs.some(d => d.name === state.db)) state.db = store.get('db', state.defaultDb);
  if (!state.dbs.some(d => d.name === state.db)) state.db = state.defaultDb;
}
async function loadSchemaAndTables() {
  if (!state.db) return;
  try {
    state.schemas = await GET(`/api/db/${enc(state.db)}/schemas`);
  } catch (e) { state.schemas = []; state.tables = []; toastErr(e, `Cannot open database ${state.db}`); return; }
  if (!state.schemas.some(s => s.name === state.schema)) state.schema = (state.schemas[0] && state.schemas[0].name) || 'public';
  await refreshTables(false);
}
async function refreshTables(rerender = true) {
  try { state.tables = await GET(`/api/db/${enc(state.db)}/tables${qs({ schema: state.schema })}`); } catch (e) { state.tables = []; toastErr(e); }
  if (rerender) renderSidebar();
}

function initials(s) {
  const base = String(s || '?').split('@')[0].replace(/[._-]+/g, ' ').trim();
  const parts = base.split(/\s+/).filter(Boolean);
  return ((parts[0] || '?')[0] + (parts[1] ? parts[1][0] : (parts[0] || '').slice(1, 2))).toUpperCase();
}

let sidebarSig = '';
function syncSidebarActive() {
  if (!$sidebar) return;
  const r = parseRoute();
  $sidebar.querySelectorAll('.nav a[data-pages]').forEach((a) => a.classList.toggle('active', a.dataset.pages.split(',').includes(r.page)));
  $sidebar.querySelectorAll('.table-list a[data-t]').forEach((a) => {
    const name = a.dataset.t;
    a.classList.toggle('active', r.page === 'table' && r.db === state.db && r.schema === state.schema && r.table === name);
    a.setAttribute('href', link.table(state.db, state.schema, name, r.page === 'table' ? r.tab : 'data'));
  });
}

function renderSidebar() {
  if (!$sidebar) return;
  const sig = JSON.stringify([state.dbs.map(d => [d.name, d.can_connect]), state.db, state.schema,
    state.schemas.map(x => [x.name, x.tables]), state.tables.map(t => [t.name, t.kind, t.row_estimate]),
    state.serverVersion, state.conn && state.conn.host, instanceName(), versionLabel()]);
  if (sig === sidebarSig && $sidebar.firstChild) return syncSidebarActive();
  sidebarSig = sig;
  const prevScroll = ($sidebar.querySelector('.side-scroll') || {}).scrollTop || 0;
  const r = parseRoute();
  const navItem = (href, ic, label, pages, attrs = {}, tail = null) => h('a', Object.assign({ href, 'data-pages': pages || null }, attrs), icon(ic, 18), label, tail);
  const dbSel = select(state.dbs.filter(d => d.can_connect).map(d => d.name), state.db, {
    class: 'input sm', onchange: (e) => go(link.db(e.target.value)), 'aria-label': 'Database', title: 'Database',
  });
  const schemaSel = select(state.schemas.map(s => [s.name, `${s.name} (${s.tables})`]), state.schema, {
    class: 'input sm', 'aria-label': 'Schema', title: 'Schema',
    onchange: async (e) => {
      state.schema = e.target.value; store.set('schema', state.schema);
      await refreshTables();
      if (r.page === 'db') route();
    },
  });
  const listEl = h('div', { class: 'table-list' });
  const drawList = () => {
    clear(listEl);
    const f = state.tableFilter.toLowerCase();
    const items = state.tables.filter(t => !f || t.name.toLowerCase().includes(f));
    if (!items.length) listEl.appendChild(h('div', { class: 'empty' }, state.tables.length ? 'No match' : 'No tables in this schema'));
    const frag = document.createDocumentFragment();
    for (const t of items) {
      frag.appendChild(h('a', { href: link.table(state.db, state.schema, t.name, r.page === 'table' ? r.tab : 'data'), 'data-t': t.name, title: t.name },
        icon(t.kind === 'v' || t.kind === 'm' ? 'view' : 'table', 14), h('span', { class: 'nm' }, t.name),
        h('span', { class: 'count' }, t.kind === 'v' ? 'view' : (t.row_estimate ? shortNum(t.row_estimate) : ''))));
    }
    listEl.appendChild(frag);
    syncSidebarActive();
  };
  const filter = h('input', {
    class: 'input sm', placeholder: 'Filter tables', value: state.tableFilter, 'aria-label': 'Filter tables',
    oninput: (e) => { state.tableFilter = e.target.value; drawList(); },
  });
  drawList();

  const c = state.conn || {};
  const server = c.host ? `${c.public_host || c.host}:${c.public_port || c.port}` : location.host;
  clear($sidebar);
  append($sidebar, [
    h('div', { class: 'instance', title: instanceName() },
      logoMark(17),
      h('div', { class: 'nm' }, h('b', null, instanceName()),
        h('small', null, versionLabel() && h('span', { class: 'ver' }, versionLabel()), 'self-hosted'))),
    h('div', { class: 'side-scroll' },
      h('nav', { class: 'nav', 'aria-label': 'Primary' },
        navItem(link.overview(), 'dashboard', 'Overview', 'overview'),
        navItem(link.databases(), 'db', 'Databases', 'databases,db,access,table,diagram'),
        navItem(link.sql(state.db), 'terminal', 'SQL console', 'sql'),
        navItem(link.roles(), 'users', 'Roles & access', 'roles'),
        navItem(link.keys(), 'key', 'API keys', 'keys'),
        navItem(link.backups(), 'archive', 'Backups', 'backups'),
        navItem(link.activity(), 'history', 'Activity log', 'activity'),
        navItem(link.settings('general'), 'settings', 'Settings', 'settings'),
        h('div', { class: 'nav-label' }, 'More'),
        navItem(link.redis(), 'layers', 'Redis projects', 'redis,redisProject'),
        navItem(link.connect(), 'plug', 'Connection guide', 'connect'),
        navItem('/api/docs', 'book', 'API reference', null, { target: '_blank', rel: 'noopener' }, icon('external', 13))),
      h('div', { class: 'explorer' },
        h('div', { class: 'nav-label' }, 'Explorer', state.db && h('a', { href: link.db(state.db) }, 'Open database')),
        h('div', { class: 'explorer-sel' }, dbSel, schemaSel),
        h('div', { class: 'searchbox' }, icon('search', 13), filter)),
      listEl,
      state.db && h('div', { class: 'side-new' }, btn('New table', () => newTableModal(), { class: 'sm', icon: 'plus' }))),
    h('div', { class: 'side-foot', title: 'PostgreSQL server' },
      h('span', { class: 'dot ' + (state.serverVersion ? '' : 'idle') }),
      h('span', { class: 'mono' }, server),
      state.serverVersion && h('span', { class: 'ver', style: { marginLeft: 'auto' } }, 'PG ' + state.serverVersion.split('.')[0])),
  ]);
  syncSidebarActive();
  const sc = $sidebar.querySelector('.side-scroll');
  if (sc) sc.scrollTop = prevScroll;
}

async function logout() {
  try { await POST('/api/auth/logout'); } catch { /* ignore */ }
  state.user = null; state.me = null;
  renderLogin();
}

/**
 * setMain({ crumbs: [[label, href]…], title, sub, badges, actions, tabs, body, flush })
 * Non-flush pages scroll as a whole; flush pages (data grid, SQL) manage their own scroll areas.
 */
function setMain(opts) {
  if (opts.loading) return pageLoading(opts);
  const { crumbs = [], title, sub = null, badges = null, actions = [], tabs = null, body, flush = false, monoTitle = false } = opts;
  // Same page re-rendered (refresh, save, filter): keep the scroll position.
  const same = $content.dataset.key === location.hash;
  const prevTop = $content.scrollTop;
  const oldGrid = $content.querySelector('.grid-wrap');
  const gTop = oldGrid ? oldGrid.scrollTop : 0;
  const gLeft = oldGrid ? oldGrid.scrollLeft : 0;
  clear($crumbs);
  append($crumbs, [h('a', { href: link.overview() }, instanceName()), h('span', { class: 'sep' }, '/'),
    crumbs.map((c) => [h('a', { href: c[1], class: c[2] ? 'mono' : null }, c[0]), h('span', { class: 'sep' }, '/')]), h('span', { class: 'cur' + (monoTitle ? ' mono' : '') }, title)]);
  const head = h('div', { class: 'page-head' },
    h('div', { class: 'titles' }, h('h1', { class: monoTitle ? 'mono-title' : null }, title, badges), sub && h('div', { class: 'sub' }, sub)),
    actions && actions.length ? h('div', { class: 'actions' }, actions) : null);
  clear($content);
  $content.className = 'content' + (flush ? ' flush' : '');
  if (flush) append($content, [head, tabs, body]);
  else $content.appendChild(h('div', { class: 'page' }, head, tabs, body));
  $content.dataset.key = location.hash;
  if (same) {
    $content.scrollTop = prevTop;
    const g = $content.querySelector('.grid-wrap');
    if (g && oldGrid) { g.scrollTop = gTop; g.scrollLeft = gLeft; }
  } else {
    $content.scrollTop = 0;
  }
  $shell.classList.remove('nav-open');
  document.title = `${title} · ${instanceName()}`;
  return $content;
}

/**
 * Called by views before their data arrives. Instead of blanking the page, the current
 * content stays up (dimmed when it's a different page) while the top progress bar runs;
 * a spinner replaces it only if the new page takes longer than 400 ms.
 */
function pageLoading(opts) {
  const same = $content.dataset.key === location.hash;
  if (!$content.firstChild) return setMain(Object.assign({}, opts, { loading: false, body: loadingView() }));
  if (same) return $content;
  $content.classList.add('stale');
  const seq = renderSeq;
  const hash = location.hash;
  setTimeout(() => {
    if (seq === renderSeq && location.hash === hash && $content.dataset.key !== hash) {
      setMain(Object.assign({}, opts, { loading: false, body: loadingView() }));
      $content.dataset.key = '';
    }
  }, 400);
  return $content;
}
function loadingView() { return h('div', { class: 'loading' }, h('span', { class: 'spinner' }), 'Loading…'); }

async function route() {
  if (!state.user) return;
  const r = parseRoute();
  const seq = ++renderSeq;
  if (r.db && r.db !== state.db) {
    state.db = r.db; store.set('db', r.db);
    await loadSchemaAndTables();
  }
  if (r.page === 'table' && r.schema !== state.schema) {
    state.schema = r.schema; store.set('schema', r.schema);
    await refreshTables(false);
  }
  if (seq !== renderSeq) return;
  if (r.page === 'setup') { renderSetup(); return; }
  if (!$shell) { renderShell(); startPolling(); }
  renderSidebar();
  const views = { overview: viewOverview, databases: viewDatabases, roles: viewRoles, keys: viewKeys, backups: viewBackups, connect: viewConnect, redis: viewRedis, redisProject: viewRedisProject, access: viewAccess, db: viewDb, sql: viewSql, table: viewTable, activity: viewActivity, settings: viewSettings, diagram: viewDiagram };
  try {
    await views[r.page](r, seq);
  } catch (e) {
    if (seq !== renderSeq) return;
    toastErr(e);
    setMain({ title: 'Error', body: h('div', { class: 'error-box', style: { margin: 0 } }, e instanceof ApiError ? e.full : String(e)) });
  }
}

// ============================================================ command palette (⌘K)
function openPalette() {
  if (document.querySelector('.overlay.palette')) return;
  const pages = [
    ['Overview', link.overview(), 'home'], ['Databases', link.databases(), 'db'], ['SQL console', link.sql(state.db), 'terminal'],
    ['Roles & access', link.roles(), 'users'], ['API keys', link.keys(), 'key'], ['Backups & restore', link.backups(), 'archive'],
    ['Connection guide', link.connect(), 'plug'], ['Redis projects', link.redis(), 'layers'],
    ['Activity log', link.activity(), 'history'], ['Settings', link.settings('general'), 'settings'],
    ['Relationships diagram' + (state.db ? ' · ' + state.db : ''), link.diagram(state.db, state.schema), 'share'],
    ['Authentication settings', link.settings('auth'), 'lock'], ['About & updates', link.settings('about'), 'info'],
  ];
  const input = h('input', { placeholder: 'Search tables, databases and pages…', 'aria-label': 'Search', autocomplete: 'off', spellcheck: 'false' });
  const list = h('div', { class: 'palette-list' });
  let items = [];
  let active = 0;
  const overlay = h('div', { class: 'overlay palette', onmousedown: (e) => { if (e.target === overlay) close(); } },
    h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true' },
      h('div', { class: 'palette-input' }, icon('search', 18), input, h('kbd', null, 'esc')),
      list,
      h('div', { class: 'palette-foot' }, h('span', null, h('kbd', null, '↑'), ' ', h('kbd', null, '↓'), ' navigate'), h('span', null, h('kbd', null, '↵'), ' open'))));
  const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey, true); };
  const pick = (it) => { close(); if (it) go(it.href); };
  const draw = () => {
    const q = input.value.trim().toLowerCase();
    const match = (s) => !q || s.toLowerCase().includes(q);
    const groups = [
      ['Tables in ' + (state.db || '') + '.' + state.schema, state.tables.filter(t => match(t.name)).slice(0, 30).map(t => ({ label: t.name, href: link.table(state.db, state.schema, t.name), ic: t.kind === 'v' || t.kind === 'm' ? 'view' : 'table', hint: t.row_estimate ? shortNum(t.row_estimate) + ' rows' : '' }))],
      ['Databases', state.dbs.filter(d => d.can_connect && match(d.name)).map(d => ({ label: d.name, href: link.db(d.name), ic: 'db', hint: fmtBytes(d.size_bytes) }))],
      ['Redis projects', (state.redisProjects || []).filter(p => match(p.id)).map(p => ({ label: p.id, href: link.redisProject(p.id), ic: 'layers', hint: p.keys != null ? fmtNum(p.keys) + ' keys' : '' }))],
      ['Pages', pages.filter(p => match(p[0])).map(p => ({ label: p[0], href: p[1], ic: p[2], hint: '' }))],
    ];
    clear(list);
    items = [];
    for (const [g, arr] of groups) {
      if (!arr.length) continue;
      list.appendChild(h('div', { class: 'palette-group' }, g));
      for (const it of arr) {
        const i = items.length;
        it.el = h('div', { class: 'palette-item', onmousemove: () => { if (active !== i) { active = i; paint(); } }, onclick: () => pick(it) }, icon(it.ic, 15), h('span', { class: 'mono' }, it.label), it.hint && h('span', { class: 'hint' }, it.hint));
        items.push(it);
        list.appendChild(it.el);
      }
    }
    if (!items.length) list.appendChild(h('div', { class: 'loading' }, 'Nothing found'));
    active = 0; paint();
  };
  const paint = () => items.forEach((it, i) => { it.el.classList.toggle('active', i === active); if (i === active) it.el.scrollIntoView({ block: 'nearest' }); });
  const onKey = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); active = Math.min(items.length - 1, active + 1); paint(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); active = Math.max(0, active - 1); paint(); }
    else if (e.key === 'Enter') { e.preventDefault(); pick(items[active]); }
  };
  input.addEventListener('input', draw);
  document.addEventListener('keydown', onKey, true);
  document.body.appendChild(overlay);
  draw();
  setTimeout(() => input.focus(), 10);
}
document.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && state.user && $shell) { e.preventDefault(); openPalette(); }
});

// ============================================================ overview
function statCard(label, ic, value, sub, extra) {
  return h('div', { class: 'card' }, h('div', { class: 'k' }, label, icon(ic)), h('div', { class: 'v' }, value), extra, sub != null && h('div', { class: 's' }, sub));
}

async function viewOverview(r, seq) {
  setMain({ title: 'Overview', body: null, loading: true });
  const o = await GET('/api/overview');
  if (seq !== renderSeq) return;
  const s = o.server;
  const st = o.stats || {};
  const version = (s.server_version || '').split(' ')[0];
  if (state.serverVersion !== version) { state.serverVersion = version; renderSidebar(); }
  const pct = Math.min(100, Math.round((s.connections / s.max_connections) * 100));
  const hit = st.cache_hit_pct;
  const hitBadge = hit == null ? null : hit >= 99 ? h('span', { class: 'badge ok' }, 'optimal') : hit >= 90 ? h('span', { class: 'badge warn' }, 'fair') : h('span', { class: 'badge danger' }, 'low');
  const maxSize = Math.max(1, ...o.databases.map(d => d.size_bytes || 0));
  const largest = [...o.databases].sort((a, b) => (b.size_bytes || 0) - (a.size_bytes || 0)).slice(0, 8);

  const actBody = o.activity.length ? h('div', { class: 'scroll-x' }, h('table', { class: 'list' },
    h('thead', null, h('tr', null, ['PID', 'Database', 'User', 'Application', 'State', 'Client', 'Connected', 'Query', ''].map(x => h('th', null, x)))),
    h('tbody', null, o.activity.map(a => h('tr', null,
      h('td', { class: 'mono' }, a.pid), h('td', null, a.datname), h('td', null, a.usename), h('td', { class: 'muted' }, a.application_name || '—'),
      h('td', null, h('span', { class: 'badge ' + (a.state === 'active' ? 'ok' : a.state && a.state.startsWith('idle in') ? 'warn' : '') }, a.state || '—')),
      h('td', { class: 'mono muted' }, a.client_addr || 'local'), h('td', { class: 'nowrap muted' }, since(a.backend_start)),
      h('td', { class: 'mono', style: { maxWidth: '360px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, title: a.query }, a.query || ''),
      h('td', { class: 'actions' }, btn('Terminate', async () => {
        if (!await confirmDanger({ title: 'Terminate connection?', message: `This ends backend ${a.pid} (${a.usename} on ${a.datname}).`, confirmLabel: 'Terminate' })) return;
        try { await POST(`/api/connections/${a.pid}/terminate`); toast('Connection terminated'); route(); } catch (e) { toastErr(e); }
      }, { class: 'sm danger' }))))))) : h('div', { class: 'empty' }, 'No other connections right now.');

  const check = (label, sub, level, value) => h('div', null,
    h('span', { class: 'dot ' + (level === 'ok' ? '' : level) }),
    h('div', { class: 'k' }, label, h('small', null, sub)),
    h('span', { class: 'badge ' + (level === 'ok' ? 'ok' : level) }, value));
  const health = [
    check('Connection usage', `${s.connections} of ${s.max_connections} slots in use`, pct < 70 ? 'ok' : pct < 90 ? 'warn' : 'danger', pct + '%'),
    hit != null && check('Cache hit ratio', 'reads served from shared buffers (low right after a restart)', hit >= 99 ? 'ok' : hit >= 90 ? 'warn' : 'danger', hit.toFixed(1) + '%'),
    check('Idle in transaction', 'sessions holding a transaction open', st.idle_in_tx ? 'warn' : 'ok', String(st.idle_in_tx || 0)),
    check('Deadlocks', 'since statistics were last reset', st.deadlocks ? 'warn' : 'ok', fmtNum(st.deadlocks || 0)),
    check('Temp files', 'sorts and hashes spilled to disk', (st.temp_bytes || 0) > 1024 ** 3 ? 'warn' : 'ok', fmtBytes(st.temp_bytes || 0)),
  ];

  setMain({
    title: 'Overview',
    sub: h('span', null, h('span', { class: 'mono' }, 'PostgreSQL ' + version), ' · connected as ', h('strong', null, s.current_user), ' · up ', since(s.started_at)),
    badges: h('span', { class: 'badge ok' }, 'online'),
    actions: [btn('Refresh', () => route(), { icon: 'refresh' }), btn('SQL console', () => go(link.sql(state.db)), { icon: 'terminal' }), btn('New database', () => newDatabaseModal(), { class: 'primary', icon: 'plus' })],
    body: [
      h('div', { class: 'cards' },
        statCard('Server', 'server', [h('span', { class: 'dot' }), 'Healthy'], 'up ' + since(s.started_at)),
        statCard('PostgreSQL', 'layers', version, h('span', { class: 'badges' },
          s.is_superuser ? h('span', { class: 'badge warn' }, 'superuser') : h('span', { class: 'badge' }, s.current_user),
          s.can_create_db && h('span', { class: 'badge' }, 'createdb'))),
        statCard('Databases', 'db', o.databases.length, fmtBytes(o.total_size_bytes) + ' total'),
        statCard('Connections', 'activity', [String(s.connections), h('small', null, '/ ' + s.max_connections)],
          `${st.active ?? 0} active · ${st.idle_in_tx ?? 0} idle in tx · ${st.idle ?? 0} idle`,
          h('div', { class: 'bar' }, h('i', { style: { width: pct + '%', background: pct > 80 ? 'var(--danger)' : '' } }))),
        statCard('Cache hit ratio', 'gauge', [hit == null ? '—' : hit.toFixed(1) + '%', hitBadge], 'shared_buffers ' + (st.shared_buffers || '—')),
        statCard('Transactions', 'check', shortNum(st.commits || 0), `${shortNum(st.rollbacks || 0)} rollbacks · ${fmtNum(st.deadlocks || 0)} deadlocks`)),
      h('div', { class: 'cols' },
        h('div', { class: 'section' },
          h('div', { class: 'section-head' }, h('h3', null, 'Largest databases'), h('span', { class: 'count' }, o.databases.length),
            h('div', { class: 'actions' }, h('a', { href: link.databases(), class: 'small' }, 'View all →'))),
          h('div', { class: 'scroll-x' }, h('table', { class: 'list' },
            h('thead', null, h('tr', null, h('th', null, 'Database'), h('th', null, 'Owner'), h('th', null, 'Size'), h('th', { class: 'num' }, 'Conns'))),
            h('tbody', null, largest.map(d => h('tr', null,
              h('td', null, h('a', { href: link.db(d.name), class: 'name-cell mono' }, icon('db', 14), d.name)),
              h('td', { class: 'muted' }, d.owner || '—'),
              h('td', null, h('div', { class: 'size-cell' }, h('div', { class: 'bar' }, h('i', { style: { width: Math.max(1, ((d.size_bytes || 0) / maxSize) * 100) + '%' } })), h('span', null, fmtBytes(d.size_bytes)))),
              h('td', { class: 'num' }, d.connections ?? '—'))))))),
        h('div', { class: 'section' },
          h('div', { class: 'section-head' }, h('h3', null, 'Health checks')),
          h('div', { class: 'kv' }, health))),
      h('div', { class: 'section' },
        h('div', { class: 'section-head' }, h('h3', null, 'Active connections'), h('span', { class: 'count' }, o.activity.length)),
        actBody),
    ],
  });
}

// ============================================================ databases
async function viewDatabases(r, seq) {
  setMain({ title: 'Databases', body: null, loading: true });
  await loadDatabases();
  if (seq !== renderSeq) return;
  renderSidebar();
  const maxSize = Math.max(1, ...state.dbs.map(d => d.size_bytes || 0));
  const filter = h('input', { class: 'input sm', placeholder: 'Filter databases', style: { width: '220px' } });
  const tbody = h('tbody');
  const draw = () => {
    const f = filter.value.trim().toLowerCase();
    clear(tbody);
    for (const d of state.dbs.filter(x => !f || x.name.toLowerCase().includes(f))) {
      tbody.appendChild(h('tr', null,
        h('td', null, h('div', { class: 'name-cell' }, icon('db', 15),
          d.can_connect ? h('a', { href: link.db(d.name), class: 'mono' }, d.name) : h('span', { class: 'mono' }, d.name),
          d.is_default && h('span', { class: 'badge accent' }, 'default'),
          d.protected && !d.is_default && h('span', { class: 'badge' }, 'protected'),
          !d.can_connect && h('span', { class: 'badge warn' }, 'no access')),
        d.comment && h('div', { class: 'faint small', style: { paddingLeft: '23px' } }, d.comment)),
        h('td', { class: 'muted' }, d.owner),
        h('td', null, h('div', { class: 'size-cell' }, h('div', { class: 'bar' }, h('i', { style: { width: Math.max(1, ((d.size_bytes || 0) / maxSize) * 100) + '%' } })), h('span', null, fmtBytes(d.size_bytes)))),
        h('td', { class: 'num' }, d.connections),
        h('td', { class: 'muted mono small' }, d.encoding),
        h('td', { class: 'actions' },
          d.can_connect && btn('SQL', () => go(link.sql(d.name)), { class: 'sm ghost', icon: 'terminal' }),
          d.can_connect && btn('Backup', () => backupModal(d.name), { class: 'sm ghost', icon: 'download' }),
          btn('Edit', () => editDatabaseModal(d), { class: 'sm ghost', icon: 'edit' }),
          !d.protected && btn('Drop', () => dropDatabase(d), { class: 'sm danger' }))));
    }
    if (!tbody.children.length) tbody.appendChild(h('tr', null, h('td', { colspan: '6', class: 'faint', style: { textAlign: 'center', padding: '24px' } }, 'No match')));
  };
  filter.addEventListener('input', draw);
  draw();
  setMain({
    title: 'Databases',
    sub: `${state.dbs.length} databases on this server · one database and one owner role per app keeps services isolated`,
    actions: [btn('Refresh', () => route(), { icon: 'refresh' }), btn('New database', () => newDatabaseModal(), { class: 'primary', icon: 'plus' })],
    body: h('div', { class: 'section' },
      h('div', { class: 'section-head' }, h('h3', null, 'All databases'), h('span', { class: 'count' }, state.dbs.length), h('div', { class: 'actions' }, filter)),
      h('div', { class: 'scroll-x' }, h('table', { class: 'list' },
        h('thead', null, h('tr', null, h('th', null, 'Name'), h('th', null, 'Owner'), h('th', null, 'Size'), h('th', { class: 'num' }, 'Conns'), h('th', null, 'Encoding'), h('th', null, ''))),
        tbody))),
  });
}

async function newDatabaseModal() {
  let roles = [];
  try { roles = await GET('/api/roles'); } catch { /* optional */ }
  const name = h('input', { class: 'input mono', placeholder: 'my_app', autocomplete: 'off' });
  const mkUser = checkbox('Create a dedicated login user that owns this database', true);
  const uname = h('input', { class: 'input mono', placeholder: 'same as database name' });
  const upass = h('input', { class: 'input mono', placeholder: 'leave blank to generate a strong one' });
  const owner = select([['', '(me)'], ...roles.map(r => r.name)], '');
  const comment = h('input', { class: 'input', placeholder: 'optional' });
  const userBox = h('div', { class: 'grid2' }, field('User name', uname), field('Password', upass));
  const ownerBox = field('Owner', owner);
  const sync = () => { userBox.style.display = mkUser.input.checked ? '' : 'none'; ownerBox.style.display = mkUser.input.checked ? 'none' : ''; };
  mkUser.input.addEventListener('change', sync); sync();
  const res = await modal({
    title: 'New database',
    drawer: true,
    body: [field('Database name', name), mkUser, userBox, ownerBox, field('Comment', comment),
      h('div', { class: 'callout info' }, 'Tip: one database + one user per app keeps your services isolated from each other.')],
    actions: [{ label: 'Cancel' }, {
      label: 'Create database', primary: true, onClick: () => POST('/api/databases', {
        name: name.value.trim(),
        create_user: mkUser.input.checked,
        user_name: uname.value.trim() || null,
        user_password: upass.value || null,
        owner: mkUser.input.checked ? null : (owner.value || null),
        comment: comment.value || null,
      }),
    }],
  });
  if (!res) return;
  toast(`Database ${res.name} created`);
  await loadDatabases(); renderSidebar();
  if (res.connection_url) {
    await modal({
      title: 'Database ready',
      body: [
        h('p', { style: { margin: 0 } }, 'Database ', h('code', null, res.name), ' is owned by user ', h('code', null, res.user.name), '.'),
        field('Password', secretBox(res.user.password)),
        field('Connection URL', secretBox(res.connection_url), 'put this in your app\'s DATABASE_URL'),
        h('div', { class: 'callout' }, 'Copy the password now — it is not stored anywhere and will not be shown again. You can reset it later from Roles.'),
      ],
      actions: [{ label: 'Done', primary: true }],
      dismissable: false,
    });
  }
  go(link.db(res.name));
}

async function editDatabaseModal(d) {
  let roles = [];
  try { roles = await GET('/api/roles'); } catch { /* ignore */ }
  const name = h('input', { class: 'input mono', value: d.name, disabled: d.protected });
  const owner = select(roles.map(r => r.name), d.owner);
  const comment = h('input', { class: 'input', value: d.comment || '' });
  const transfer = checkbox('Also make the new owner own every table, view, sequence, function and schema in it (needed for migrations)', true);
  const res = await modal({
    title: `Edit ${d.name}`,
    drawer: true,
    body: [field('Name', name, d.protected ? 'protected' : 'renaming disconnects everyone'), field('Owner', owner), transfer, field('Comment', comment)],
    actions: [{ label: 'Cancel' }, {
      label: 'Save', primary: true, onClick: () => PATCH(`/api/databases/${enc(d.name)}`, {
        new_name: name.value.trim() !== d.name ? name.value.trim() : null,
        owner: owner.value !== d.owner ? owner.value : null,
        transfer_objects: transfer.input.checked,
        comment: comment.value !== (d.comment || '') ? comment.value : null,
      }),
    }],
  });
  if (res && res.transferred) {
    const t = res.transferred;
    toast(`${t.changed} object(s) now owned by ${t.target}` + (t.failed.length ? ` · ${t.failed.length} failed` : ''), t.failed.length ? 'error' : 'ok');
  }
  if (res) { toast('Saved'); if (state.db === d.name && res.name !== d.name) { state.db = res.name; store.set('db', res.name); } route(); }
}

async function dropDatabase(d) {
  const dropOwner = checkbox(`Also drop its owner role "${d.owner}"`, false);
  const ok = await confirmDanger({
    title: `Drop database ${d.name}?`,
    message: 'This permanently deletes the database and all its data. Active connections are terminated.',
    typeToConfirm: d.name,
    confirmLabel: 'Drop database',
    extra: d.owner !== state.user ? dropOwner : null,
  });
  if (!ok) return;
  try {
    const r = await DEL(`/api/databases/${enc(d.name)}${qs({ drop_owner: dropOwner.input.checked ? 'true' : '' })}`);
    toast(`Dropped ${d.name}` + (r.dropped_role ? ` and role ${r.dropped_role}` : '') + (r.owner_not_dropped ? `\nOwner role kept: ${r.reason}` : ''));
    if (state.db === d.name) { state.db = null; store.set('db', null); }
    await loadDatabases(); await loadSchemaAndTables(); route();
  } catch (e) { toastErr(e); }
}

function backupModal(db) {
  const fmt = select([['plain', 'Plain SQL (.sql) — readable, restore with psql'], ['custom', 'Custom (.dump) — compressed, restore with pg_restore']], 'plain');
  const schemaOnly = checkbox('Structure only (no data)');
  return modal({
    title: `Back up ${db}`,
    body: [field('Format', fmt), schemaOnly, h('p', { class: 'faint', style: { margin: 0, fontSize: '12.5px' } }, 'Runs pg_dump on the server and downloads the result. Large databases can take a while.')],
    actions: [{ label: 'Cancel' }, {
      label: 'Download', primary: true, onClick: () => {
        download(`/api/databases/${enc(db)}/dump${qs({ format: fmt.value, schema_only: schemaOnly.input.checked ? 'true' : '' })}`);
        toast('Backup started — your browser will download it');
      },
    }],
  });
}

// ============================================================ roles
async function viewRoles(r, seq) {
  setMain({ title: 'Roles & access', body: null, loading: true });
  const roles = await GET('/api/roles');
  if (seq !== renderSeq) return;
  setMain({
    title: 'Roles & access',
    sub: 'Postgres login and group roles. Grant read, write or full access per database schema.',
    actions: [btn('Refresh', () => route(), { icon: 'refresh' }), btn('New role', () => newRoleModal(), { class: 'primary', icon: 'plus' })],
    body: [
      h('div', { class: 'section' }, h('div', { style: { overflowX: 'auto' } }, h('table', { class: 'list' },
        h('thead', null, h('tr', null, ['Role', 'Attributes', 'Member of', 'Owns databases', ''].map(x => h('th', null, x)))),
        h('tbody', null, roles.map(ro => h('tr', null,
          h('td', null, h('div', { class: 'name-cell' }, h('span', { class: 'avatar', style: { width: '26px', height: '26px', fontSize: '10.5px' } }, ro.name.slice(0, 2).toUpperCase()), h('span', { class: 'mono' }, ro.name), ro.is_current && h('span', { class: 'badge accent' }, 'you'))),
          h('td', null, h('span', { class: 'badges' },
            ro.login ? h('span', { class: 'badge ok' }, 'login') : h('span', { class: 'badge' }, 'group'),
            ro.superuser && h('span', { class: 'badge warn' }, 'superuser'),
            ro.createdb && h('span', { class: 'badge' }, 'createdb'),
            ro.createrole && h('span', { class: 'badge' }, 'createrole'),
            ro.connection_limit >= 0 && h('span', { class: 'badge' }, 'max ' + ro.connection_limit + ' conns'))),
          h('td', { class: 'muted' }, (ro.member_of || []).join(', ') || '—'),
          h('td', null, (ro.owns_databases || []).filter(x => !x.startsWith('template')).map((d, i) => [i ? ', ' : '', h('a', { href: link.db(d) }, d)])),
          h('td', { class: 'actions' },
            btn('Access', () => roleAccessDrawer(ro.name), { class: 'sm', icon: 'eye' }),
            btn('Grant access', () => grantModal(ro.name), { class: 'sm', icon: 'shield' }),
            ro.login && btn('Reset password', () => resetPassword(ro.name), { class: 'sm', icon: 'key' }),
            btn('Edit', () => editRoleModal(ro), { class: 'sm' }),
            !ro.is_current && btn('Drop', () => dropRole(ro), { class: 'sm danger' })))))))),
      h('p', { class: 'faint', style: { fontSize: '12.5px' } }, 'Built-in pg_* roles are hidden. "Grant access" gives a role read, write or full access to every table in a schema, including tables created later.'),
    ],
  });
}

function showPassword(name, password) {
  return modal({
    title: `Password for ${name}`,
    body: [secretBox(password), h('div', { class: 'callout' }, 'Copy it now — it will not be shown again.')],
    actions: [{ label: 'Done', primary: true }],
    dismissable: false,
  });
}

async function newRoleModal() {
  const name = h('input', { class: 'input mono', autocomplete: 'off' });
  const pass = h('input', { class: 'input mono', placeholder: 'blank = generate' });
  const login = checkbox('Can log in', true);
  const createdb = checkbox('Can create databases');
  const createrole = checkbox('Can create roles');
  const limit = h('input', { class: 'input', type: 'number', placeholder: 'unlimited', min: '-1' });
  const res = await modal({
    title: 'New role',
    drawer: true,
    body: [h('div', { class: 'grid2' }, field('Name', name), field('Password', pass)),
      h('div', { class: 'row' }, login, createdb, createrole), field('Connection limit', limit)],
    actions: [{ label: 'Cancel' }, {
      label: 'Create role', primary: true, onClick: () => POST('/api/roles', {
        name: name.value.trim(), password: pass.value || null, login: login.input.checked,
        createdb: createdb.input.checked, createrole: createrole.input.checked,
        connection_limit: limit.value === '' ? null : Number(limit.value),
      }),
    }],
  });
  if (!res) return;
  toast(`Role ${res.name} created`);
  if (res.generated_password) await showPassword(res.name, res.generated_password);
  route();
}

async function editRoleModal(ro) {
  const name = h('input', { class: 'input mono', value: ro.name });
  const login = checkbox('Can log in', ro.login);
  const createdb = checkbox('Can create databases', ro.createdb);
  const createrole = checkbox('Can create roles', ro.createrole);
  const limit = h('input', { class: 'input', type: 'number', value: String(ro.connection_limit), min: '-1' });
  const pass = h('input', { class: 'input mono', placeholder: 'leave blank to keep' });
  const res = await modal({
    title: `Edit role ${ro.name}`,
    drawer: true,
    body: [field('Name', name, 'renaming clears an MD5 password'), h('div', { class: 'row' }, login, createdb, createrole),
      h('div', { class: 'grid2' }, field('Connection limit', limit, '-1 = unlimited'), field('New password', pass))],
    actions: [{ label: 'Cancel' }, {
      label: 'Save', primary: true, onClick: () => PATCH(`/api/roles/${enc(ro.name)}`, {
        new_name: name.value.trim() !== ro.name ? name.value.trim() : null,
        password: pass.value || null,
        login: login.input.checked !== ro.login ? login.input.checked : null,
        createdb: createdb.input.checked !== ro.createdb ? createdb.input.checked : null,
        createrole: createrole.input.checked !== ro.createrole ? createrole.input.checked : null,
        connection_limit: Number(limit.value) !== ro.connection_limit ? Number(limit.value) : null,
      }),
    }],
  });
  if (res) { toast('Role updated'); route(); }
}

async function resetPassword(name) {
  const ok = await confirmDanger({ title: `Reset password for ${name}?`, message: 'A new random password is generated. Apps using the old one will fail to connect until updated.', confirmLabel: 'Reset password' });
  if (!ok) return;
  try { const r = await PATCH(`/api/roles/${enc(name)}`, { generate_password: true }); await showPassword(name, r.generated_password); } catch (e) { toastErr(e); }
}

async function dropRole(ro) {
  const ok = await confirmDanger({ title: `Drop role ${ro.name}?`, message: 'Fails if the role still owns objects or holds privileges — drop or reassign those first.', confirmLabel: 'Drop role' });
  if (!ok) return;
  try { await DEL(`/api/roles/${enc(ro.name)}`); toast(`Dropped ${ro.name}`); route(); } catch (e) { toastErr(e, 'Could not drop role'); }
}

const GRANT_LEVELS = [
  ['read', 'Read only — SELECT'],
  ['write', 'Read & write — SELECT, INSERT, UPDATE, DELETE'],
  ['all', 'Full — all privileges + create tables in the schema'],
  ['custom', 'Custom — pick privileges, tables and options'],
  ['owner', 'Owner — owns the database and every object (needed to run migrations)'],
  ['none', 'Revoke all'],
];
const TABLE_PRIVS = [
  ['SELECT', 'read rows'], ['INSERT', 'add rows'], ['UPDATE', 'change rows'], ['DELETE', 'remove rows'],
  ['TRUNCATE', 'empty tables'], ['REFERENCES', 'create foreign keys to them'], ['TRIGGER', 'create triggers'],
];
const PRIV_PRESETS = { read: ['SELECT'], write: ['SELECT', 'INSERT', 'UPDATE', 'DELETE'], all: TABLE_PRIVS.map(p => p[0]) };

async function grantModal(role, preset = {}) {
  const dbSel = select(state.dbs.filter(d => d.can_connect).map(d => d.name), preset.db || state.db);
  const schemaSel = select([preset.schema || 'public'], preset.schema || 'public');
  const level = select(GRANT_LEVELS, preset.level || 'read');
  let touched = !!preset.level;
  level.addEventListener('change', () => { touched = true; });

  // ---- custom options
  const privBoxes = TABLE_PRIVS.map(([p, hint]) => { const c = checkbox(h('span', null, h('span', { class: 'mono' }, p), h('span', { class: 'faint' }, ' · ' + hint)), p === 'SELECT'); c.priv = p; return c; });
  const presetBtns = h('div', { class: 'row', style: { gap: '6px' } }, h('span', { class: 'faint small' }, 'Quick pick:'),
    ...Object.entries(PRIV_PRESETS).map(([k, list]) => btn({ read: 'Read', write: 'Read & write', all: 'All' }[k], () => privBoxes.forEach(c => { c.input.checked = list.includes(c.priv); }), { class: 'sm' })),
    btn('None', () => privBoxes.forEach(c => { c.input.checked = false; }), { class: 'sm ghost' }));
  const scopeAll = h('input', { type: 'radio', name: 'gscope', checked: true });
  const scopeSome = h('input', { type: 'radio', name: 'gscope' });
  const tableFilter = h('input', { class: 'input sm', placeholder: 'Filter tables' });
  const tableList = h('div', { class: 'history', style: { maxHeight: '200px', padding: '4px 0' } });
  let tableBoxes = [];
  const drawTables = () => {
    const f = tableFilter.value.toLowerCase();
    tableBoxes.forEach(c => { c.style.display = !f || c.table.toLowerCase().includes(f) ? '' : 'none'; });
  };
  tableFilter.addEventListener('input', drawTables);
  const loadTables = async () => {
    clear(tableList).appendChild(h('div', { class: 'faint small', style: { padding: '6px 12px' } }, 'Loading…'));
    try {
      const ts = await GET(`/api/db/${enc(dbSel.value)}/tables${qs({ schema: schemaSel.value })}`);
      tableBoxes = ts.map(t => { const c = checkbox(h('span', { class: 'mono' }, t.name, t.kind === 'v' || t.kind === 'm' ? h('span', { class: 'faint' }, ' (view)') : ''), false); c.table = t.name; c.style.display = 'flex'; c.style.padding = '4px 12px'; return c; });
      clear(tableList);
      if (!tableBoxes.length) tableList.appendChild(h('div', { class: 'faint small', style: { padding: '6px 12px' } }, 'No tables in this schema.'));
      append(tableList, tableBoxes);
      drawTables();
    } catch (e) { clear(tableList).appendChild(h('div', { class: 'faint small', style: { padding: '6px 12px' } }, e.message)); }
  };
  const tablePick = h('div', { class: 'stack', style: { gap: '6px' } },
    h('div', { class: 'row', style: { gap: '6px' } }, tableFilter,
      btn('All', () => tableBoxes.forEach(c => { if (c.style.display !== 'none') c.input.checked = true; }), { class: 'sm' }),
      btn('None', () => tableBoxes.forEach(c => { c.input.checked = false; }), { class: 'sm ghost' })),
    tableList);
  const syncScope = () => { tablePick.style.display = scopeSome.checked ? '' : 'none'; future.style.opacity = scopeSome.checked ? '.45' : ''; future.input.disabled = scopeSome.checked; };
  scopeAll.addEventListener('change', syncScope); scopeSome.addEventListener('change', syncScope);
  const sequences = checkbox('Sequences too (needed to INSERT into serial / identity columns)', true);
  const functions = checkbox('EXECUTE on all functions in the schema');
  const schemaCreate = checkbox('CREATE on the schema (can make its own tables, views, functions)');
  const temp = checkbox('TEMPORARY on the database (temp tables)');
  const future = checkbox('Apply to tables created later (default privileges, incl. tables from migrations)', true);
  const grantOpt = checkbox('WITH GRANT OPTION (may pass these privileges on to other roles)');
  const custom = h('div', { class: 'stack', style: { gap: '12px', padding: '14px', border: '1px solid var(--border)', borderRadius: 'var(--radius)' } },
    h('div', { class: 'stack', style: { gap: '6px' } }, h('div', { class: 'k small', style: { fontWeight: 600 } }, 'Table privileges'), presetBtns, ...privBoxes),
    h('div', { class: 'stack', style: { gap: '6px' } }, h('div', { class: 'k small', style: { fontWeight: 600 } }, 'Applies to'),
      h('label', { class: 'check' }, scopeAll, 'All tables in the schema'),
      h('label', { class: 'check' }, scopeSome, 'Only selected tables'), tablePick),
    h('div', { class: 'stack', style: { gap: '6px' } }, h('div', { class: 'k small', style: { fontWeight: 600 } }, 'Options'), sequences, functions, schemaCreate, temp, future, grantOpt));
  syncScope();

  // ---- current access, read live from Postgres
  const current = h('div', { class: 'kv', style: { border: '1px solid var(--border)', borderRadius: 'var(--radius)' } });
  const loadCurrent = async () => {
    clear(current).appendChild(h('div', null, h('div', { class: 'k' }, 'Current access'), h('span', { class: 'spinner' })));
    try {
      const a = await GET(`/api/db/${enc(dbSel.value)}/access${qs({ role })}`);
      const ro = a.roles[0];
      if (!ro) { clear(current); return; }
      const sch = ro.schemas[schemaSel.value];
      let lvl, label;
      if (ro.superuser) { lvl = null; label = 'Superuser — bypasses every permission check'; }
      else if (ro.is_owner && ro.can_migrate) { lvl = 'owner'; label = `Owner of ${dbSel.value} and all ${ro.tables_total} table(s) — can run migrations`; }
      else if (!sch || ['none', 'usage'].includes(sch.level)) { lvl = 'none'; label = ro.is_owner ? 'Owns the database but none of the tables here' : 'No access in this schema'; }
      else {
        lvl = { owner: 'all', all: 'all', write: 'write', read: 'read', partial: 'custom' }[sch.level] || null;
        label = (LEVEL_UI[sch.level] || [sch.level])[0] + ` — ${sch.can_select} readable · ${sch.can_write} writable · ${sch.owned} owned of ${sch.tables} table(s)`;
      }
      clear(current);
      append(current, [
        h('div', null, h('div', { class: 'k' }, 'Current access', h('small', null, label)),
          ro.superuser ? h('span', { class: 'badge warn' }, 'superuser') : lvl === 'owner' ? h('span', { class: 'badge accent' }, 'owner') : levelBadge(sch, false)),
        h('div', null, h('div', { class: 'k' }, 'Can run migrations'), migrateBadge(ro)),
        ro.defaults.length ? h('div', null, h('div', { class: 'k' }, 'Future tables'), defaultsSummary(ro.defaults)) : null,
      ]);
      if (!touched && lvl && lvl !== 'none') { level.value = lvl; syncLevel(); }
    } catch (e) { clear(current).appendChild(h('div', null, h('div', { class: 'k' }, 'Current access'), h('span', { class: 'faint' }, e.message))); }
  };

  const loadSchemas = async () => {
    try {
      const ss = await GET(`/api/db/${enc(dbSel.value)}/schemas`);
      const keep = schemaSel.value;
      clear(schemaSel); append(schemaSel, ss.map(x => h('option', { value: x.name }, x.name)));
      if (ss.some(x => x.name === keep)) schemaSel.value = keep;
    } catch (e) { toastErr(e); }
  };
  dbSel.addEventListener('change', async () => { await loadSchemas(); loadCurrent(); loadTables(); });
  schemaSel.addEventListener('change', () => { loadCurrent(); loadTables(); });

  const help = h('div', { class: 'callout info' });
  const syncLevel = () => {
    const l = level.value;
    help.textContent = l === 'owner'
      ? `Makes ${role} the owner of ${dbSel.value} and transfers every table, view, sequence, function and schema in it to ${role}. Use this for an app's own login: Postgres only lets an object's owner ALTER or DROP it, so migrations need it.`
      : l === 'none' ? `Removes ${role}'s table, sequence and schema privileges in this schema, its future-table defaults, and its explicit CONNECT on the database.`
        : l === 'custom' ? `Replaces ${role}'s privileges on the chosen tables with exactly what's ticked. Use Preview SQL to see every statement first.`
          : `Applies to every existing table and sequence in the schema, and to tables created later — by the panel or by the database owner (e.g. the app's migrations). Changing the level replaces the previous one.`;
    schemaSel.disabled = l === 'owner';
    custom.style.display = l === 'custom' ? '' : 'none';
    if (l === 'custom' && PRIV_PRESETS[preset.from || '']) privBoxes.forEach(c => { c.input.checked = PRIV_PRESETS[preset.from].includes(c.priv); });
  };
  level.addEventListener('change', syncLevel);
  syncLevel();
  loadSchemas().then(() => { loadCurrent(); loadTables(); });

  const payload = (dry) => {
    const p = { role, level: level.value, schema: schemaSel.value, dry_run: dry };
    if (level.value === 'custom') {
      Object.assign(p, {
        privileges: privBoxes.filter(c => c.input.checked).map(c => c.priv),
        tables: scopeSome.checked ? tableBoxes.filter(c => c.input.checked).map(c => c.table) : null,
        sequences: sequences.input.checked, functions: functions.input.checked, schema_create: schemaCreate.input.checked,
        temp: temp.input.checked, future: future.input.checked, grant_option: grantOpt.input.checked,
      });
    }
    return p;
  };
  const res = await modal({
    title: `Access for ${role}`,
    drawer: true,
    body: [h('div', { class: 'grid2' }, field('Database', dbSel), field('Schema', schemaSel)), current, field('Change to', level), custom, help],
    actions: [
      { label: 'Preview SQL', left: true, onClick: async () => {
        const r = await POST(`/api/db/${enc(dbSel.value)}/grant`, payload(true));
        await modal({ title: `SQL for ${role} (not run yet)`, size: 'mid',
          body: [h('pre', { class: 'code', style: { maxHeight: '60vh' } }, r.statements.length ? r.statements.join(';\n') + ';' : '-- nothing to change')],
          actions: [{ label: 'Copy', onClick: () => { copyText(r.statements.join(';\n') + ';'); return false; } }, { label: 'Close', primary: true }] });
        return false;  // keep the access form open
      } },
      { label: 'Cancel' },
      { label: 'Apply', primary: true, onClick: () => POST(`/api/db/${enc(dbSel.value)}/grant`, payload(false)) },
    ],
  });
  if (!res) return null;
  toast(res.failed && res.failed.length ? `Updated with ${res.failed.length} error(s)` : `Updated access for ${role}`, res.failed && res.failed.length ? 'error' : 'ok');
  if (res.note) toast(res.note, 'ok', 'Note');
  await loadDatabases().catch(() => {});
  route();  // every page re-reads privileges from Postgres, so the change shows right away
  return res;
}

async function transferOwnership(db, own) {
  const ok = await confirmDanger({
    title: `Transfer ${own.mismatched} object(s) to ${own.database_owner}?`,
    message: `Every table, view, sequence, function, type and schema in ${db} not owned by ${own.database_owner} gets ALTER … OWNER TO ${own.database_owner}. Grants other roles have are kept. Nothing outside ${db} changes.`,
    confirmLabel: 'Transfer ownership',
  });
  if (!ok) return;
  try {
    const res = await POST(`/api/db/${enc(db)}/ownership`, {});
    toast(`${res.changed} object(s) now owned by ${res.target}` + (res.remaining ? ` · ${res.remaining} still mismatched` : ''), res.failed.length ? 'error' : 'ok');
    if (res.failed.length) await modal({ title: 'Some objects could not be transferred', size: 'mid', body: h('pre', { class: 'code' }, res.failed.map(f => `${f.sql}\n  -> ${f.error}`).join('\n\n')), actions: [{ label: 'Close', primary: true }] });
    route();
  } catch (e) { toastErr(e, 'Transfer failed'); }
}

// ============================================================ access & ownership
const LEVEL_UI = {
  superuser: ['superuser', 'warn', 'Superuser: bypasses every permission check'],
  owner: ['owner', 'accent', 'Owns every table here: can read, write and migrate (ALTER/DROP)'],
  all: ['full', 'ok', 'All privileges on every table, can create tables'],
  write: ['read/write', 'ok', 'SELECT, INSERT, UPDATE, DELETE on every table'],
  read: ['read', '', 'SELECT on every table'],
  partial: ['partial', 'warn', 'Privileges on some tables only'],
  blocked: ['no USAGE', 'danger', 'Has table privileges but no USAGE on the schema, so it can\'t reach them'],
  usage: ['—', '', 'Can see the schema, no table privileges'],
  none: ['—', '', 'No access'],
};
function levelBadge(s, superuser) {
  if (superuser) return h('span', { class: 'badge warn', title: LEVEL_UI.superuser[2] }, 'superuser');
  if (!s) return h('span', { class: 'faint' }, '—');
  const [label, cls, tip] = LEVEL_UI[s.level] || [s.level, '', ''];
  const detail = s.tables ? `\n${s.owned}/${s.tables} owned · ${s.can_select} readable · ${s.can_write} writable` : '';
  return label === '—' ? h('span', { class: 'faint', title: tip }, '—') : h('span', { class: 'badge ' + cls, title: tip + detail }, label);
}
function migrateBadge(ro) {
  if (ro.superuser) return h('span', { class: 'badge warn' }, 'yes (superuser)');
  if (ro.can_migrate) return h('span', { class: 'badge ok' }, 'yes');
  const others = ro.tables_total - ro.tables_owned;
  return h('span', { class: 'badge danger', title: 'Postgres only lets the owner ALTER/DROP a table' }, others > 0 ? `no · ${others} not owned` : 'no');
}
function defaultsSummary(list) {
  if (!list || !list.length) return h('span', { class: 'faint' }, 'none');
  return h('div', { class: 'small' }, list.map(d => h('div', { class: 'nowrap' }, h('span', { class: 'mono' }, d.privileges.length > 28 ? 'ALL' : d.privileges), ' on ', d.objects,
    d.schema ? [' in ', h('code', null, d.schema)] : '', h('span', { class: 'faint' }, ' by ' + d.creator))));
}

async function viewAccess(r, seq) {
  const crumbs = [['Databases', link.databases()], [r.db, link.db(r.db)]];
  setMain({ title: 'Access & ownership', crumbs, loading: true });
  const [a, allRoles] = await Promise.all([GET(`/api/db/${enc(r.db)}/access`), GET('/api/roles').catch(() => [])]);
  if (seq !== renderSeq) return;
  const o = a.ownership;
  const dbInfo = state.dbs.find(d => d.name === r.db) || { name: r.db, owner: a.owner };
  const schemas = a.schemas;

  let objectsBox = null;
  const ownSection = h('div', { class: 'section' },
    h('div', { class: 'section-head' }, h('h3', null, 'Ownership'),
      h('div', { class: 'desc' }, 'Postgres only lets an object\'s owner ALTER or DROP it, whatever is granted. Everything in a database should belong to the database owner, the role its app (and migrations) connect as.'),
      h('div', { class: 'actions' }, btn('Change database owner', () => editDatabaseModal(dbInfo), { class: 'sm', icon: 'edit' }))),
    h('div', { class: 'kv' },
      h('div', null, h('div', { class: 'k' }, 'Database owner'), h('span', { class: 'v' }, a.owner)),
      h('div', null, h('div', { class: 'k' }, 'Panel login', h('small', null, a.panel_is_superuser ? 'superuser, so it can manage everything' : 'not a superuser: some actions need it to be a member of the owner role')), h('span', { class: 'v' }, a.panel_role)),
      h('div', null, h('span', { class: 'dot ' + (o.mismatched ? 'danger' : '') }),
        h('div', { class: 'k' }, o.mismatched ? `${o.mismatched} object(s) not owned by ${o.target}` : `Every object is owned by ${o.target}`,
          o.mismatched ? h('small', null, Object.entries(o.by_owner).map(([who, n]) => `${n} owned by ${who}`).join(' · ')) : h('small', null, 'Migrations run as the owner will work.')),
        o.mismatched ? [btn('Show objects', async (ev) => {
          if (objectsBox) { objectsBox.remove(); objectsBox = null; return; }
          const list = await GET(`/api/db/${enc(r.db)}/ownership`);
          objectsBox = h('div', { class: 'scroll-x', style: { maxHeight: '320px', overflow: 'auto', borderTop: '1px solid var(--border)' } }, h('table', { class: 'list' },
            h('thead', null, h('tr', null, ['Kind', 'Object', 'Owner', 'Fix'].map(x => h('th', null, x)))),
            h('tbody', null, list.objects.map(x => h('tr', null, h('td', null, h('span', { class: 'badge' }, x.kind)), h('td', { class: 'mono' }, x.kind === 'schema' ? x.name : `${x.schema}.${x.name}`),
              h('td', { class: 'muted' }, x.owner), h('td', { class: 'mono faint small' }, x.sql))))));
          ownSection.appendChild(objectsBox);
          void ev;
        }, { class: 'sm' }), btn(`Transfer all to ${o.target}`, () => transferOwnership(r.db, { mismatched: o.mismatched, database_owner: o.target }), { class: 'sm primary' })] :
          h('span', { class: 'badge ok' }, 'healthy'))));

  const rolePick = select(allRoles.filter(x => !x.superuser).map(x => x.name), null, { class: 'input sm', style: { width: '200px' } });
  const rolesSection = h('div', { class: 'section' },
    h('div', { class: 'section-head' }, h('h3', null, 'Who can do what'), h('span', { class: 'count' }, a.roles.length),
      h('div', { class: 'desc' }, 'Effective privileges, read live from Postgres on every load (including changes made outside the panel). Hover a badge for table counts.'),
      h('div', { class: 'actions' }, rolePick, btn('Grant access', () => rolePick.value && grantModal(rolePick.value, { db: r.db }), { class: 'sm primary', icon: 'shield' }))),
    h('div', { class: 'scroll-x' }, h('table', { class: 'list' },
      h('thead', null, h('tr', null, h('th', null, 'Role'), h('th', null, 'Database'), schemas.map(s => h('th', null, 'schema ', h('span', { class: 'mono', style: { textTransform: 'none' } }, s.name))),
        h('th', null, 'Can migrate'), h('th', null, 'Future tables'), h('th', null, ''))),
      h('tbody', null, a.roles.map(ro => h('tr', null,
        h('td', null, h('div', { class: 'name-cell' }, h('span', { class: 'mono' }, ro.role),
          ro.is_owner && h('span', { class: 'badge accent' }, 'db owner'), !ro.login && h('span', { class: 'badge' }, 'group'),
          ro.role === a.panel_role && h('span', { class: 'badge' }, 'panel'))),
        h('td', null, h('span', { class: 'badges' },
          ro.superuser || ro.is_owner ? h('span', { class: 'badge' }, 'all') : [ro.connect ? h('span', { class: 'badge ok', title: ro.explicit_grant ? 'granted explicitly' : 'via PUBLIC' }, 'connect') : h('span', { class: 'badge danger' }, 'no connect'),
            ro.create && h('span', { class: 'badge' }, 'create')])),
        schemas.map(s => h('td', null, levelBadge(ro.schemas[s.name], ro.superuser))),
        h('td', null, migrateBadge(ro)),
        h('td', null, ro.superuser ? h('span', { class: 'faint' }, 'n/a') : defaultsSummary(ro.defaults)),
        h('td', { class: 'actions' }, !ro.superuser && [
          btn('Change', () => grantModal(ro.role, { db: r.db, schema: schemas[0] && schemas[0].name }), { class: 'sm' }),
          !ro.is_owner && ro.login && btn('Make owner', () => grantModal(ro.role, { db: r.db, level: 'owner' }), { class: 'sm' })])))))),
    !a.roles.length && h('div', { class: 'empty' }, 'Only superusers can access this database.'));

  const schemaSection = h('div', { class: 'section' },
    h('div', { class: 'section-head' }, h('h3', null, 'Schemas')),
    h('table', { class: 'list' }, h('thead', null, h('tr', null, ['Schema', 'Owner', 'Tables', 'Ownership'].map(x => h('th', null, x)))),
      h('tbody', null, schemas.map(s => h('tr', null, h('td', { class: 'mono' }, s.name), h('td', { class: 'muted' }, s.owner), h('td', null, s.tables),
        h('td', null, s.mismatched ? h('span', { class: 'badge danger' }, `${s.mismatched} not owned by ${a.owner}`) : h('span', { class: 'badge ok' }, 'ok')))))));

  setMain({
    tabs: dbTabs(r.db, 'access'),
    title: 'Access & ownership', crumbs,
    sub: h('span', null, h('span', { class: 'mono' }, r.db), ' · owner ', h('strong', null, a.owner)),
    badges: o.mismatched ? h('span', { class: 'badge danger' }, `${o.mismatched} ownership issue(s)`) : h('span', { class: 'badge ok' }, 'ownership ok'),
    actions: [btn('Refresh', () => route(), { icon: 'refresh' }), btn('Open database', () => go(link.db(r.db)), { icon: 'db' })],
    body: [ownSection, rolesSection, schemaSection],
  });
}

async function roleAccessDrawer(role) {
  const dbSel = select(state.dbs.filter(d => d.can_connect).map(d => d.name), (state.dbs.find(d => d.owner === role) || {}).name || state.db, { class: 'input sm' });
  const box = h('div', { class: 'stack' }, loadingView());
  const load = async () => {
    clear(box).appendChild(loadingView());
    try {
      const a = await GET(`/api/db/${enc(dbSel.value)}/access${qs({ role })}`);
      const ro = a.roles[0];
      clear(box);
      if (!ro) { box.appendChild(h('div', { class: 'empty' }, 'Role not found.')); return; }
      append(box, [
        h('div', { class: 'kv', style: { border: '1px solid var(--border)', borderRadius: 'var(--radius)' } },
          h('div', null, h('div', { class: 'k' }, 'Database'), ro.superuser ? h('span', { class: 'badge warn' }, 'superuser') : ro.is_owner ? h('span', { class: 'badge accent' }, 'owner') : ro.connect ? h('span', { class: 'badge ok' }, 'can connect') : h('span', { class: 'badge danger' }, 'cannot connect')),
          h('div', null, h('div', { class: 'k' }, 'Can run migrations', h('small', null, `${ro.tables_owned} of ${ro.tables_total} tables owned`)), migrateBadge(ro)),
          a.schemas.map(s => h('div', null, h('div', { class: 'k' }, 'Schema ', h('code', null, s.name), ro.schemas[s.name] && ro.schemas[s.name].tables ? h('small', null, `${ro.schemas[s.name].can_select} readable · ${ro.schemas[s.name].can_write} writable · ${ro.schemas[s.name].owned} owned of ${ro.schemas[s.name].tables}`) : null),
            levelBadge(ro.schemas[s.name], ro.superuser)))),
        h('div', null, h('div', { class: 'faint small', style: { marginBottom: '6px' } }, 'Privileges on tables created later'), defaultsSummary(ro.defaults)),
        !ro.can_migrate && !ro.superuser && ro.is_owner && h('div', { class: 'callout' }, `${role} owns the database but not all of its objects, so ALTER TABLE fails with "must be owner". `,
          btn('Transfer them to ' + role, () => transferOwnership(dbSel.value, { mismatched: ro.tables_total - ro.tables_owned, database_owner: role }).then(load), { class: 'sm' })),
        h('div', { class: 'row' }, btn('Change access', () => grantModal(role, { db: dbSel.value }).then(r => r && load()), { class: 'sm primary', icon: 'shield' }),
          btn('Open access page', () => { document.querySelector('.overlay')?.remove(); go(link.access(dbSel.value)); }, { class: 'sm' })),
      ]);
    } catch (e) { clear(box).appendChild(h('div', { class: 'error-box', style: { margin: 0 } }, e instanceof ApiError ? e.full : String(e))); }
  };
  dbSel.addEventListener('change', load);
  load();
  await modal({ title: `Access for ${role}`, drawer: true, body: [field('Database', dbSel), box], actions: [{ label: 'Close', primary: true }] });
}

// ============================================================ full-server backup & restore
const KIND_LABEL = { bundle: ['Full server', 'accent'], dump: ['Database dump', ''], sql: ['SQL file', ''], unknown: ['Unknown', 'warn'] };

async function viewBackups(r, seq) {
  setMain({ title: 'Backups & restore', body: null, loading: true });
  const [st, files] = await Promise.all([GET('/api/backup/status'), GET('/api/backup/files')]);
  if (seq !== renderSeq) return;
  const job = st.job;
  const running = job && (job.status === 'running' || job.status === 'queued');
  const toolsBad = !st.tools.ok;

  const jobBox = job ? jobPanel(job, seq) : null;
  const auto = st.auto.every_hours > 0
    ? h('div', null, h('div', { class: 'v', style: { fontSize: '17px' } }, `every ${st.auto.every_hours}h`),
      h('div', { class: 's' }, `keeps last ${st.auto.keep}` + (st.auto.next_run ? ` · next in ${until(st.auto.next_run * 1000)}` : '')))
    : h('div', null, h('div', { class: 'v', style: { fontSize: '17px' } }, 'off'), h('div', { class: 's' }, 'set AUTO_BACKUP_HOURS in .env'));

  setMain({
    title: 'Backups & restore',
    sub: 'Full-server bundles (every database, roles, passwords and API keys) or single-database dumps.',
    actions: [
      btn('Refresh', () => route(), { icon: 'refresh' }),
      btn('Upload backup', () => uploadBackup(st), { icon: 'upload', disabled: running }),
      btn('Create full backup', () => fullBackupModal(st), { class: 'primary', icon: 'archive', disabled: running || toolsBad }),
    ],
    body: [
      toolsBad && h('div', { class: 'callout', style: { marginBottom: '16px' } }, st.tools.message),
      h('div', { class: 'cards' },
        h('div', { class: 'card' }, h('div', { class: 'k' }, 'Server'), h('div', { class: 'v', style: { fontSize: '17px' } }, 'PostgreSQL ' + st.server.major),
          h('div', { class: 's' }, st.server.user + (st.server.superuser ? ' · superuser' : ' · not superuser'))),
        h('div', { class: 'card' }, h('div', { class: 'k' }, 'Backup folder'), h('div', { class: 'v', style: { fontSize: '17px' } }, fmtBytes(st.disk.free_bytes) + ' free'),
          h('div', { class: 's mono' }, st.backup_dir)),
        h('div', { class: 'card' }, h('div', { class: 'k' }, 'Automatic backups'), auto),
        h('div', { class: 'card' }, h('div', { class: 'k' }, 'Tools'), h('div', { class: 'v', style: { fontSize: '17px' } }, st.tools.versions.pg_dump ? 'pg_dump ' + st.tools.versions.pg_dump : 'missing'),
          h('div', { class: 's' }, st.tools.ok ? 'ready' : 'see note above'))),
      jobBox,
      h('div', { class: 'section' },
        h('div', { class: 'section-head' }, h('h3', null, 'Backups on this server'), h('span', { class: 'count' }, files.length)),
        files.length ? h('div', { style: { overflowX: 'auto' } }, h('table', { class: 'list' },
          h('thead', null, h('tr', null, ['Backup', 'Type', 'Contents', 'Size', 'Created', ''].map(x => h('th', null, x)))),
          h('tbody', null, files.map(f => {
            const [label, cls] = KIND_LABEL[f.kind] || KIND_LABEL.unknown;
            return h('tr', null,
              h('td', null, h('span', { class: 'mono', style: { fontSize: '12.5px' } }, f.name), f.error && h('div', { class: 'faint', style: { fontSize: '12px' } }, f.error)),
              h('td', null, h('span', { class: 'badge ' + cls }, label)),
              h('td', { class: 'muted', style: { fontSize: '12.5px', maxWidth: '340px' } },
                f.kind === 'bundle' ? [
                  h('div', null, `${f.databases.length} database${f.databases.length === 1 ? '' : 's'}: `, f.databases.join(', ')),
                  h('div', { class: 'faint' }, (f.includes_roles ? 'roles' + (f.includes_passwords ? ' + passwords' : ' (no passwords)') : 'no roles') + ' · from PostgreSQL ' + f.source.server_major),
                ] : f.kind === 'unknown' ? '—' : 'one database'),
              h('td', { class: 'num nowrap' }, fmtBytes(f.size_bytes)),
              h('td', { class: 'nowrap muted' }, since(f.created_at || f.modified) + ' ago'),
              h('td', { class: 'actions' },
                f.kind !== 'unknown' && btn('Restore…', () => restoreModal(f.name), { class: 'sm primary', disabled: running }),
                btn('', () => download(`/api/backup/files/${enc(f.name)}`), { class: 'sm icon', icon: 'download', title: 'Download' }),
                btn('', async () => {
                  if (!await confirmDanger({ title: 'Delete this backup?', message: f.name, confirmLabel: 'Delete' })) return;
                  try { await DEL(`/api/backup/files/${enc(f.name)}`); toast('Deleted'); route(); } catch (e) { toastErr(e); }
                }, { class: 'sm icon danger', icon: 'trash', title: 'Delete' })));
          })))) :
          h('div', { class: 'empty' }, 'No backups yet. Create a full backup, or upload one from another server.')),
      h('div', { class: 'section' },
        h('div', { class: 'section-head' }, h('h3', null, 'Moving to a new server')),
        h('div', { class: 'section-body', style: { lineHeight: 1.7 } },
          h('ol', { style: { margin: 0, paddingLeft: '20px' } },
            h('li', null, 'Here: ', h('strong', null, 'Create full backup'), ', then download it (', icon('download', 13), ').'),
            h('li', null, 'On the new server: deploy this panel pointed at an empty Postgres, sign in, open ', h('strong', null, 'Backups & restore'), '.'),
            h('li', null, h('strong', null, 'Upload backup'), ' → ', h('strong', null, 'Restore'), '. Roles, passwords, databases, owners, grants, settings and API keys come back as they were.')),
          h('p', { class: 'faint', style: { margin: '8px 0 0', fontSize: '12.5px' } }, 'Full backups contain password hashes and all your data: store and share them like secrets.'))),
    ],
  });
}

function jobPanel(job, seq) {
  const bar = h('i', { style: { width: '0%' } });
  const status = h('span', { class: 'badge' });
  const step = h('span', { class: 'muted' });
  const logEl = h('pre', { class: 'code', style: { maxHeight: '260px', fontSize: '12px', whiteSpace: 'pre-wrap' } });
  const extra = h('div', { class: 'row', style: { gap: '8px' } });
  const box = h('div', { class: 'section' },
    h('div', { class: 'section-head' }, h('h3', null, job.title), status, step),
    h('div', { class: 'section-body stack', style: { gap: '10px' } }, h('div', { class: 'bar', style: { marginTop: 0 } }, bar), logEl, extra));
  let offset = 0;
  const lines = [];
  const paint = (j) => {
    const pct = j.total ? Math.round((j.done / j.total) * 100) : (j.status === 'done' ? 100 : 5);
    bar.style.width = (j.status === 'done' ? 100 : pct) + '%';
    bar.style.background = j.status === 'failed' ? 'var(--danger)' : j.status === 'done' ? 'var(--ok)' : '';
    status.className = 'badge ' + ({ done: 'ok', failed: 'danger', running: 'accent' }[j.status] || '');
    status.textContent = j.status + (j.warnings ? ` · ${j.warnings} warning${j.warnings === 1 ? '' : 's'}` : '');
    step.textContent = j.step || (j.finished ? 'finished ' + since(new Date(j.finished * 1000).toISOString()) + ' ago' : '');
    lines.push(...j.log);
    offset = j.log_offset;
    const nearBottom = logEl.scrollTop + logEl.clientHeight >= logEl.scrollHeight - 30;
    logEl.textContent = lines.join('\n') || 'Starting…';
    if (nearBottom) logEl.scrollTop = logEl.scrollHeight;
    clear(extra);
    if (j.status === 'done' && j.result && j.result.file) {
      extra.appendChild(btn('Download ' + j.result.file, () => download(`/api/backup/files/${enc(j.result.file)}`), { class: 'sm primary', icon: 'download' }));
    }
  };
  // first paint: fetch whole log
  (async () => {
    try {
      let j = await GET(`/api/backup/jobs/${enc(job.id)}?since=0`);
      paint(j);
      while ((j.status === 'running' || j.status === 'queued') && seq === renderSeq) {
        await new Promise(res => setTimeout(res, 900));
        if (seq !== renderSeq) return;
        j = await GET(`/api/backup/jobs/${enc(job.id)}?since=${offset}`);
        paint(j);
        if (j.status === 'done' || j.status === 'failed') {
          toast(j.status === 'done' ? `${j.title}: done` + (j.warnings ? ` with ${j.warnings} warning(s)` : '') : `${j.title} failed`, j.status === 'done' ? 'ok' : 'error');
          setTimeout(() => { if (seq === renderSeq) route(); }, 600);
          if (j.kind === 'restore') { loadDatabases().then(() => loadSchemaAndTables()).then(() => renderSidebar()).catch(() => {}); }
        }
      }
    } catch (e) {
      if (e.status === 404) { logEl.textContent = 'This job is no longer available (the server restarted).'; return; }
      toastErr(e);
    }
  })();
  return box;
}

async function fullBackupModal(st) {
  const dbs = (await GET('/api/databases')).filter(d => d.can_connect);
  const boxes = dbs.map(d => {
    const c = checkbox(d.name, true);
    c.dataset.db = d.name;
    return h('div', { class: 'row', style: { justifyContent: 'space-between', gap: '8px' } }, c,
      h('span', { class: 'faint', style: { fontSize: '12px' } },
        d.name === 'postgres' ? 'panel settings & API keys · ' : '', fmtBytes(d.size_bytes)));
  });
  const roles = checkbox('Roles / users, memberships and role settings', true);
  const pw = checkbox('Include password hashes (so users keep their passwords)', st.server.superuser, { disabled: !st.server.superuser });
  roles.input.addEventListener('change', () => { pw.input.disabled = !roles.input.checked || !st.server.superuser; });
  const total = dbs.reduce((a, d) => a + (d.size_bytes || 0), 0);
  const res = await modal({
    title: 'Create full backup',
    size: 'mid',
    body: [
      field('Databases', h('div', { class: 'stack', style: { gap: '6px' } },
        h('div', null, btn('All', () => boxes.forEach(b => { b.firstChild.input.checked = true; }), { class: 'sm ghost' }),
          btn('None', () => boxes.forEach(b => { b.firstChild.input.checked = false; }), { class: 'sm ghost' })),
        boxes)),
      roles, pw,
      !st.server.superuser && h('div', { class: 'callout' }, 'The panel is not connected as a superuser, so password hashes can\'t be read. Users will need new passwords after a restore.'),
      h('p', { class: 'faint', style: { margin: 0, fontSize: '12.5px' } },
        `About ${fmtBytes(total)} of data, usually much smaller compressed. Free space: ${fmtBytes(st.disk.free_bytes)}. The backup runs in the background; you can leave this page.`),
    ],
    actions: [{ label: 'Cancel' }, {
      label: 'Start backup', primary: true, onClick: () => {
        const selected = boxes.filter(b => b.firstChild.input.checked).map(b => b.firstChild.dataset.db);
        if (!selected.length) { toast('Pick at least one database', 'error'); return false; }
        return POST('/api/backup/full', {
          databases: selected.length === dbs.length ? null : selected,
          include_roles: roles.input.checked, include_passwords: pw.input.checked && !pw.input.disabled,
        });
      },
    }],
  });
  if (res) { toast('Backup started'); route(); }
}

function uploadBackup(st) {
  const input = h('input', { type: 'file', accept: '.tar,.dump,.backup,.sql', style: { display: 'none' } });
  document.body.appendChild(input);
  input.addEventListener('change', async () => {
    const file = input.files[0];
    input.remove();
    if (!file) return;
    if (file.size > st.upload_max_bytes) { toast(`File is larger than the ${fmtBytes(st.upload_max_bytes)} upload limit`, 'error'); return; }
    const bar = h('i', { style: { width: '0%' } });
    const label = h('div', { class: 'muted' }, 'Starting…');
    let xhr;
    const closeP = modal({
      title: `Uploading ${file.name}`, dismissable: false,
      body: [h('div', { class: 'bar' }, bar), label],
      actions: [{ label: 'Cancel', onClick: () => { xhr && xhr.abort(); } }],
    });
    try {
      const result = await new Promise((resolve, reject) => {
        xhr = new XMLHttpRequest();
        xhr.open('POST', `/api/backup/upload?filename=${enc(file.name)}`);
        xhr.setRequestHeader('X-CP-Client', 'panel');
        xhr.setRequestHeader('Content-Type', 'application/octet-stream');
        const t0 = Date.now();
        xhr.upload.onprogress = (e) => {
          if (!e.lengthComputable) return;
          bar.style.width = Math.round((e.loaded / e.total) * 100) + '%';
          const rate = e.loaded / Math.max(1, (Date.now() - t0) / 1000);
          label.textContent = `${fmtBytes(e.loaded)} of ${fmtBytes(e.total)} · ${fmtBytes(rate)}/s`;
        };
        xhr.upload.onload = () => { label.textContent = 'Checking the file…'; };
        xhr.onload = () => {
          let data = null;
          try { data = JSON.parse(xhr.responseText); } catch { data = { detail: xhr.responseText.slice(0, 300) || `HTTP ${xhr.status}` }; }
          if (xhr.status >= 200 && xhr.status < 300) resolve(data); else reject(new ApiError(xhr.status, data));
        };
        xhr.onerror = () => reject(new Error('Upload failed (network error). If the file is big, check nginx client_max_body_size for /api/backup/upload.'));
        xhr.onabort = () => reject(new Error('Upload cancelled'));
        xhr.send(file);
      });
      closeP.close();
      toast('Uploaded');
      route();
      restoreModal(result.name, result);
    } catch (e) {
      closeP.close();
      if (e.message !== 'Upload cancelled') toastErr(e, 'Upload failed');
    }
  });
  input.click();
}

async function restoreModal(name, preloaded) {
  let info;
  try { info = preloaded || await GET(`/api/backup/files/${enc(name)}/inspect`); } catch (e) { toastErr(e); return; }
  const t = info.target;
  const toolsMissing = !t.tools.ok && /Missing/.test(t.tools.message);
  if (info.kind === 'bundle') return restoreBundleModal(info, toolsMissing);
  return restoreFileModal(info, toolsMissing);
}

async function restoreBundleModal(info, toolsMissing) {
  const m = info.manifest;
  const t = info.target;
  const roles = info.roles || [];
  const newRoles = roles.filter(r => !r.exists && !r.skipped);
  const existingRoles = roles.filter(r => r.exists && !r.skipped);
  const skippedRoles = roles.filter(r => r.skipped);
  const md5 = roles.filter(r => r.md5_password && !r.skipped);

  const doRoles = checkbox(`Recreate roles / users (${newRoles.length} new` + (existingRoles.length ? `, ${existingRoles.length} already here` : '') + ')', roles.length > 0, { disabled: !roles.length });
  const doPw = checkbox('Restore their passwords', m.includes_passwords, { disabled: !m.includes_passwords });
  const updRoles = checkbox(`Also update the ${existingRoles.length} role(s) that already exist here (attributes${m.includes_passwords ? ' and passwords' : ''})`, false, { disabled: !existingRoles.length });

  const rows = info.databases.map(d => {
    const opts = d.exists
      ? [['skip', 'Skip (keep what is here)'], ['merge', 'Merge: overwrite objects from the backup'], ...(d.protected ? [] : [['replace', 'Replace: drop and restore']])]
      : [['create', 'Create'], ['skip', 'Skip']];
    const def = d.exists ? (d.name === 'postgres' ? 'merge' : 'skip') : 'create';
    const sel = select(opts, def, { class: 'input sm' });
    const target = h('input', { class: 'input sm mono', value: d.name, title: 'Restore under a different name', style: { width: '150px' } });
    const syncT = () => { target.disabled = sel.value !== 'create'; };
    sel.addEventListener('change', syncT); syncT();
    const tr = h('tr', null,
      h('td', null, h('strong', null, d.name), d.name === 'postgres' && h('div', { class: 'faint', style: { fontSize: '11.5px' } }, 'panel settings & API keys'),
        d.comment && h('div', { class: 'faint', style: { fontSize: '11.5px' } }, d.comment)),
      h('td', { class: 'muted' }, d.owner),
      h('td', { class: 'num nowrap' }, fmtBytes(d.size_bytes)),
      h('td', null, d.exists ? h('span', { class: 'badge warn' }, d.protected ? 'exists · protected' : 'exists here') : h('span', { class: 'badge ok' }, 'new')),
      h('td', null, sel), h('td', null, target));
    return { d, sel, target, tr };
  });

  const res = await modal({
    title: 'Restore full backup',
    size: 'wide',
    body: [
      toolsMissing && h('div', { class: 'callout' }, info.target.tools.message),
      h('div', { class: 'callout info' },
        `Backup from PostgreSQL ${m.source.server_major} (${m.source.user}), made ${since(m.created_at)} ago → into PostgreSQL ${t.server_major} as ${t.user}` + (t.superuser ? ' (superuser)' : '') + '.'),
      t.server_major < m.source.server_major && h('div', { class: 'callout' }, `This server runs an older PostgreSQL (${t.server_major}) than the backup (${m.source.server_major}). Restoring to an older version can fail for newer features.`),
      h('div', { class: 'stack', style: { gap: '6px' } },
        h('h3', null, 'Roles'),
        roles.length ? [doRoles, h('div', { style: { paddingLeft: '22px' }, class: 'stack' }, doPw, updRoles)] : h('div', { class: 'muted' }, 'This backup has no roles.'),
        skippedRoles.length > 0 && h('div', { class: 'faint', style: { fontSize: '12.5px' } }, `Left untouched: ${skippedRoles.map(r => r.name).join(', ')} (the admin role on this server).`),
        md5.length > 0 && h('div', { class: 'faint', style: { fontSize: '12.5px' } }, `${md5.length} role(s) use old MD5 password hashes. They log in only if this server's pg_hba.conf allows md5.`)),
      h('div', { class: 'stack', style: { gap: '6px' } },
        h('h3', null, 'Databases'),
        h('div', { style: { overflowX: 'auto' } }, h('table', { class: 'list' },
          h('thead', null, h('tr', null, ['Database', 'Owner', 'Size', 'Here', 'Action', 'Restore as'].map(x => h('th', null, x)))),
          h('tbody', null, rows.map(x => x.tr))))),
      h('p', { class: 'faint', style: { margin: 0, fontSize: '12.5px' } }, 'Runs in the background with a live log. Errors on single objects are logged as warnings and the restore keeps going.'),
    ],
    actions: [{ label: 'Cancel' }, {
      label: 'Start restore', primary: true, onClick: async () => {
        if (toolsMissing) { toast(info.target.tools.message, 'error'); return false; }
        const dbs = rows.map(x => ({ name: x.d.name, action: x.sel.value, target: x.sel.value === 'create' ? x.target.value.trim() : null }));
        const active = dbs.filter(d => d.action !== 'skip');
        if (!active.length && !doRoles.input.checked) { toast('Nothing selected', 'error'); return false; }
        const risky = active.filter(d => d.action === 'replace' || d.action === 'merge');
        if (risky.length) {
          const ok = await confirmDanger({
            title: 'Overwrite existing databases?',
            message: risky.map(d => `${d.name}: ${d.action === 'replace' ? 'dropped and restored' : 'objects from the backup overwrite what is here'}`).join(' · '),
            typeToConfirm: 'RESTORE', confirmLabel: 'Restore',
          });
          if (!ok) return false;
        }
        return POST('/api/backup/restore', {
          file: info.name, roles: doRoles.input.checked, passwords: doPw.input.checked,
          update_existing_roles: updRoles.input.checked, databases: dbs,
        });
      },
    }],
  });
  if (res) { toast('Restore started'); go(link.backups()); }
}

async function restoreFileModal(info, toolsMissing) {
  const target = h('input', { class: 'input mono', value: info.suggested_database || '' });
  const action = select([['create', 'Create a new database'], ['replace', 'Replace: drop it first if it exists'], ['merge', 'Merge into the existing database']], 'create');
  const note = h('div', { class: 'faint', style: { fontSize: '12.5px' } });
  const sync = () => {
    const ex = (info.exists || []).includes(target.value.trim());
    note.textContent = ex ? `“${target.value.trim()}” already exists here.` : 'A new database will be created.';
    if (ex && action.value === 'create') action.value = 'merge';
  };
  target.addEventListener('input', sync); sync();
  const res = await modal({
    title: `Restore ${info.kind === 'dump' ? 'database dump' : 'SQL file'}`,
    body: [
      toolsMissing && h('div', { class: 'callout' }, info.target.tools.message),
      h('p', { class: 'mono', style: { margin: 0, fontSize: '12.5px' } }, info.name, ' · ', fmtBytes(info.size_bytes)),
      field('Restore into database', target), note, field('If it exists', action),
      info.kind === 'sql' && h('p', { class: 'faint', style: { margin: 0, fontSize: '12.5px' } }, 'The SQL file runs with psql; statements that fail are logged and skipped.'),
    ],
    actions: [{ label: 'Cancel' }, {
      label: 'Start restore', primary: true, onClick: async () => {
        if (toolsMissing) { toast(info.target.tools.message, 'error'); return false; }
        const tname = target.value.trim();
        if (!tname) { toast('Enter a database name', 'error'); return false; }
        if (action.value === 'replace' && (info.exists || []).includes(tname)) {
          if (!await confirmDanger({ title: `Drop and restore ${tname}?`, message: 'Everything currently in it is deleted first.', typeToConfirm: tname, confirmLabel: 'Replace' })) return false;
        }
        return POST('/api/backup/restore', { file: info.name, target: tname, action: action.value });
      },
    }],
  });
  if (res) { toast('Restore started'); go(link.backups()); }
}

// ============================================================ app keys (external API access)
const ACCESS_INFO = {
  read: ['Read only', 'SELECT on every table in the chosen schemas'],
  write: ['Read & write', 'SELECT, INSERT, UPDATE, DELETE — no schema changes'],
  full: ['Full', 'Everything incl. CREATE / ALTER / DROP tables in the chosen schemas'],
};
function apiBase() { return location.origin; }

async function viewKeys(r, seq) {
  setMain({ title: 'API keys', body: null, loading: true });
  const showRevoked = store.get('keysShowRevoked', false);
  const keys = await GET(`/api/keys${qs({ include_revoked: showRevoked ? 'true' : '' })}`);
  if (seq !== renderSeq) return;
  const statusBadge = (k) => h('span', { class: 'badge ' + ({ active: 'ok', expired: 'warn', revoked: 'danger' }[k.status] || '') }, k.status);
  const accessBadge = (a) => h('span', { class: 'badge ' + (a === 'full' ? 'warn' : a === 'write' ? 'accent' : '') }, ACCESS_INFO[a][0]);
  setMain({
    title: 'API keys',
    sub: 'Scoped keys for external apps. Each key is its own restricted Postgres role on one database.',
    actions: [btn('Refresh', () => route(), { icon: 'refresh' }), btn('New API key', () => newKeyModal(), { class: 'primary', icon: 'plus' })],
    body: [
      h('div', { class: 'callout info', style: { marginBottom: '16px' } },
        'API keys let external apps query one database over HTTPS: ',
        h('code', null, `POST ${apiBase()}/v1/query`), '. Each key runs as its own restricted Postgres role, so it can only reach the database and schemas you pick.'),
      h('div', { class: 'section' },
        h('div', { class: 'section-head' }, h('h3', null, 'Keys'), h('span', { class: 'count' }, keys.length),
          h('div', { class: 'actions' }, checkbox('Show revoked', showRevoked, { onchange: (e) => { store.set('keysShowRevoked', e.target.checked); route(); } }))),
        keys.length ? h('div', { style: { overflowX: 'auto' } }, h('table', { class: 'list' },
          h('thead', null, h('tr', null, ['Name', 'Database', 'Access', 'Limits', 'Last used', 'Status', ''].map(x => h('th', null, x)))),
          h('tbody', null, keys.map(k => h('tr', null,
            h('td', null, h('strong', null, k.name), h('div', { class: 'mono faint', style: { fontSize: '11.5px' } }, k.prefix)),
            h('td', null, h('a', { href: link.db(k.database) }, k.database), h('div', { class: 'faint', style: { fontSize: '12px' } }, (k.schemas || []).join(', '))),
            h('td', null, accessBadge(k.access)),
            h('td', { class: 'muted', style: { fontSize: '12.5px' } },
              h('div', null, k.rate_limit_per_min ? `${fmtNum(k.rate_limit_per_min)}/min` : 'no rate limit', ' · ', `${fmtNum(k.max_rows)} rows`),
              h('div', null, k.allowed_ips.length ? 'IPs: ' + k.allowed_ips.join(', ') : 'any IP'),
              k.expires_at && h('div', null, 'expires ' + new Date(k.expires_at).toLocaleDateString())),
            h('td', { class: 'muted nowrap', style: { fontSize: '12.5px' } }, k.last_used_at ? since(k.last_used_at) + ' ago' : 'never',
              k.last_used_ip && h('div', { class: 'mono faint' }, k.last_used_ip), k.use_count ? h('div', { class: 'faint' }, fmtNum(k.use_count) + (k.use_count === 1 ? ' call' : ' calls')) : null),
            h('td', null, statusBadge(k)),
            h('td', { class: 'actions' }, k.status !== 'revoked' && [
              btn('Usage', () => keyUsageModal(k, null), { class: 'sm' }),
              btn('Edit', () => editKeyModal(k), { class: 'sm' }),
              btn('Re-sync', async () => {
                try { const res = await POST(`/api/keys/${enc(k.id)}/sync`); toast(res.warnings.length ? 'Synced with warnings:\n' + res.warnings.join('\n') : 'Grants re-applied'); } catch (e) { toastErr(e); }
              }, { class: 'sm', title: 'Re-apply permissions, e.g. after creating tables as another user' }),
              btn('Revoke', async () => {
                if (!await confirmDanger({ title: `Revoke "${k.name}"?`, message: 'Apps using this key stop working immediately. Tables it created are handed to the database owner.', confirmLabel: 'Revoke key' })) return;
                try { const res = await DEL(`/api/keys/${enc(k.id)}`); toast('Key revoked' + (res.warnings.length ? '\n' + res.warnings.join('\n') : '')); route(); } catch (e) { toastErr(e); }
              }, { class: 'sm danger' })])))))) :
          h('div', { class: 'empty' }, 'No keys yet. ', h('a', { href: '#', onclick: (e) => { e.preventDefault(); newKeyModal(); } }, 'Create one'), ' for an app that needs the database from outside this server.')),
      h('div', { class: 'section' },
        h('div', { class: 'section-head' }, h('h3', null, 'Connect your app'),
          h('div', { class: 'desc' }, 'Swap YOUR_API_KEY for a key from above. Ready-to-paste clients for curl, Python and Node.')),
        h('div', { class: 'section-body stack', style: { gap: '10px' } }, apiGuide(null, null))),
      h('p', { class: 'faint', style: { fontSize: '12.5px' } }, 'Admin keys from API_KEYS in .env still work on /api/* (full control). Give apps these scoped keys instead. Interactive docs: ', h('a', { href: '/api/docs#/data%20API%20(app%20keys)', target: '_blank' }, '/api/docs')),
    ],
  });
}

async function newKeyModal() {
  const name = h('input', { class: 'input', placeholder: 'e.g. saathi-mobile-backend', autocomplete: 'off' });
  const dbSel = select(state.dbs.filter(d => d.can_connect && !['template0', 'template1'].includes(d.name)).map(d => d.name), state.db);
  const access = select(Object.entries(ACCESS_INFO).map(([k, v]) => [k, `${v[0]} — ${v[1]}`]), 'read');
  const schemaBox = h('div', { class: 'row', style: { gap: '6px 14px' } });
  const loadSchemas = async () => {
    clear(schemaBox).appendChild(h('span', { class: 'faint' }, 'Loading…'));
    try {
      const ss = await GET(`/api/db/${enc(dbSel.value)}/schemas`);
      clear(schemaBox); append(schemaBox, ss.map(s => checkbox(s.name, s.name === 'public')));
    } catch (e) { clear(schemaBox); toastErr(e); }
  };
  dbSel.addEventListener('change', loadSchemas); loadSchemas();
  const ips = h('input', { class: 'input mono', placeholder: 'any — or e.g. 203.0.113.7, 10.0.0.0/8' });
  const expires = select([['', 'Never'], ['30', '30 days'], ['90', '90 days'], ['180', '180 days'], ['365', '1 year']], '');
  const rate = h('input', { class: 'input', type: 'number', value: '600', min: '0' });
  const maxRows = h('input', { class: 'input', type: 'number', value: '10000', min: '1', max: '100000' });
  const res = await modal({
    title: 'New API key',
    drawer: true,
    body: [
      h('div', { class: 'grid2' }, field('Name', name, 'which app uses it'), field('Database', dbSel)),
      field('Access', access),
      field('Schemas', schemaBox),
      field('Allowed IPs', ips, 'optional, comma-separated IPs or CIDR ranges'),
      h('div', { class: 'grid2' }, field('Expires', expires), field('Requests per minute', rate, '0 = unlimited')),
      field('Max rows per query', maxRows),
    ],
    actions: [{ label: 'Cancel' }, {
      label: 'Create key', primary: true, onClick: () => POST('/api/keys', {
        name: name.value.trim(), database: dbSel.value, access: access.value,
        schemas: [...schemaBox.querySelectorAll('label.check')].filter(l => l.input && l.input.checked).map(l => l.textContent),
        allowed_ips: ips.value.split(',').map(x => x.trim()).filter(Boolean),
        expires_in_days: expires.value ? Number(expires.value) : null,
        rate_limit_per_min: Number(rate.value || 0), max_rows: Number(maxRows.value || 10000),
      }),
    }],
  });
  if (!res) return;
  if (res.warnings && res.warnings.length) toast(res.warnings.join('\n'), 'error', 'Created, with warnings');
  await keyUsageModal(res, res.key);
  route();
}

// Ready-to-paste client code for the /v1 data API, shown on the API keys page and in each key's Usage dialog.
function apiSamples(key, base) {
  const curl = `# What this key can do
curl ${base}/v1/me -H "Authorization: Bearer ${key}"

# Tables and columns it can use
curl ${base}/v1/tables -H "Authorization: Bearer ${key}"

# One statement, values passed as $1, $2…
curl -X POST ${base}/v1/query \\
  -H "Authorization: Bearer ${key}" \\
  -H "Content-Type: application/json" \\
  -d '{"sql": "SELECT * FROM users WHERE id = $1", "params": [1]}'

# Several statements, all-or-nothing
curl -X POST ${base}/v1/transaction \\
  -H "Authorization: Bearer ${key}" \\
  -H "Content-Type: application/json" \\
  -d '{"statements": [
        {"sql": "UPDATE accounts SET balance = balance - $1 WHERE id = $2", "params": [50, 1]},
        {"sql": "UPDATE accounts SET balance = balance + $1 WHERE id = $2", "params": [50, 2]}
      ]}'`;

  const py = `# pip install requests
import os
import requests

API = "${base}/v1"
KEY = os.environ.get("CENTRAL_PG_KEY", "${key}")  # keep the key in an env var


class DBError(Exception):
    def __init__(self, status, detail):
        self.status = status
        self.detail = detail if isinstance(detail, dict) else {"error": detail}
        super().__init__(f"{status}: {self.detail.get('error')}")


class CentralPG:
    def __init__(self, api=API, key=KEY, timeout=30):
        self.api = api.rstrip("/")
        self.s = requests.Session()
        self.s.headers["Authorization"] = f"Bearer {key}"
        self.timeout = timeout

    def _call(self, method, path, body=None):
        r = self.s.request(method, self.api + path, json=body, timeout=self.timeout)
        data = r.json() if r.content else {}
        if not r.ok:
            raise DBError(r.status_code, data.get("detail", r.text))
        return data

    def query(self, sql, *params, limit=None):
        """Rows as a list of dicts."""
        return self._call("POST", "/query", {"sql": sql, "params": list(params), "limit": limit})["rows"]

    def one(self, sql, *params):
        """First row or None."""
        rows = self.query(sql, *params, limit=1)
        return rows[0] if rows else None

    def execute(self, sql, *params):
        """INSERT / UPDATE / DELETE: number of rows affected."""
        return self._call("POST", "/query", {"sql": sql, "params": list(params)})["rows_affected"]

    def transaction(self, *statements):
        """statements: (sql, [params]) tuples. All succeed or none apply."""
        body = {"statements": [{"sql": s, "params": list(p)} for s, p in statements]}
        return self._call("POST", "/transaction", body)["results"]

    def tables(self):
        return self._call("GET", "/tables")

    def me(self):
        return self._call("GET", "/me")


db = CentralPG()

users = db.query("SELECT id, email FROM users WHERE created_at > $1", "2026-01-01")
user = db.one("SELECT * FROM users WHERE id = $1", 42)
new = db.one("INSERT INTO users (email) VALUES ($1) RETURNING id", "a@x.com")
n = db.execute("UPDATE users SET active = $1 WHERE id = $2", False, 42)
db.transaction(
    ("UPDATE accounts SET balance = balance - $1 WHERE id = $2", [50, 1]),
    ("UPDATE accounts SET balance = balance + $1 WHERE id = $2", [50, 2]),
)

try:
    db.query("SELECT * FROM missing_table")
except DBError as e:
    print(e.status, e.detail.get("pg_code"), e.detail.get("error"))`;

  const js = `// Node 18+ (built-in fetch). Works in Deno / Bun / edge runtimes too.
const API = "${base}/v1";
const KEY = process.env.CENTRAL_PG_KEY ?? "${key}"; // keep the key on the server, never in browser code

class DBError extends Error {
  constructor(status, detail) {
    const d = typeof detail === "object" && detail ? detail : { error: detail };
    super(\`\${status}: \${d.error}\`);
    this.status = status;
    this.detail = d;
  }
}

async function call(method, path, body) {
  const res = await fetch(API + path, {
    method,
    headers: { Authorization: \`Bearer \${KEY}\`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new DBError(res.status, data.detail ?? res.statusText);
  return data;
}

export const db = {
  /** Rows as an array of objects. */
  query: async (sql, params = [], limit) => (await call("POST", "/query", { sql, params, limit })).rows,
  /** First row or null. */
  one: async (sql, params = []) => (await db.query(sql, params, 1))[0] ?? null,
  /** INSERT / UPDATE / DELETE: number of rows affected. */
  execute: async (sql, params = []) => (await call("POST", "/query", { sql, params })).rows_affected,
  /** [[sql, params], …]: all succeed or none apply. */
  transaction: async (statements) =>
    (await call("POST", "/transaction", { statements: statements.map(([sql, params = []]) => ({ sql, params })) })).results,
  tables: () => call("GET", "/tables"),
  me: () => call("GET", "/me"),
};

// usage
const users = await db.query("SELECT id, email FROM users WHERE created_at > $1", ["2026-01-01"]);
const user = await db.one("SELECT * FROM users WHERE id = $1", [42]);
const created = await db.one("INSERT INTO users (email) VALUES ($1) RETURNING id", ["a@x.com"]);
const n = await db.execute("UPDATE users SET active = $1 WHERE id = $2", [false, 42]);
await db.transaction([
  ["UPDATE accounts SET balance = balance - $1 WHERE id = $2", [50, 1]],
  ["UPDATE accounts SET balance = balance + $1 WHERE id = $2", [50, 2]],
]);

try {
  await db.query("SELECT * FROM missing_table");
} catch (e) {
  if (e instanceof DBError) console.error(e.status, e.detail.pg_code, e.detail.error);
}`;

  const responses = `POST /v1/query  →  200
{
  "command": "SELECT",
  "columns": [{"name": "id", "type": "int4"}, {"name": "email", "type": "text"}],
  "rows": [{"id": 1, "email": "a@x.com"}],
  "row_count": 1,
  "rows_affected": null,        // set for INSERT / UPDATE / DELETE
  "truncated": false,           // true when more rows existed than limit / max_rows
  "duration_ms": 1.84
}

POST /v1/transaction  →  200
{ "results": [ …one /v1/query result per statement… ], "committed": true }

Errors  →  4xx, body: { "detail": … }
  400  bad SQL or parameter   {"detail": {"error": "relation \\"x\\" does not exist", "pg_code": "42P01", "statement": 0}}
  401  missing / wrong / revoked / expired key
  403  IP not allowed, or the key's role lacks the privilege (pg_code 42501)
  429  rate limit reached; wait for the Retry-After header

Notes
  • Values always go in "params" ($1, $2…), never pasted into the SQL string.
  • One statement per /v1/query. Use /v1/transaction for several.
  • Read-only keys run inside a READ ONLY transaction.
  • Dates/timestamps come back as ISO-8601 strings; numeric, uuid and json/jsonb as strings
    (parse json columns yourself, e.g. json.loads / JSON.parse).`;

  return { curl, Python: py, 'Node / JS': js, Responses: responses };
}

function apiGuide(k, fullKey) {
  const samples = apiSamples(fullKey || 'YOUR_API_KEY', apiBase());
  const seg = h('div', { class: 'seg' });
  const tabsEl = h('div', { class: 'row', style: { gap: '8px' } }, seg, h('span', { class: 'grow' }), btn('Copy', () => copyText(samples[current]), { class: 'sm', icon: 'copy' }));
  const pre = h('pre', { class: 'code', style: { maxHeight: '380px' } });
  let current = 'Python';
  const draw = () => {
    clear(seg);
    for (const name of Object.keys(samples)) seg.appendChild(h('button', { type: 'button', class: name === current ? 'active' : '', onclick: () => { current = name; draw(); } }, name));
    pre.textContent = samples[current];
  };
  draw();
  return [
    k && h('p', { style: { margin: 0 } }, 'Database ', h('code', null, k.database), ' · access ', h('strong', null, ACCESS_INFO[k.access][0]), ' · schemas ', h('code', null, (k.schemas || []).join(', '))),
    tabsEl, pre,
    h('div', { class: 'faint', style: { fontSize: '12.5px', lineHeight: 1.6 } },
      h('div', null, h('code', null, 'POST /v1/query'), ' — one statement, ', h('code', null, '$1, $2'), ' placeholders + ', h('code', null, 'params'), '. Optional ', h('code', null, 'limit'), ', ', h('code', null, '"row_format": "arrays"'), '.'),
      h('div', null, h('code', null, 'POST /v1/transaction'), ' — ', h('code', null, '{"statements": [{"sql": …, "params": […]}, …]}'), ', all-or-nothing.'),
      h('div', null, h('code', null, 'GET /v1/tables'), ' — tables and columns the key can use · ', h('code', null, 'GET /v1/me'), ' — key info.'),
      h('div', null, 'Auth: ', h('code', null, 'Authorization: Bearer cpk_…'), ' or ', h('code', null, 'X-API-Key: cpk_…'), '. Always pass user input through ', h('code', null, 'params'), ', never by building SQL strings.')),
  ];
}

function keyUsageModal(k, fullKey) {
  return modal({
    title: fullKey ? 'API key created' : `Using "${k.name}"`,
    size: 'wide',
    dismissable: !fullKey,
    body: [
      fullKey && field('Your API key', secretBox(fullKey)),
      fullKey && h('div', { class: 'callout' }, 'Copy it now. Only a hash is stored, so it can never be shown again. Lost it? Revoke and create a new one.'),
      ...apiGuide(k, fullKey),
    ],
    actions: [{ label: fullKey ? "I've saved it" : 'Close', primary: true }],
  });
}

async function editKeyModal(k) {
  const name = h('input', { class: 'input', value: k.name });
  const ips = h('input', { class: 'input mono', value: k.allowed_ips.join(', '), placeholder: 'any' });
  const rate = h('input', { class: 'input', type: 'number', value: String(k.rate_limit_per_min), min: '0' });
  const maxRows = h('input', { class: 'input', type: 'number', value: String(k.max_rows), min: '1' });
  const expires = select([['', 'Keep current'], ['0', 'Never'], ['30', '30 days from now'], ['90', '90 days from now'], ['365', '1 year from now']], '');
  const res = await modal({
    title: `Edit key "${k.name}"`,
    drawer: true,
    body: [field('Name', name), field('Allowed IPs', ips, 'comma-separated; empty = any'),
      h('div', { class: 'grid2' }, field('Requests per minute', rate), field('Max rows per query', maxRows)),
      field('Expiry', expires, k.expires_at ? 'currently ' + new Date(k.expires_at).toLocaleDateString() : 'currently never'),
      h('p', { class: 'faint', style: { margin: 0, fontSize: '12.5px' } }, 'Database and access level are fixed. Create a new key to change them.')],
    actions: [{ label: 'Cancel' }, {
      label: 'Save', primary: true, onClick: () => PATCH(`/api/keys/${enc(k.id)}`, {
        name: name.value.trim() || null,
        allowed_ips: ips.value.split(',').map(x => x.trim()).filter(Boolean),
        rate_limit_per_min: Number(rate.value || 0), max_rows: Number(maxRows.value || 1),
        expires_in_days: expires.value === '' ? null : Number(expires.value),
      }),
    }],
  });
  if (res) { toast('Key updated'); route(); }
}

// ============================================================ Central Redis
const R_TABS = [['browser', 'Browser'], ['console', 'Console'], ['keys', 'API keys'], ['usage', 'Usage'], ['settings', 'Settings']];
const R_TYPES = { string: 'STR', list: 'LST', hash: 'HSH', set: 'SET', zset: 'ZST', stream: 'STM' };
const rPath = (id) => `/api/redis/projects/${enc(id)}`;

function fmtTtl(s) {
  if (s == null) return '—';
  if (s < 60) return s + 's';
  if (s < 3600) return Math.floor(s / 60) + 'm ' + (s % 60) + 's';
  if (s < 86400) return Math.floor(s / 3600) + 'h ' + Math.floor((s % 3600) / 60) + 'm';
  return Math.floor(s / 86400) + 'd ' + Math.floor((s % 86400) / 3600) + 'h';
}
function fmtUptime(sec) { return since(new Date(Date.now() - sec * 1000).toISOString()); }
function typeBadge(t) { return h('span', { class: 'badge mono', title: t }, R_TYPES[t] || String(t || '—').slice(0, 3).toUpperCase()); }
function pretty(v) { return typeof v === 'string' ? v : JSON.stringify(v, null, 2); }

function redisDisabledView(st) {
  return h('div', { class: 'section' },
    h('div', { class: 'section-head' }, h('h3', null, st.enabled ? 'Cannot reach Redis' : 'Redis is not configured')),
    h('div', { class: 'section-body stack' },
      st.error && h('div', { class: 'error-box', style: { margin: 0 } }, st.error),
      h('p', { style: { margin: 0 } }, 'Set ', h('code', null, 'REDIS_URL'), ' in the server\'s ', h('code', null, '.env'), ' and redeploy:'),
      codeBlock('REDIS_URL=redis://central-redis:6379/0\n# with a password:  redis://:PASSWORD@central-redis:6379/0'),
      h('p', { class: 'muted', style: { margin: 0 } }, 'Both containers must share a Docker network:'),
      codeBlock('docker network connect proxy_network central-redis')));
}

// ---------- projects home
async function viewRedis(r, seq) {
  setMain({ title: 'Redis', loading: true });
  const [st, projects] = await Promise.all([GET('/api/redis/status'), GET('/api/redis/projects').catch(() => [])]);
  if (seq !== renderSeq) return;
  state.redisProjects = projects;
  const i = st.info || {};
  const memPct = i.maxmemory ? Math.min(100, Math.round((i.used_memory / i.maxmemory) * 100)) : null;

  const cards = st.connected ? h('div', { class: 'cards' },
    statCard('Server', 'server', [h('span', { class: 'dot' }), 'Connected'], `${st.ping_ms} ms ping · up ${fmtUptime(i.uptime_in_seconds || 0)}`),
    statCard('Redis', 'layers', i.redis_version || '—', h('span', { class: 'badges' }, h('span', { class: 'badge' }, i.role || 'master'), h('span', { class: 'badge mono' }, st.url_host))),
    statCard('Memory', 'hdd', i.used_memory_human || '—', i.maxmemory ? `of ${i.maxmemory_human} · ${i.maxmemory_policy}` : 'no maxmemory limit',
      memPct != null && h('div', { class: 'bar' }, h('i', { style: { width: memPct + '%', background: memPct > 85 ? 'var(--danger)' : '' } }))),
    statCard('Keys', 'key', fmtNum(st.dbsize), `${fmtNum(i.expired_keys)} expired · ${fmtNum(i.evicted_keys)} evicted`),
    statCard('Clients', 'activity', fmtNum(i.connected_clients), `${fmtNum(i.instantaneous_ops_per_sec)} ops/s now`),
    statCard('Hit rate', 'gauge', st.hit_rate == null ? '—' : st.hit_rate + '%', `${shortNum(i.keyspace_hits || 0)} hits · ${shortNum(i.keyspace_misses || 0)} misses`)) : redisDisabledView(st);

  const rows = projects.map(p => h('tr', null,
    h('td', null, h('a', { href: link.redisProject(p.id), class: 'name-cell mono' }, icon('layers', 14), p.id),
      p.name && p.name !== p.id && h('div', { class: 'faint small', style: { paddingLeft: '22px' } }, p.name)),
    h('td', { class: 'num' }, p.keys == null ? '—' : fmtNum(p.keys)),
    h('td', { class: 'num' }, p.bytes == null ? '—' : fmtBytes(p.bytes)),
    h('td', { class: 'num' }, p.requests_24h == null ? '—' : fmtNum(p.requests_24h),
      p.errors_24h ? h('span', { class: 'badge danger', style: { marginLeft: '6px' } }, p.errors_24h + ' err') : null),
    h('td', { class: 'num' }, p.key_count),
    h('td', { class: 'muted nowrap' }, p.last_used_at ? since(p.last_used_at) + ' ago' : 'never'),
    h('td', null, p.imported_from && h('span', { class: 'badge' }, 'imported')),
    h('td', { class: 'actions' },
      btn('Browse', () => go(link.redisProject(p.id, 'browser')), { class: 'sm ghost', icon: 'search' }),
      btn('Keys', () => go(link.redisProject(p.id, 'keys')), { class: 'sm ghost', icon: 'key' }))));

  setMain({
    title: 'Redis',
    sub: 'Central Redis: one isolated namespace per project, sk_live_ API keys, REST endpoints at /redis/{project}/…',
    badges: st.connected ? h('span', { class: 'badge ok' }, 'online') : h('span', { class: 'badge danger' }, 'offline'),
    actions: [btn('Refresh', () => route(), { icon: 'refresh' }), btn('Import from MongoDB', () => redisImportModal(), { icon: 'upload' }),
      btn('New project', () => redisNewProject(), { class: 'primary', icon: 'plus', disabled: !st.connected })],
    body: [cards,
      h('div', { class: 'section' },
        h('div', { class: 'section-head' }, h('h3', null, 'Projects'), h('span', { class: 'count' }, projects.length)),
        projects.length ? h('div', { class: 'scroll-x' }, h('table', { class: 'list' },
          h('thead', null, h('tr', null, h('th', null, 'Project'), h('th', { class: 'num' }, 'Keys'), h('th', { class: 'num' }, 'Memory'),
            h('th', { class: 'num' }, 'Requests 24h'), h('th', { class: 'num' }, 'API keys'), h('th', null, 'Last used'), h('th', null, ''), h('th', null, ''))),
          h('tbody', null, rows))) :
          h('div', { class: 'empty' }, 'No projects yet. ', h('a', { href: '#', onclick: (e) => { e.preventDefault(); redisNewProject(); } }, 'Create one'),
            ', or ', h('a', { href: '#', onclick: (e) => { e.preventDefault(); redisImportModal(); } }, 'import them'), ' from the old MongoDB.')),
      st.connected && Object.keys(st.keyspace || {}).length > 0 && h('div', { class: 'section' },
        h('div', { class: 'section-head' }, h('h3', null, 'Keyspace')),
        h('div', { class: 'kv' }, Object.entries(st.keyspace).map(([db, v]) => h('div', null, h('div', { class: 'k mono' }, db),
          h('span', { class: 'v' }, `${fmtNum(v.keys)} keys · ${fmtNum(v.expires)} with TTL`))))),
    ],
  });
}

async function redisNewProject() {
  const id = h('input', { class: 'input mono', placeholder: 'checkout_svc', autocomplete: 'off' });
  const name = h('input', { class: 'input', placeholder: 'Checkout service' });
  const desc = h('input', { class: 'input', placeholder: 'optional' });
  const res = await modal({
    title: 'New Redis project', drawer: true,
    body: [field('Project ID', id, 'lowercase letters, numbers, underscores; becomes the URL and key prefix'), field('Name', name), field('Description', desc),
      h('div', { class: 'callout info' }, 'Every key is stored as ', h('code', null, 'project_id:key'), ', so projects can never read each other\'s data. A first API key is created for you.')],
    actions: [{ label: 'Cancel' }, { label: 'Create project', primary: true, onClick: () => POST('/api/redis/projects', { project_id: id.value, name: name.value, description: desc.value }) }],
  });
  if (!res) return;
  await redisShowKey(res.api_key, res.project.id, 'Project created');
  go(link.redisProject(res.project.id, 'browser'));
}

async function redisImportModal() {
  const uri = h('input', { class: 'input mono', placeholder: 'mongodb+srv://user:pass@cluster…/  (blank = REDIS_IMPORT_MONGODB_URI)' });
  const db = h('input', { class: 'input mono', value: 'central_redis' });
  const res = await modal({
    title: 'Import from the old MongoDB',
    body: [h('p', { style: { margin: 0 } }, 'Copies every project and API key from the standalone Central Redis service. Keys are imported as their SHA-256 digests, so existing clients keep working after they switch to the new base URL. Running it again skips anything already imported.'),
      field('MONGODB_URI', uri), field('Database', db, 'MONGODB_DB of the old service')],
    actions: [{ label: 'Cancel' }, { label: 'Import', primary: true, onClick: () => POST('/api/redis/import', { mongodb_uri: uri.value, database: db.value }) }],
  });
  if (!res) return;
  toast(`Imported ${res.projects_added} project(s) and ${res.keys_added} key(s)` + (res.skipped ? ` · ${res.skipped} skipped` : ''), 'ok', 'Import finished');
  route();
}

function redisSamples(key, base) {
  const curl = `# write (value can be any JSON; ttl in seconds is optional)
curl -X POST ${base}/set/cart:42 \\
  -H "x-api-key: ${key}" \\
  -H "Content-Type: application/json" \\
  -d '{"value": {"items": 3}, "ttl": 3600}'

# read
curl ${base}/get/cart:42 -H "x-api-key: ${key}"

# list keys (SCAN; pass cursor back until "done": true)
curl "${base}/keys?pattern=cart:*" -H "x-api-key: ${key}"`;
  const py = `import os, requests

BASE = "${base}"
H = {"x-api-key": os.environ.get("CENTRAL_REDIS_KEY", "${key}")}

requests.post(f"{BASE}/set/cart:42", json={"value": {"items": 3}, "ttl": 3600}, headers=H).raise_for_status()
cart = requests.get(f"{BASE}/get/cart:42", headers=H).json()["value"]
requests.post(f"{BASE}/incr/views", json={"by": 1}, headers=H)
requests.post(f"{BASE}/hset/user:1", json={"mapping": {"name": "Asha", "plan": "pro"}}, headers=H)`;
  const js = `const BASE = "${base}";
const KEY = process.env.CENTRAL_REDIS_KEY ?? "${key}";
const call = (method, path, body) => fetch(BASE + path, {
  method, headers: { "x-api-key": KEY, "Content-Type": "application/json" },
  body: body ? JSON.stringify(body) : undefined,
}).then(r => r.ok ? r.json() : Promise.reject(r));

await call("POST", "/set/cart:42", { value: { items: 3 }, ttl: 3600 });
const { value } = await call("GET", "/get/cart:42");
await call("POST", "/lpush/queue", { values: ["job-1", "job-2"] });`;
  const ops = `Strings  GET  /get/{key}            POST /set/{key} {value, ttl?}     DELETE /delete/{key}
         POST /expire/{key} {ttl}   GET  /ttl/{key}   POST /incr/{key} {by}
         POST /mset {pairs, ttl?}   POST /mget ["k1","k2"]
Lists    POST /lpush|rpush/{key} {values}   GET /lrange/{key}?start&end   DELETE /lpop|rpop/{key}
Hashes   POST /hset/{key} {mapping}  GET /hget/{key}/{field}  GET /hgetall/{key}  DELETE /hdel/{key}/{field}
Sets     POST /sadd/{key} {members}  GET /smembers/{key}  POST /srem/{key} {members}
Keys     GET /keys?pattern&cursor&limit   GET /scan (+ type, ttl, size)   DELETE /flush

Header: x-api-key: sk_live_…  (or Authorization: Bearer sk_live_…)
Errors: 401 bad key · 404 unknown project · 409 wrong type (e.g. GET on a list) · 422 bad body`;
  return { curl, Python: py, 'Node / JS': js, Reference: ops };
}

function samplesBlock(samples) {
  const seg = h('div', { class: 'seg' });
  let current = Object.keys(samples)[0];
  const pre = h('pre', { class: 'code', style: { maxHeight: '340px' } });
  const draw = () => {
    clear(seg);
    for (const n of Object.keys(samples)) seg.appendChild(h('button', { type: 'button', class: n === current ? 'active' : '', onclick: () => { current = n; draw(); } }, n));
    pre.textContent = samples[current];
  };
  draw();
  return [h('div', { class: 'row', style: { gap: '8px' } }, seg, h('span', { class: 'grow' }), btn('Copy', () => copyText(samples[current]), { class: 'sm', icon: 'copy' })), pre];
}

function redisShowKey(key, projectId, title = 'API key created') {
  const base = location.origin + '/redis/' + projectId;
  return modal({
    title, size: 'wide', dismissable: false,
    body: [field('API key', secretBox(key)),
      h('div', { class: 'callout' }, 'Copy it now. Only a SHA-256 hash is stored, so it can never be shown again.'),
      field('Base URL', secretBox(base)), ...samplesBlock(redisSamples(key, base))],
    actions: [{ label: "I've saved it", primary: true }],
  });
}

// ---------- project page
async function viewRedisProject(r, seq) {
  const tab = R_TABS.some(t => t[0] === r.tab) ? r.tab : 'browser';
  const seg = h('div', { class: 'seg' }, R_TABS.map(([k, l]) => h('a', { href: link.redisProject(r.project, k), class: k === tab ? 'active' : '' }, l)));
  const crumbs = [['Redis', link.redis()]];
  setMain({ title: r.project, crumbs, flush: tab === 'browser' || tab === 'console', monoTitle: true, actions: [seg], loading: true });
  const p = await GET(rPath(r.project));
  if (seq !== renderSeq) return;
  const sub = `${fmtNum(p.stats.keys)}${p.stats.truncated ? '+' : ''} keys · ${fmtBytes(p.stats.bytes)} · ${fmtNum(p.usage_24h.requests)} requests in 24h`;
  const head = { title: r.project, crumbs, sub, monoTitle: true, actions: [seg], badges: p.name !== p.id ? h('span', { class: 'badge' }, p.name) : null };
  const views = { browser: redisBrowser, console: redisConsole, keys: redisKeysTab, usage: redisUsage, settings: redisSettings };
  return views[tab](p, head, seq, r);
}

async function redisBrowser(p, head, seq) {
  const g = state.redisBrowse && state.redisBrowse.project === p.id ? state.redisBrowse : (state.redisBrowse = { project: p.id, pattern: '*', type: 'all', open: null });
  const pattern = h('input', { class: 'input sm mono search', value: g.pattern, placeholder: 'pattern, e.g. user:*', 'aria-label': 'Key pattern' });
  const typeSel = select([['all', 'All types'], ['string', 'Strings'], ['list', 'Lists'], ['hash', 'Hashes'], ['set', 'Sets'], ['zset', 'Sorted sets']], g.type, { class: 'input sm', style: { width: 'auto' } });
  const tbody = h('tbody');
  const more = btn('Load more', () => load(), { class: 'sm' });
  const countEl = h('span', { class: 'muted small' });
  const gridArea = h('div', { class: 'grid-area' });
  let cursor = 0;
  let shown = 0;
  let panel = null;
  let openTr = null;

  const apply = () => { g.pattern = pattern.value.trim() || '*'; g.type = typeSel.value; reset(); };
  pattern.addEventListener('keydown', (e) => { if (e.key === 'Enter') apply(); });
  typeSel.addEventListener('change', apply);

  async function load() {
    more.disabled = true;
    try {
      const res = await GET(`${rPath(p.id)}/browse${qs({ pattern: g.pattern, cursor, limit: 100, type: g.type })}`);
      cursor = res.cursor;
      const frag = document.createDocumentFragment();
      for (const k of res.keys) {
        const tr = h('tr', { onclick: () => openKey(k.key, tr) },
          h('td', { class: 'mono' }, k.key), h('td', null, typeBadge(k.type)),
          h('td', { class: 'mono muted' }, k.persistent ? '∞' : fmtTtl(k.ttl)),
          h('td', { class: 'num muted' }, k.size == null ? '—' : fmtBytes(k.size)));
        if (g.open === k.key) setTimeout(() => openKey(k.key, tr), 0);
        frag.appendChild(tr);
      }
      tbody.appendChild(frag);
      shown += res.keys.length;
      countEl.textContent = `${fmtNum(shown)} key${shown === 1 ? '' : 's'}` + (res.done ? '' : ' · more available');
      more.style.display = res.done ? 'none' : '';
      if (!shown && res.done) tbody.appendChild(h('tr', null, h('td', { colspan: '4', class: 'faint', style: { textAlign: 'center', padding: '28px' } }, g.pattern === '*' && g.type === 'all' ? 'This project has no keys yet.' : 'No keys match.')));
    } catch (e) { toastErr(e); } finally { more.disabled = false; }
  }
  function reset() { clear(tbody); cursor = 0; shown = 0; closeKey(); load(); }

  function closeKey() { if (panel) panel.remove(); if (openTr) openTr.classList.remove('open'); panel = null; openTr = null; g.open = null; }
  async function openKey(key, tr) {
    closeKey();
    g.open = key;
    openTr = tr; if (tr) tr.classList.add('open');
    let entry = null;
    if (key != null) {
      try { entry = await GET(`${rPath(p.id)}/keys/${enc(key)}`); } catch (e) { toastErr(e); closeKey(); return; }
    }
    const isNew = !entry;
    const keyIn = h('input', { class: 'input mono', value: key || '', placeholder: 'key name', disabled: !isNew });
    const tSel = select(['string', 'list', 'hash', 'set'], entry ? entry.type : 'string', { class: 'input sm', disabled: entry && !['string', 'list', 'hash', 'set'].includes(entry.type) });
    const val = h('textarea', { class: 'input', rows: 12, spellcheck: 'false', style: { minHeight: '220px' } });
    val.value = entry ? pretty(entry.value) : '';
    const hint = h('div', { class: 'faint small' });
    const syncHint = () => { hint.textContent = { string: 'Text, or any JSON value.', list: 'JSON array, e.g. ["a", "b"]', hash: 'JSON object, e.g. {"name": "Asha"}', set: 'JSON array of members' }[tSel.value]; };
    tSel.addEventListener('change', syncHint); syncHint();
    const ttlIn = h('input', { class: 'input sm mono', type: 'number', min: '0', placeholder: 'none', value: entry && entry.ttl ? String(entry.ttl) : '' });
    const parseVal = () => {
      const raw = val.value;
      if (tSel.value === 'string') { try { const j = JSON.parse(raw); return typeof j === 'string' ? raw : j; } catch { return raw; } }
      let j;
      try { j = JSON.parse(raw || (tSel.value === 'hash' ? '{}' : '[]')); } catch { throw new Error('Value must be valid JSON for a ' + tSel.value); }
      if (tSel.value === 'hash' && (typeof j !== 'object' || Array.isArray(j) || j === null)) throw new Error('A hash needs a JSON object');
      if (tSel.value !== 'hash' && !Array.isArray(j)) throw new Error(`A ${tSel.value} needs a JSON array`);
      return j;
    };
    const save = btn(isNew ? 'Create key' : 'Save', async () => {
      const name = keyIn.value.trim();
      if (!name) { toast('Enter a key name', 'error'); return; }
      let value;
      try { value = parseVal(); } catch (e) { toast(e.message, 'error'); return; }
      save.disabled = true;
      try {
        await api('PUT', `${rPath(p.id)}/keys/${enc(name)}`, { type: tSel.value, value, ttl: ttlIn.value ? Number(ttlIn.value) : null });
        toast(isNew ? 'Key created' : 'Saved');
        g.open = name;
        reset();
      } catch (e) { toastErr(e, 'Save failed'); } finally { save.disabled = false; }
    }, { class: 'primary' });
    const meta = entry ? h('div', { class: 'kv', style: { margin: '0 -16px', borderBottom: '1px solid var(--border)' } },
      h('div', null, h('div', { class: 'k' }, 'Type'), typeBadge(entry.type)),
      h('div', null, h('div', { class: 'k' }, 'TTL'), h('span', { class: 'v' }, entry.persistent ? 'no expiry' : fmtTtl(entry.ttl))),
      h('div', null, h('div', { class: 'k' }, 'Size'), h('span', { class: 'v' }, entry.size == null ? '—' : fmtBytes(entry.size))),
      entry.length != null && h('div', null, h('div', { class: 'k' }, 'Length'), h('span', { class: 'v' }, fmtNum(entry.length) + (entry.length > 1000 ? ' (first 1,000 shown)' : '')))) : null;
    panel = h('aside', { class: 'rowpanel', 'aria-label': 'Key details' },
      h('div', { class: 'rowpanel-head' }, icon('key'), h('h2', { class: 'mono', style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, title: key || '' }, key || 'New key'),
        entry && btn('', () => copyText(pretty(entry.value)), { class: 'sm ghost icon', icon: 'copy', title: 'Copy value' }),
        btn('', closeKey, { class: 'sm ghost icon', icon: 'x', title: 'Close' })),
      h('div', { class: 'rowpanel-body stack', style: { paddingTop: '12px', gap: '12px' } },
        meta,
        isNew && field('Key', keyIn),
        h('div', { class: 'grid2' }, field('Type', tSel), field('TTL (seconds)', ttlIn, entry ? 'saving resets it' : '')),
        field('Value', val), hint,
        entry && h('div', { class: 'row', style: { gap: '6px' } },
          btn('Remove expiry', async () => { try { await POST(`${rPath(p.id)}/ttl/${enc(key)}`, { ttl: null }); toast('Expiry removed'); openKey(key, tr); } catch (e) { toastErr(e); } }, { class: 'sm', disabled: entry.persistent }),
          btn('Expire in 1h', async () => { try { await POST(`${rPath(p.id)}/ttl/${enc(key)}`, { ttl: 3600 }); toast('Expires in 1 hour'); openKey(key, tr); } catch (e) { toastErr(e); } }, { class: 'sm' }))),
      h('div', { class: 'rowpanel-foot' },
        entry && btn('', async () => {
          if (!await confirmDanger({ title: `Delete ${key}?`, message: 'The key and its value are removed immediately.' })) return;
          try { await DEL(`${rPath(p.id)}/keys/${enc(key)}`); toast('Key deleted'); reset(); } catch (e) { toastErr(e); }
        }, { class: 'danger icon', icon: 'trash', title: 'Delete key' }),
        h('span', { class: 'grow' }), save));
    gridArea.appendChild(panel);
    if (isNew) setTimeout(() => keyIn.focus(), 20);
  }

  const toolbar = h('div', { class: 'toolbar' },
    h('div', { class: 'searchbox' }, icon('search', 13), pattern), typeSel,
    btn('', () => reset(), { class: 'sm ghost icon', icon: 'refresh', title: 'Refresh' }), countEl,
    h('span', { class: 'grow' }),
    btn('Flush all', async () => {
      if (!await confirmDanger({ title: `Delete every key in ${p.id}?`, message: 'All data in this project is removed. API keys and settings stay.', typeToConfirm: p.id, confirmLabel: 'Flush project' })) return;
      try { const res = await POST(`${rPath(p.id)}/flush`); toast(`Deleted ${fmtNum(res.deleted)} keys`); reset(); } catch (e) { toastErr(e); }
    }, { class: 'sm danger', icon: 'trash' }),
    btn('New key', () => openKey(null, null), { class: 'sm primary', icon: 'plus' }));
  gridArea.appendChild(h('div', { class: 'grid-wrap' },
    h('table', { class: 'grid clickable' },
      h('thead', null, h('tr', null, ['Key', 'Type', 'TTL', 'Size'].map(x => h('th', null, h('div', { class: 'h', style: { cursor: 'default' } }, h('span', { class: 'n' }, x)))))),
      tbody),
    h('div', { style: { padding: '12px 20px' } }, more)));
  setMain(Object.assign({}, head, { flush: true, body: [toolbar, gridArea] }));
  load();
}

const CONSOLE_BODIES = {
  set: { value: { hello: 'world' }, ttl: 3600 }, expire: { ttl: 60 }, incr: { by: 1 },
  mset: { pairs: { a: 1, b: 2 } }, mget: { keys: ['a', 'b'] }, lpush: { values: ['x'] }, rpush: { values: ['x'] },
  lrange: { start: 0, end: -1 }, hset: { mapping: { field: 'value' } }, sadd: { members: ['x'] }, srem: { members: ['x'] },
  keys: { pattern: '*', cursor: 0, limit: 50 }, scan: { pattern: '*', cursor: 0, limit: 50 },
};

async function redisConsole(p, head, seq) {
  const ops = state.redisOps || (state.redisOps = await GET('/api/redis/console/operations'));
  if (seq !== renderSeq) return;
  const opSel = h('select', { class: 'input sm mono', style: { width: 'auto' } },
    Object.entries(ops.groups).map(([g, list]) => h('optgroup', { label: g }, list.map(o => h('option', { value: o }, o)))));
  opSel.value = store.get('rconsole:op', 'get');
  const keyIn = h('input', { class: 'input sm mono', placeholder: 'key', style: { width: '240px' } });
  const fieldIn = h('input', { class: 'input sm mono', placeholder: 'field', style: { width: '160px' } });
  const bodyIn = h('textarea', { class: 'editor', spellcheck: 'false', style: { height: '150px', minHeight: '110px' } });
  const reqLine = h('span', { class: 'mono small muted' });
  const runBtn = btn('Send', () => run(), { class: 'sm primary', icon: 'play', title: (IS_MAC ? '⌘' : 'Ctrl') + ' + Enter' });
  const out = h('div', { class: 'results' }, h('div', { class: 'loading' }, h('span', { class: 'faint' }, 'Runs exactly like the public API, and is counted in Usage.')));
  const sync = () => {
    const spec = ops.specs[opSel.value];
    keyIn.style.display = spec.needs_key ? '' : 'none';
    fieldIn.style.display = spec.path.includes('{field}') ? '' : 'none';
    const b = CONSOLE_BODIES[opSel.value];
    bodyIn.style.display = b ? '' : 'none';
    if (b && bodyIn.dataset.op !== opSel.value) { bodyIn.value = JSON.stringify(b, null, 2); bodyIn.dataset.op = opSel.value; }
    reqLine.textContent = `${spec.method} /redis/${p.id}${spec.path.replace('{key}', keyIn.value || '{key}').replace('{field}', fieldIn.value || '{field}')}`;
    store.set('rconsole:op', opSel.value);
  };
  opSel.addEventListener('change', sync); keyIn.addEventListener('input', sync); fieldIn.addEventListener('input', sync);
  const onKey = (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey || e.target.tagName === 'INPUT')) { e.preventDefault(); run(); } };
  [bodyIn, keyIn, fieldIn].forEach(x => x.addEventListener('keydown', onKey));
  sync();

  async function run() {
    let body = {};
    if (bodyIn.style.display !== 'none' && bodyIn.value.trim()) {
      try { body = JSON.parse(bodyIn.value); } catch { toast('Body must be valid JSON', 'error'); return; }
    }
    if (opSel.value === 'flush' && !await confirmDanger({ title: `Flush ${p.id}?`, message: 'Every key in this project is deleted.', typeToConfirm: p.id, confirmLabel: 'Flush' })) return;
    runBtn.disabled = true;
    try {
      const res = await POST(`${rPath(p.id)}/console`, { operation: opSel.value, key: keyIn.value, field: fieldIn.value, body });
      const ok = res.status < 400;
      clear(out).appendChild(h('div', { class: 'result-meta' },
        h('span', { class: ok ? 'ok' : '', style: ok ? null : { color: 'var(--danger)', fontWeight: 600 } }, (ok ? '✓ ' : '✕ ') + res.status),
        h('span', { class: 'mono' }, res.method + ' ' + res.path), h('span', null, res.duration_ms + ' ms'), h('span', { class: 'grow' }),
        btn('Copy', () => copyText(JSON.stringify(res.result, null, 2)), { class: 'sm', icon: 'copy' })));
      out.appendChild(h('pre', { class: 'code', style: { margin: '14px 20px', maxHeight: 'none' } }, JSON.stringify(res.result, null, 2)));
    } catch (e) { clear(out).appendChild(h('div', { class: 'error-box' }, e instanceof ApiError ? e.full : String(e))); } finally { runBtn.disabled = false; }
  }

  setMain(Object.assign({}, head, {
    flush: true,
    body: h('div', { class: 'sql-layout' },
      h('div', { class: 'editor-wrap' },
        h('div', { class: 'editor-bar', style: { borderBottom: '1px solid var(--border)' } }, opSel, keyIn, fieldIn, runBtn, h('span', { class: 'grow' }), reqLine),
        bodyIn),
      out),
  }));
  (keyIn.style.display !== 'none' ? keyIn : bodyIn).focus();
}

async function redisKeysTab(p, head, seq) {
  const keys = await GET(`${rPath(p.id)}/api-keys`);
  if (seq !== renderSeq) return;
  const base = location.origin + '/redis/' + p.id;
  const newKey = async () => {
    const name = h('input', { class: 'input', placeholder: 'e.g. production backend' });
    const res = await modal({ title: 'New API key', body: field('Name', name), actions: [{ label: 'Cancel' }, { label: 'Create key', primary: true, onClick: () => POST(`${rPath(p.id)}/api-keys`, { name: name.value }) }] });
    if (res) { await redisShowKey(res.api_key, p.id); route(); }
  };
  setMain(Object.assign({}, head, {
    body: [
      h('div', { class: 'section' },
        h('div', { class: 'section-head' }, h('h3', null, 'API keys'), h('span', { class: 'count' }, keys.length),
          h('div', { class: 'actions' }, btn('New API key', newKey, { class: 'sm primary', icon: 'plus' }))),
        keys.length ? h('div', { class: 'scroll-x' }, h('table', { class: 'list' },
          h('thead', null, h('tr', null, ['Name', 'Key', 'Created', 'Last used', ''].map(x => h('th', null, x)))),
          h('tbody', null, keys.map(k => h('tr', null,
            h('td', null, h('strong', null, k.name)),
            h('td', { class: 'mono muted' }, k.masked),
            h('td', { class: 'muted nowrap' }, since(k.created_at) + ' ago', k.rotated_at && h('div', { class: 'faint small' }, 'rotated ' + since(k.rotated_at) + ' ago')),
            h('td', { class: 'muted nowrap' }, k.last_used_at ? since(k.last_used_at) + ' ago' : 'never'),
            h('td', { class: 'actions' },
              btn('Rotate', async () => {
                if (!await confirmDanger({ title: `Rotate "${k.name}"?`, message: 'A new key replaces this one. Clients using the old key stop working immediately.', confirmLabel: 'Rotate' })) return;
                try { const res = await POST(`${rPath(p.id)}/api-keys/${enc(k.id)}/rotate`); await redisShowKey(res.api_key, p.id, 'Key rotated'); route(); } catch (e) { toastErr(e); }
              }, { class: 'sm' }),
              btn('Revoke', async () => {
                if (!await confirmDanger({ title: `Revoke "${k.name}"?`, message: 'Clients using this key get 401 immediately.', confirmLabel: 'Revoke' })) return;
                try { await DEL(`${rPath(p.id)}/api-keys/${enc(k.id)}`); toast('Key revoked'); route(); } catch (e) { toastErr(e); }
              }, { class: 'sm danger' }))))))) :
          h('div', { class: 'empty' }, 'No keys. Create one to call this project from an app.')),
      h('div', { class: 'section' },
        h('div', { class: 'section-head' }, h('h3', null, 'Connect your app'), h('div', { class: 'desc' }, 'Base URL ', h('code', null, base), '. Swap YOUR_API_KEY for a key from above.')),
        h('div', { class: 'section-body stack', style: { gap: '10px' } }, samplesBlock(redisSamples('YOUR_API_KEY', base)))),
    ],
  }));
}

function barChart(points) {
  const W = 900, H = 160, pad = 24;
  const max = Math.max(1, ...points.map(p => p.requests));
  const bw = (W - pad) / Math.max(1, points.length);
  const bars = points.map((p, i) => {
    const hReq = (p.requests / max) * (H - 30);
    const hErr = (p.errors / max) * (H - 30);
    const x = pad + i * bw + 1;
    return `<g><title>${new Date(p.at).toLocaleString()}\n${p.requests} requests, ${p.errors} errors, avg ${p.avg_ms} ms</title>` +
      `<rect x="${x}" y="${H - 20 - hReq}" width="${Math.max(1, bw - 2)}" height="${hReq}" rx="2" fill="var(--accent)" opacity=".85"/>` +
      (p.errors ? `<rect x="${x}" y="${H - 20 - hErr}" width="${Math.max(1, bw - 2)}" height="${hErr}" rx="2" fill="var(--danger)"/>` : '') + '</g>';
  }).join('');
  const lbl = (p) => p.at.length <= 10 ? p.at.slice(5) : new Date(p.at).getHours() + ':00';
  const ticks = points.length ? [0, Math.floor(points.length / 2), points.length - 1].map(i => `<text x="${pad + i * bw + bw / 2}" y="${H - 4}" text-anchor="middle" font-size="10" fill="var(--faint)">${lbl(points[i])}</text>`).join('') : '';
  return h('div', { style: { width: '100%' }, html: `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" preserveAspectRatio="none" role="img" aria-label="Requests over time">` +
    `<text x="0" y="12" font-size="10" fill="var(--faint)">${fmtNum(max)}</text><line x1="${pad}" x2="${W}" y1="${H - 20}" y2="${H - 20}" stroke="var(--border)"/>${bars}${ticks}</svg>` });
}

async function redisUsage(p, head, seq, r) {
  const range = store.get('rusage:range', '24h');
  const u = await GET(`${rPath(p.id)}/usage${qs({ range })}`);
  if (seq !== renderSeq) return;
  const s = u.summary;
  const rangeSeg = h('div', { class: 'seg' }, ['24h', '7d', '30d'].map(x => h('button', { type: 'button', class: x === range ? 'active' : '', onclick: () => { store.set('rusage:range', x); route(); } }, x)));
  const entryRow = (e) => h('tr', null,
    h('td', { class: 'muted nowrap' }, since(new Date(e.t).toISOString()) + ' ago'),
    h('td', { class: 'mono' }, e.m), h('td', { class: 'mono' }, e.p),
    h('td', null, h('span', { class: 'badge ' + (e.s >= 400 ? 'danger' : 'ok') }, e.s)),
    h('td', { class: 'num muted' }, e.d + ' ms'), h('td', { class: 'muted' }, e.e || ''));
  const logTable = (rows, empty) => rows.length ? h('div', { class: 'scroll-x' }, h('table', { class: 'list' },
    h('thead', null, h('tr', null, ['When', 'Method', 'Path', 'Status', 'Time', 'Error'].map(x => h('th', null, x)))),
    h('tbody', null, rows.map(entryRow)))) : h('div', { class: 'empty' }, empty);
  setMain(Object.assign({}, head, {
    body: [
      h('div', { class: 'row', style: { marginBottom: '16px' } }, rangeSeg, h('span', { class: 'faint small' }, 'Percentiles are histogram bucket edges, so they are upper bounds.')),
      h('div', { class: 'cards' },
        statCard('Requests', 'activity', fmtNum(s.requests), `${fmtNum(s.errors)} errors · ${s.error_rate}%`),
        statCard('Avg latency', 'gauge', s.avg_ms + ' ms', `p50 ≤ ${s.percentiles.p50} ms`),
        statCard('p95 / p99', 'gauge', `${s.percentiles.p95} / ${s.percentiles.p99}`, 'milliseconds'),
        statCard('Keys', 'key', fmtNum(p.stats.keys), fmtBytes(p.stats.bytes) + (p.stats.exact ? '' : ' (estimated)'))),
      h('div', { class: 'section' }, h('div', { class: 'section-head' }, h('h3', null, 'Requests'), h('div', { class: 'desc' }, 'Blue: all requests · red: errors')),
        h('div', { class: 'section-body' }, barChart(u.series))),
      h('div', { class: 'cols' },
        h('div', { class: 'section' }, h('div', { class: 'section-head' }, h('h3', null, 'Operations')),
          Object.keys(s.operations).length ? h('table', { class: 'list' }, h('tbody', null, Object.entries(s.operations).map(([o, n]) => h('tr', null,
            h('td', { class: 'mono' }, o), h('td', null, h('div', { class: 'size-cell' }, h('div', { class: 'bar' }, h('i', { style: { width: (n / Math.max(...Object.values(s.operations))) * 100 + '%' } })), h('span', null, fmtNum(n)))))))) :
            h('div', { class: 'empty' }, 'No requests in this range.')),
        h('div', { class: 'section' }, h('div', { class: 'section-head' }, h('h3', null, 'Largest keys')),
          u.top_keys.length ? h('table', { class: 'list' }, h('tbody', null, u.top_keys.map(k => h('tr', null,
            h('td', { class: 'mono' }, k.key), h('td', null, typeBadge(k.type)), h('td', { class: 'num' }, fmtBytes(k.size)))))) :
            h('div', { class: 'empty' }, 'No keys.'))),
      h('div', { class: 'section' }, h('div', { class: 'section-head' }, h('h3', null, 'Recent errors'), h('span', { class: 'count' }, u.errors.length)), logTable(u.errors, 'No errors recorded.')),
      h('div', { class: 'section' }, h('div', { class: 'section-head' }, h('h3', null, 'Recent requests'), h('span', { class: 'count' }, u.recent.length)), logTable(u.recent, 'No requests yet.')),
    ],
  }));
  void r;
}

async function redisSettings(p, head) {
  const name = h('input', { class: 'input', value: p.name });
  const desc = h('input', { class: 'input', value: p.description || '' });
  const ttl = h('input', { class: 'input mono', type: 'number', min: '0', value: String(p.default_ttl || 0) });
  const applyTtl = checkbox('Apply the default TTL to keys written from the browser without one', p.apply_default_ttl);
  const saveBtn = btn('Save changes', async () => {
    saveBtn.disabled = true;
    try {
      await PATCH(rPath(p.id), { name: name.value, description: desc.value, default_ttl: Number(ttl.value || 0), apply_default_ttl: applyTtl.input.checked });
      toast('Saved'); route();
    } catch (e) { toastErr(e); } finally { saveBtn.disabled = false; }
  }, { class: 'primary' });
  setMain(Object.assign({}, head, {
    body: [
      h('div', { class: 'section' }, h('div', { class: 'section-head' }, h('h3', null, 'Project')),
        h('div', { class: 'section-body stack', style: { maxWidth: '640px' } },
          field('Project ID', secretBox(p.id), 'fixed: it is the URL and the key prefix'),
          field('Base URL', secretBox(p.base_url)),
          h('div', { class: 'grid2' }, field('Name', name), field('Default TTL (seconds)', ttl, '0 = none')),
          field('Description', desc), applyTtl, h('div', null, saveBtn))),
      h('div', { class: 'section', style: { borderColor: 'var(--danger)' } },
        h('div', { class: 'section-head' }, h('h3', { style: { color: 'var(--danger)' } }, 'Danger zone')),
        h('div', { class: 'kv' },
          h('div', null, h('div', { class: 'k' }, 'Flush all keys', h('small', null, 'Deletes every key in this project. API keys and settings stay.')),
            btn('Flush', async () => {
              if (!await confirmDanger({ title: `Flush ${p.id}?`, message: 'Every key in this project is deleted.', typeToConfirm: p.id, confirmLabel: 'Flush' })) return;
              try { const res = await POST(`${rPath(p.id)}/flush`); toast(`Deleted ${fmtNum(res.deleted)} keys`); route(); } catch (e) { toastErr(e); }
            }, { class: 'sm danger' })),
          h('div', null, h('div', { class: 'k' }, 'Delete project', h('small', null, 'Removes all data, metrics and API keys. Clients get 404.')),
            btn('Delete', async () => {
              if (!await confirmDanger({ title: `Delete project ${p.id}?`, message: 'All keys, metrics and API keys are permanently removed.', typeToConfirm: p.id, confirmLabel: 'Delete project' })) return;
              try { const res = await DEL(rPath(p.id)); toast(`Project deleted (${fmtNum(res.keys_deleted)} keys removed)`); go(link.redis()); } catch (e) { toastErr(e); }
            }, { class: 'sm danger solid' })))),
    ],
  }));
}

// ============================================================ connection guide
function copyField(label, value) {
  return h('div', { class: 'copy-field' }, h('label', null, label), h('span', { title: value }, value),
    btn('', () => copyText(value), { class: 'sm ghost icon', icon: 'copy', title: 'Copy' }));
}
function codeBlock(text) {
  const b = btn('', () => copyText(text), { class: 'sm icon', icon: 'copy', title: 'Copy' });
  Object.assign(b.style, { position: 'absolute', top: '6px', right: '6px' });
  return h('div', { style: { position: 'relative' } }, h('pre', { class: 'code' }, text), b);
}

async function viewConnect(r, seq) {
  setMain({ title: 'Connection guide', body: null, loading: true });
  const c = await GET('/api/connection-info');
  if (seq !== renderSeq) return;
  const db = state.db || c.database;
  const site = location.hostname;
  const card = (ic, title, desc, ...body) => h('div', { class: 'section guide-card' },
    h('div', { class: 'section-head' }, icon(ic, 18), h('h3', null, title), h('div', { class: 'desc' }, desc)),
    h('div', { class: 'section-body' }, body));

  setMain({
    title: 'Connection guide',
    sub: 'How apps, scripts and SQL clients reach this server. Port 5432 is never exposed to the internet.',
    actions: [btn('Create API key', () => go(link.keys()), { icon: 'key' }), btn('API reference', () => window.open('/api/docs', '_blank'), { icon: 'external' })],
    body: [
      h('div', { class: 'section' },
        h('div', { class: 'section-head' }, h('h3', null, 'Connection details')),
        h('div', { class: 'section-body copy-grid' },
          copyField('Panel', location.origin),
          copyField('Data API', location.origin + '/v1'),
          copyField('Redis API', location.origin + '/redis/{project}'),
          copyField('DB host', `${c.host}:${c.port}`),
          copyField('Database', db),
          c.public_host && copyField('Public host', `${c.public_host}:${c.public_port || 5432}`))),
      h('div', { class: 'guide-grid' },
        card('server', 'Containers on the same server', 'Fastest. Join the same Docker network and use the container name.',
          h('ol', { class: 'steps' },
            h('li', null, 'Put the app on the same Docker network as Postgres (', h('code', null, 'proxy_network'), ').'),
            h('li', null, 'Create a database with its own owner user under ', h('a', { href: link.databases() }, 'Databases'), '.'),
            h('li', null, 'Set the app\'s ', h('code', null, 'DATABASE_URL'), ':')),
          codeBlock(`postgresql://USER:PASSWORD@${c.host}:${c.port}/${db}`)),
        card('key', 'HTTP data API with an API key', 'For apps outside this server: scoped to one database, revocable, rate-limited.',
          h('ol', { class: 'steps' },
            h('li', null, 'Create a key under ', h('a', { href: link.keys() }, 'API keys'), ' (read, write or full access).'),
            h('li', null, 'Call the API from your backend, never from browser or mobile code.')),
          codeBlock(`curl -X POST ${location.origin}/v1/query \\\n  -H "Authorization: Bearer cpk_…" \\\n  -H "Content-Type: application/json" \\\n  -d '{"sql": "SELECT now()", "params": []}'`)),
        card('terminal', 'DBeaver / psql over an SSH tunnel', 'Full SQL client features. Needs 5432 bound to 127.0.0.1 on the server.',
          h('ol', { class: 'steps' },
            h('li', null, 'New connection → PostgreSQL. Host ', h('code', null, 'localhost'), ', port ', h('code', null, '5432'), ', database ', h('code', null, db), '.'),
            h('li', null, 'SSH tab: tick ', h('strong', null, 'Use SSH Tunnel'), ', host ', h('code', null, site), ', port 22, public-key auth.'),
            h('li', null, 'Leave SSL off (the tunnel encrypts), then Test Connection.')),
          h('div', { class: 'faint small' }, 'Same thing from a terminal:'),
          codeBlock(`ssh -N -L 15432:127.0.0.1:5432 user@${site}\npsql "postgresql://USER:PASSWORD@localhost:15432/${db}"`)),
        card('layers', 'Central Redis API', 'Key-value storage per project over HTTPS, with sk_live_ keys from Redis projects.',
          h('ol', { class: 'steps' },
            h('li', null, 'Create a project under ', h('a', { href: link.redis() }, 'Redis projects'), '; its first key is shown once.'),
            h('li', null, 'Send it as ', h('code', null, 'x-api-key'), '. Keys are stored as ', h('code', null, 'project:key'), ' in the shared Redis.')),
          codeBlock(`curl -X POST ${location.origin}/redis/PROJECT/set/cart:42 \\\n  -H "x-api-key: sk_live_…" -H "Content-Type: application/json" \\\n  -d '{"value": {"items": 3}, "ttl": 3600}'`)),
        card('shield', 'Tailscale', 'Private network between your own machines, with no SSH step.',
          h('ol', { class: 'steps' },
            h('li', null, 'Publish Postgres on the server\'s Tailscale IP only: ', h('code', null, 'ports: ["100.x.y.z:5432:5432"]'), '.'),
            h('li', null, 'Connect from any device on your tailnet to ', h('code', null, '100.x.y.z:5432'), ' as a plain connection.')),
          h('div', { class: 'callout' }, 'Docker-published ports bypass ufw. Never publish 5432 on 0.0.0.0; filter in the DOCKER-USER chain if you ever must.'))),
    ],
  });
}

// ============================================================ database home
async function viewDb(r, seq) {
  setMain({ title: r.db, crumbs: [['Databases', link.databases()]], body: null, loading: true });
  const [schemas, exts, own] = await Promise.all([GET(`/api/db/${enc(r.db)}/schemas`), GET(`/api/db/${enc(r.db)}/extensions`),
    GET(`/api/db/${enc(r.db)}/ownership`).catch(() => null), loadDatabases().catch(() => null)]);
  state.schemas = schemas;
  if (seq !== renderSeq) return;
  renderSidebar();
  const installed = exts.filter(e => e.installed_version);
  const available = exts.filter(e => !e.installed_version);
  const extSel = select(available.map(e => [e.name, `${e.name} ${e.default_version || ''}`]), null, { class: 'input sm', style: { width: '220px' } });

  const tablesSection = h('div', { class: 'section' },
    h('div', { class: 'section-head' }, h('h3', null, 'Tables in ', h('code', null, state.schema)), h('span', { class: 'count' }, state.tables.length),
      h('div', { class: 'actions' }, btn('New table', () => newTableModal(), { class: 'sm primary', icon: 'plus' }))),
    state.tables.length ? h('div', { style: { overflowX: 'auto' } }, h('table', { class: 'list' },
      h('thead', null, h('tr', null, h('th', null, 'Name'), h('th', null, 'Type'), h('th', { class: 'num' }, 'Rows (est.)'), h('th', { class: 'num' }, 'Size'), h('th', null, 'Comment'), h('th', null, ''))),
      h('tbody', null, state.tables.map(t => h('tr', null,
        h('td', null, h('a', { href: link.table(r.db, state.schema, t.name), style: { fontWeight: 600 } }, t.name)),
        h('td', null, h('span', { class: 'badge' }, { r: 'table', p: 'partitioned', v: 'view', m: 'mat. view', f: 'foreign' }[t.kind] || t.kind)),
        h('td', { class: 'num' }, t.kind === 'v' ? '—' : fmtNum(t.row_estimate)), h('td', { class: 'num' }, fmtBytes(t.size_bytes)),
        h('td', { class: 'muted' }, t.comment || ''),
        h('td', { class: 'actions' }, btn('Data', () => go(link.table(r.db, state.schema, t.name, 'data')), { class: 'sm' }),
          btn('Structure', () => go(link.table(r.db, state.schema, t.name, 'structure')), { class: 'sm' }))))))) :
      h('div', { class: 'empty' }, 'No tables yet. ', h('a', { href: '#', onclick: (e) => { e.preventDefault(); newTableModal(); } }, 'Create the first one')));

  const schemaSection = h('div', { class: 'section' },
    h('div', { class: 'section-head' }, h('h3', null, 'Schemas'), h('div', { class: 'actions' }, btn('New schema', () => newSchemaModal(r.db), { class: 'sm', icon: 'plus' }))),
    h('table', { class: 'list' }, h('thead', null, h('tr', null, ['Name', 'Owner', 'Tables', ''].map(x => h('th', null, x)))),
      h('tbody', null, schemas.map(s => h('tr', null,
        h('td', null, h('a', { href: '#', onclick: async (e) => { e.preventDefault(); state.schema = s.name; store.set('schema', s.name); await refreshTables(); route(); } }, s.name), s.name === state.schema && h('span', { class: 'badge accent', style: { marginLeft: '6px' } }, 'selected')),
        h('td', { class: 'muted' }, s.owner), h('td', null, s.tables),
        h('td', { class: 'actions' },
          btn('Rename', () => renameSchema(r.db, s.name), { class: 'sm' }),
          btn('Drop', () => dropSchema(r.db, s), { class: 'sm danger' })))))));

  const extSection = h('div', { class: 'section' },
    h('div', { class: 'section-head' }, h('h3', null, 'Extensions'),
      h('div', { class: 'actions' }, available.length ? [extSel, btn('Install', async () => {
        try { await POST(`/api/db/${enc(r.db)}/extensions`, { name: extSel.value }); toast(`Installed ${extSel.value}`); route(); } catch (e) { toastErr(e, 'Install failed'); }
      }, { class: 'sm' })] : null)),
    h('table', { class: 'list' }, h('tbody', null, installed.map(e => h('tr', null,
      h('td', { style: { width: '200px' } }, h('strong', null, e.name), ' ', h('span', { class: 'faint' }, e.installed_version)),
      h('td', { class: 'muted' }, e.comment),
      h('td', { class: 'actions' }, e.name !== 'plpgsql' && btn('Remove', async () => {
        if (!await confirmDanger({ title: `Remove extension ${e.name}?`, message: 'Objects that depend on it will block removal.', confirmLabel: 'Remove' })) return;
        try { await DEL(`/api/db/${enc(r.db)}/extensions/${enc(e.name)}`); toast('Removed'); route(); } catch (err) { toastErr(err); }
      }, { class: 'sm danger' })))))));

  const dbInfo = state.dbs.find(d => d.name === r.db) || {};
  setMain({
    title: r.db,
    crumbs: [['Databases', link.databases()]],
    tabs: dbTabs(r.db, 'db'),
    actions: [
      btn('Relationships', () => go(link.diagram(r.db, state.schema)), { icon: 'share' }),
      btn('SQL console', () => go(link.sql(r.db)), { icon: 'sql' }),
      btn('Backup', () => backupModal(r.db), { icon: 'download' }),
      btn('New table', () => newTableModal(), { class: 'primary', icon: 'plus' }),
    ],
    body: [
      h('div', { class: 'cards' },
        h('div', { class: 'card' }, h('div', { class: 'k' }, 'Size'), h('div', { class: 'v' }, fmtBytes(dbInfo.size_bytes))),
        h('div', { class: 'card' }, h('div', { class: 'k' }, 'Owner'), h('div', { class: 'v', style: { fontSize: '17px' } }, dbInfo.owner || '—')),
        h('div', { class: 'card' }, h('div', { class: 'k' }, 'Schemas'), h('div', { class: 'v' }, schemas.length)),
        h('div', { class: 'card' }, h('div', { class: 'k' }, 'Connections'), h('div', { class: 'v' }, dbInfo.connections ?? '—'))),
      own && own.mismatched ? h('div', { class: 'callout', style: { marginBottom: '18px', display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' } },
        h('span', { class: 'grow' }, h('strong', null, `${own.mismatched} object(s) aren't owned by ${own.database_owner}`),
          ` (${Object.entries(own.by_owner).map(([o, n]) => `${n} by ${o}`).join(', ')}). ${own.database_owner} can't ALTER or DROP them, so its migrations will fail with "must be owner".`),
        btn(`Transfer all to ${own.database_owner}`, () => transferOwnership(r.db, own), { class: 'sm primary' }),
        btn('Details', () => go(link.access(r.db)), { class: 'sm' })) : null,
      tablesSection, schemaSection, extSection,
    ],
  });
}

async function newSchemaModal(db) {
  const name = h('input', { class: 'input mono' });
  const res = await modal({
    title: 'New schema', body: field('Name', name),
    actions: [{ label: 'Cancel' }, { label: 'Create', primary: true, onClick: () => POST(`/api/db/${enc(db)}/schemas`, { name: name.value.trim() }) }],
  });
  if (res) { toast(`Schema ${res.name} created`); state.schema = res.name; store.set('schema', res.name); await loadSchemaAndTables(); route(); }
}
async function renameSchema(db, s) {
  const name = h('input', { class: 'input mono', value: s });
  const res = await modal({
    title: `Rename schema ${s}`, body: field('New name', name),
    actions: [{ label: 'Cancel' }, { label: 'Rename', primary: true, onClick: () => PATCH(`/api/db/${enc(db)}/schemas/${enc(s)}`, { new_name: name.value.trim() }) }],
  });
  if (res) { if (state.schema === s) state.schema = res.name; await loadSchemaAndTables(); route(); }
}
async function dropSchema(db, s) {
  const cascade = checkbox('CASCADE — also drop every table and object inside it', false);
  const ok = await confirmDanger({ title: `Drop schema ${s.name}?`, message: `It contains ${s.tables} table(s).`, typeToConfirm: s.tables ? s.name : null, extra: cascade, confirmLabel: 'Drop schema' });
  if (!ok) return;
  try { await DEL(`/api/db/${enc(db)}/schemas/${enc(s.name)}${qs({ cascade: cascade.input.checked ? 'true' : '' })}`); toast('Schema dropped'); await loadSchemaAndTables(); route(); } catch (e) { toastErr(e); }
}

// ============================================================ create table
const COMMON_TYPES = ['bigint', 'integer', 'smallint', 'bigserial', 'serial', 'numeric(12,2)', 'real', 'double precision', 'boolean',
  'text', 'varchar(255)', 'char(1)', 'uuid', 'jsonb', 'json', 'date', 'timestamptz', 'timestamp', 'time', 'interval',
  'bytea', 'inet', 'cidr', 'text[]', 'integer[]', 'bigint[]', 'uuid[]', 'tsvector', 'vector(1536)'];
function typeInput(value = '') {
  const id = 'types-dl';
  if (!document.getElementById(id)) document.body.appendChild(h('datalist', { id }, COMMON_TYPES.map(t => h('option', { value: t }))));
  return h('input', { class: 'input sm mono', list: id, value, placeholder: 'type', autocomplete: 'off', spellcheck: 'false' });
}

async function newTableModal() {
  if (!state.db) return;
  const schemaSel = select(state.schemas.map(s => s.name), state.schema);
  const name = h('input', { class: 'input mono', placeholder: 'table_name', autocomplete: 'off' });
  const comment = h('input', { class: 'input', placeholder: 'optional' });
  const list = h('div', { class: 'coldefs' });
  const rows = [];
  const addRow = (def = {}) => {
    const r = {
      name: h('input', { class: 'input sm mono', value: def.name || '', placeholder: 'column_name', autocomplete: 'off' }),
      type: typeInput(def.type || ''),
      pk: h('input', { type: 'checkbox', checked: def.pk }),
      nn: h('input', { type: 'checkbox', checked: def.nn }),
      uq: h('input', { type: 'checkbox', checked: def.uq }),
      id: h('input', { type: 'checkbox', checked: def.id }),
      def: h('input', { class: 'input sm mono', value: def.def || '', placeholder: 'default, e.g. now()' }),
    };
    const lab = (inp, t) => h('label', { class: 'check', title: t }, inp);
    r.el = h('div', { class: 'coldef' }, r.name, r.type, lab(r.pk, 'Primary key'), lab(r.nn, 'Not null'), lab(r.uq, 'Unique'), lab(r.id, 'Identity (auto-increment)'), r.def,
      btn('', () => { r.el.remove(); rows.splice(rows.indexOf(r), 1); }, { class: 'sm ghost icon', icon: 'x', title: 'Remove column' }));
    rows.push(r); list.appendChild(r.el);
    return r;
  };
  addRow({ name: 'id', type: 'bigint', pk: true, id: true });
  addRow({ name: 'created_at', type: 'timestamptz', nn: true, def: 'now()' });
  addRow({});
  const preview = h('pre', { class: 'code', style: { display: 'none' } });
  const body = () => ({
    schema: schemaSel.value, name: name.value.trim(), comment: comment.value || null,
    columns: rows.filter(r => r.name.value.trim()).map(r => ({
      name: r.name.value.trim(), type: r.type.value.trim(), primary_key: r.pk.checked, nullable: !r.nn.checked,
      unique: r.uq.checked, identity: r.id.checked, default: r.def.value.trim() || null,
    })),
  });
  const res = await modal({
    title: `New table in ${state.db}`,
    size: 'wide',
    drawer: true,
    body: [
      h('div', { class: 'grid2' }, field('Schema', schemaSel), field('Table name', name)),
      h('div', { class: 'stack', style: { gap: '6px' } },
        h('div', { class: 'coldef-head' }, h('span', null, 'Column'), h('span', null, 'Type'), h('span', { class: 'c' }, 'PK'), h('span', { class: 'c', title: 'Not null' }, 'NN'), h('span', { class: 'c', title: 'Unique' }, 'UQ'), h('span', { class: 'c', title: 'Identity (auto-increment)' }, 'Auto'), h('span', null, 'Default'), h('span')),
        list,
        h('div', null, btn('Add column', () => addRow({}).name.focus(), { class: 'sm', icon: 'plus' }))),
      field('Comment', comment),
      h('p', { class: 'faint', style: { margin: 0, fontSize: '12.5px' } }, 'Foreign keys, checks and indexes can be added from the Structure tab once the table exists. Defaults are SQL expressions: use quotes for text, e.g. ', h('code', null, "'pending'"), '.'),
      preview,
    ],
    actions: [
      {
        label: 'Preview SQL', left: true, onClick: async () => {
          const r = await POST(`/api/db/${enc(state.db)}/tables/preview`, body());
          preview.textContent = r.sql; preview.style.display = '';
          return false;
        },
      },
      { label: 'Cancel' },
      { label: 'Create table', primary: true, onClick: () => POST(`/api/db/${enc(state.db)}/tables`, body()) },
    ],
  });
  if (!res) return;
  toast(`Table ${res.name} created`);
  state.schema = res.schema; store.set('schema', res.schema);
  await loadSchemaAndTables();
  go(link.table(state.db, res.schema, res.name, 'structure'));
}

// ============================================================ table view
const KIND_NAME = { r: 'table', p: 'partitioned', v: 'view', m: 'mat. view', f: 'foreign' };
async function viewTable(r, seq) {
  const seg = h('div', { class: 'seg' },
    ['data', 'structure', 'ddl'].map(t => h('a', { href: link.table(r.db, r.schema, r.table, t), class: r.tab === t ? 'active' : '' }, { data: 'Data', structure: 'Structure', ddl: 'Definition' }[t])));
  const crumbs = [[r.db, link.db(r.db)], [r.schema, link.db(r.db)]];
  if (r.tab === 'structure') return viewStructure(r, seq, seg, crumbs);
  if (r.tab === 'ddl') return viewDdl(r, seq, seg, crumbs);
  return viewData(r, seq, seg, crumbs);
}
const tblPath = (r) => `/api/db/${enc(r.db)}/tables/${enc(r.schema)}/${enc(r.table)}`;
const FILTER_OPS = [['eq', '='], ['neq', '≠'], ['lt', '<'], ['lte', '≤'], ['gt', '>'], ['gte', '≥'], ['contains', 'contains'], ['ilike', 'ILIKE'], ['like', 'LIKE'], ['not_like', 'NOT LIKE'], ['in', 'in (a,b,c)'], ['is_null', 'is null'], ['not_null', 'is not null']];

// ---------- data grid
async function viewData(r, seq, seg, crumbs) {
  const key = `${r.db}|${r.schema}|${r.table}`;
  const g = state.grids[key] || (state.grids[key] = { limit: store.get('pageSize', 50), offset: 0, sort: null, order: 'asc', q: '', filters: [], showFilters: false, openKey: null });
  g.selected = new Map();
  const tbl = state.tables.find(t => t.name === r.table) || {};
  const title = `${r.schema}.${r.table}`;
  const kindBadge = h('span', { class: 'badge' }, KIND_NAME[tbl.kind] || 'table');
  const queryBtn = btn('Query', () => { store.set('sql:' + r.db, `SELECT *\nFROM ${qi(r.schema)}.${qi(r.table)}\nLIMIT 100;`); go(link.sql(r.db)); }, { icon: 'terminal' });

  setMain({ title, crumbs, badges: kindBadge, flush: true, monoTitle: true, actions: [seg, queryBtn], body: null, loading: true });
  let data;
  try {
    data = await GET(`${tblPath(r)}/rows${qs({
      limit: g.limit, offset: g.offset, sort: g.sort, order: g.order, q: g.q,
      filters: activeFilters(g).length ? JSON.stringify(activeFilters(g)) : null,
    })}`);
  } catch (e) {
    if (seq !== renderSeq) return;
    if (e.status === 400 && (g.filters.length || g.sort)) { g.filters = []; g.sort = null; toastErr(e, 'Filter reset'); return route(); }
    throw e;
  }
  if (seq !== renderSeq) return;

  const cols = data.columns;
  const pk = data.primary_key;
  const rowKey = (row) => pk.length ? JSON.stringify(pk.map(k => row[k])) : row.__ctid;

  // --- toolbar
  const search = h('input', { class: 'input sm search', placeholder: 'Search rows…', value: g.q, 'aria-label': 'Search rows', onkeydown: (e) => { if (e.key === 'Enter') { g.q = search.value; g.offset = 0; route(); } } });
  const nf = activeFilters(g).length;
  const toolbar = h('div', { class: 'toolbar' },
    h('div', { class: 'searchbox' }, icon('search', 13), search),
    btn(nf ? `Filters (${nf})` : 'Filter', () => { g.showFilters = !g.showFilters; if (g.showFilters && !g.filters.length) g.filters.push({ column: cols[0].name, op: 'eq', value: '' }); route(); }, { class: 'sm' + (nf ? ' primary' : ''), icon: 'filter' }),
    g.sort && h('span', { class: 'chip' }, icon('chevron', 12), g.sort, h('span', { class: 'op' }, g.order.toUpperCase()), h('button', { title: 'Clear sort', onclick: () => { g.sort = null; g.offset = 0; route(); } }, icon('x', 12))),
    btn('', () => route(), { class: 'sm ghost icon', icon: 'refresh', title: 'Refresh' }),
    h('span', { class: 'grow' }),
    btn('Export CSV', () => download(`${tblPath(r)}/export`), { class: 'sm', icon: 'download' }),
    data.editable && btn('Import CSV', () => importCsvModal(r, cols), { class: 'sm', icon: 'upload' }),
    data.editable && btn('Insert row', () => insertRow(), { class: 'sm primary', icon: 'plus' }));

  // --- active filters as chips, or the filter editor
  let filtersEl = null;
  if (g.showFilters) {
    filtersEl = h('div', { class: 'filters' },
      g.filters.map((f, i) => {
        const val = h('input', { class: 'input sm val mono', value: f.value ?? '', placeholder: 'value', oninput: (e) => { f.value = e.target.value; }, onkeydown: (e) => { if (e.key === 'Enter') { g.offset = 0; g.showFilters = false; route(); } } });
        const opSel = select(FILTER_OPS, f.op, { class: 'input sm', onchange: (e) => { f.op = e.target.value; val.style.display = f.op.endsWith('null') ? 'none' : ''; } });
        val.style.display = f.op.endsWith('null') ? 'none' : '';
        return h('div', { class: 'frow' },
          h('span', { class: 'faint small', style: { width: '42px' } }, i ? 'and' : 'where'),
          select(cols.map(c => c.name), f.column, { class: 'input sm mono', onchange: (e) => { f.column = e.target.value; } }),
          opSel, val,
          btn('', () => { g.filters.splice(i, 1); if (!g.filters.length) g.showFilters = false; g.offset = 0; route(); }, { class: 'sm ghost icon', icon: 'x', title: 'Remove' }));
      }),
      h('div', { class: 'frow' },
        h('span', { style: { width: '42px' } }),
        btn('Add condition', () => { g.filters.push({ column: cols[0].name, op: 'eq', value: '' }); route(); }, { class: 'sm', icon: 'plus' }),
        btn('Apply', () => { g.offset = 0; g.showFilters = false; route(); }, { class: 'sm primary' }),
        g.filters.length ? btn('Clear all', () => { g.filters = []; g.showFilters = false; g.offset = 0; route(); }, { class: 'sm ghost' }) : null));
  } else if (nf) {
    const opLabel = Object.fromEntries(FILTER_OPS);
    filtersEl = h('div', { class: 'chips' }, h('span', { class: 'lbl' }, 'Filters'),
      activeFilters(g).map(f => h('span', { class: 'chip' }, f.column, h('span', { class: 'op' }, opLabel[f.op] || f.op), !f.op.endsWith('null') && h('span', { class: 'val' }, `'${f.value}'`),
        h('button', { title: 'Remove filter', onclick: () => { g.filters.splice(g.filters.indexOf(f), 1); g.offset = 0; route(); } }, icon('x', 12)))),
      btn('Edit', () => { g.showFilters = true; route(); }, { class: 'sm ghost', icon: 'plus' }));
  }

  // --- selection bar
  const selbar = h('div', { class: 'selbar', style: { display: 'none' } });
  const updateSel = () => {
    const n = g.selected.size;
    selbar.style.display = n ? '' : 'none';
    if (!n) return;
    clear(selbar);
    append(selbar, [
      h('span', null, `${n} row${n > 1 ? 's' : ''} selected`),
      btn('Export selection', () => exportRows([...g.selected.values()]), { class: 'sm ghost', icon: 'download' }),
      data.editable && btn('Delete selected', () => deleteSelected(), { class: 'sm danger', icon: 'trash' }),
      h('span', { class: 'grow' }),
      btn('Clear selection', () => { headChk.checked = false; headChk.dispatchEvent(new Event('change')); }, { class: 'sm ghost', icon: 'x' }),
    ]);
  };

  // --- grid
  const gridArea = h('div', { class: 'grid-area' });
  let panel = null;
  let openTr = null;
  const headChk = h('input', { type: 'checkbox', 'aria-label': 'Select all' });
  const tbody = h('tbody');
  const chks = [];
  const frag = document.createDocumentFragment();
  data.rows.forEach((row, i) => {
    const chk = h('input', { type: 'checkbox', 'aria-label': 'Select row', onclick: (e) => e.stopPropagation() });
    const tr = h('tr', { onclick: () => openRow(row, tr, g.offset + i + 1) },
      h('td', { class: 'chk', onclick: (e) => { if (e.target !== chk) chk.click(); e.stopPropagation(); } }, chk),
      h('td', { class: 'rn' }, g.offset + i + 1),
      cols.map(c => {
        const v = row[c.name];
        if (v == null) return h('td', { class: 'null' }, 'NULL');
        let cls = '';
        if (c.category === 'N') cls = 'numv';
        if (c.category === 'B') cls = v === 'true' ? 'bool-t' : 'bool-f';
        return h('td', { class: cls, title: v.length > 40 ? v.slice(0, 2000) : null }, v.length > 300 ? v.slice(0, 300) + '…' : v);
      }));
    chk.addEventListener('change', () => {
      if (chk.checked) g.selected.set(rowKey(row), row); else g.selected.delete(rowKey(row));
      tr.classList.toggle('sel', chk.checked);
      headChk.checked = g.selected.size === data.rows.length && data.rows.length > 0;
      updateSel();
    });
    chks.push(chk);
    if (g.openKey && rowKey(row) === g.openKey) setTimeout(() => openRow(row, tr, g.offset + i + 1), 0);
    frag.appendChild(tr);
  });
  tbody.appendChild(frag);
  headChk.addEventListener('change', () => { chks.forEach(c => { if (c.checked !== headChk.checked) { c.checked = headChk.checked; c.dispatchEvent(new Event('change')); } }); });

  const thead = h('thead', null, h('tr', null,
    h('th', { class: 'chk' }, headChk),
    h('th', null, h('div', { class: 'h', style: { cursor: 'default' } }, h('span', { class: 'n' }, '#'), h('span', { class: 't' }, ' '))),
    cols.map(c => h('th', null, h('div', {
      class: 'h', title: 'Sort by ' + c.name,
      onclick: () => {
        if (g.sort !== c.name) { g.sort = c.name; g.order = 'asc'; } else if (g.order === 'asc') g.order = 'desc'; else { g.sort = null; }
        g.offset = 0; route();
      },
    },
    h('span', { class: 'n' }, c.name, c.primary_key && h('span', { class: 'pk', title: 'Primary key' }, 'PK'), g.sort === c.name && h('span', { class: 'arrow' }, g.order === 'asc' ? '↑' : '↓')),
    h('span', { class: 't' }, c.type))))));
  gridArea.appendChild(h('div', { class: 'grid-wrap' },
    data.rows.length ? h('table', { class: 'grid clickable' }, thead, tbody) :
      h('div', { class: 'loading', style: { flexDirection: 'column' } }, g.q || nf ? 'No rows match.' : 'This table is empty.', data.editable && btn('Insert row', () => insertRow(), { class: 'sm', icon: 'plus' }))));

  // --- pager
  const from = data.rows.length ? g.offset + 1 : 0;
  const to = g.offset + data.rows.length;
  const pages = Math.max(1, Math.ceil(data.total / g.limit));
  const page = Math.floor(g.offset / g.limit) + 1;
  const pageSize = select(['25', '50', '100', '250', '500', '1000'], String(g.limit), {
    class: 'input sm', 'aria-label': 'Rows per page', onchange: (e) => { g.limit = Number(e.target.value); store.set('pageSize', g.limit); g.offset = 0; route(); },
  });
  const pager = h('div', { class: 'pager' },
    h('span', null, 'Rows ', h('strong', null, `${fmtNum(from)}–${fmtNum(to)}`), ` of ${data.total_exact ? '' : '~'}${fmtNum(data.total)}`),
    !data.editable && h('span', { class: 'badge' }, 'read-only'),
    data.editable && !pk.length && h('span', { class: 'badge warn', title: 'Rows are identified by their physical location (ctid). Add a primary key for reliable editing.' }, 'no primary key'),
    h('span', { class: 'grow' }),
    h('span', null, 'Per page'), pageSize,
    btn('', () => { g.offset = Math.max(0, g.offset - g.limit); route(); }, { class: 'sm icon', icon: 'chevron', title: 'Previous page', disabled: g.offset === 0 }),
    h('span', { class: 'nowrap' }, `Page ${fmtNum(page)} of ${data.total_exact ? '' : '~'}${fmtNum(pages)}`),
    btn('', () => { g.offset += g.limit; route(); }, { class: 'sm icon', icon: 'chevron', title: 'Next page', disabled: to >= data.total || data.rows.length < g.limit }),
    h('span', { class: 'vsep' }),
    h('span', { class: 'ok' }, '● '), h('span', null, `${data.duration_ms} ms`));
  pager.querySelector('[title="Previous page"] svg').style.transform = 'rotate(180deg)';

  const sub = `${data.total_exact ? '' : '~'}${fmtNum(data.total)} rows · ${cols.length} columns` + (tbl.size_bytes != null ? ` · ${fmtBytes(tbl.size_bytes)}` : '');
  setMain({ title, crumbs, badges: kindBadge, sub, flush: true, monoTitle: true, actions: [seg, queryBtn], body: [toolbar, filtersEl, selbar, gridArea, pager] });

  function closeRow() {
    if (panel) panel.remove();
    if (openTr) openTr.classList.remove('open');
    panel = null; openTr = null; g.openKey = null;
  }
  function openRow(row, tr, n) {
    closeRow();
    g.openKey = rowKey(row);
    openTr = tr; tr.classList.add('open');
    const form = rowForm(data, row);
    const ident = pk.length ? { key: Object.fromEntries(pk.map(k => [k, row[k]])) } : { ctid: row.__ctid };
    const save = btn('Save changes', async () => {
      const values = form.collect();
      if (!Object.keys(values).length) { toast('No changes'); return; }
      save.disabled = true;
      try { await PATCH(`${tblPath(r)}/rows`, Object.assign({}, ident, { values })); toast('Row saved'); route(); } catch (e) { toastErr(e, 'Save failed'); } finally { save.disabled = false; }
    }, { class: 'primary' });
    panel = h('aside', { class: 'rowpanel', 'aria-label': 'Row details' },
      h('div', { class: 'rowpanel-head' }, icon('file'), h('h2', null, `Row ${fmtNum(n)}`),
        btn('JSON', () => copyText(JSON.stringify(Object.fromEntries(Object.entries(row).filter(([k]) => k !== '__ctid')), null, 2)), { class: 'sm', icon: 'copy', title: 'Copy row as JSON' }),
        btn('', closeRow, { class: 'sm ghost icon', icon: 'x', title: 'Close' })),
      h('div', { class: 'rowpanel-body' }, form.body),
      data.editable && h('div', { class: 'rowpanel-foot' },
        btn('', async () => {
          if (!await confirmDanger({ title: 'Delete this row?', message: 'This cannot be undone.' })) return;
          try { await DEL(`${tblPath(r)}/rows`, pk.length ? { keys: [ident.key] } : { ctids: [row.__ctid] }); toast('Row deleted'); closeRow(); route(); } catch (e) { toastErr(e, 'Delete failed'); }
        }, { class: 'danger icon', icon: 'trash', title: 'Delete row' }),
        btn('Duplicate', () => {
          const copy = Object.assign({}, row);
          for (const c of data.columns) if (c.primary_key && (c.identity || c.default)) delete copy[c.name];
          rowEditorPrefilled(r, data, copy);
        }, { icon: 'copy' }),
        h('span', { class: 'grow' }),
        save));
    gridArea.appendChild(panel);
  }

  async function insertRow() {
    const form = rowForm(data, null);
    const res = await modal({
      title: `Insert into ${r.table}`, drawer: true, body: form.body,
      actions: [{ label: 'Cancel' }, { label: 'Insert row', primary: true, onClick: () => POST(`${tblPath(r)}/rows`, { values: form.collect() }) }],
    });
    if (res) { toast('Row inserted'); route(); }
  }

  function exportRows(rows) {
    const q = (s) => /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    const lines = [cols.map(c => q(c.name)).join(',')].concat(rows.map(row => cols.map(c => row[c.name] == null ? '' : q(String(row[c.name]))).join(',')));
    const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }));
    const a = h('a', { href: url, download: `${r.table}-selection.csv` }); document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function deleteSelected() {
    const n = g.selected.size;
    if (!n) return;
    const ok = await confirmDanger({ title: `Delete ${n} row${n > 1 ? 's' : ''}?`, message: 'This cannot be undone.', confirmLabel: 'Delete' });
    if (!ok) return;
    const rowsSel = [...g.selected.values()];
    const payload = pk.length ? { keys: rowsSel.map(row => Object.fromEntries(pk.map(k => [k, row[k]]))) } : { ctids: rowsSel.map(row => row.__ctid) };
    try { const res = await DEL(`${tblPath(r)}/rows`, payload); toast(`Deleted ${res.deleted} row(s)`); route(); } catch (e) { toastErr(e, 'Delete failed'); }
  }
}
function activeFilters(g) {
  return g.filters.filter(f => f.column && (f.op.endsWith('null') || (f.value != null && f.value !== '')));
}
function qi(name) { return /^[a-z_][a-z0-9_]*$/.test(name) ? name : '"' + name.replace(/"/g, '""') + '"'; }

// ---------- row form (used by the row panel and the insert drawer)
function rowForm(data, row) {
  const isNew = !row;
  const fields = [];
  const body = h('div', null, data.columns.map(c => {
    const generated = c.generated === 's' || c.identity === 'a';
    const hasDefault = c.default != null || c.identity || c.generated;
    const cur = row ? row[c.name] : null;
    let input;
    if (c.category === 'B') {
      input = select([['true', 'true'], ['false', 'false']], cur ?? 'true', { class: 'input sm mono' });
    } else {
      input = h('textarea', { class: 'input', rows: 1, spellcheck: 'false', value: cur ?? '' });
      const grow = () => { input.style.height = 'auto'; input.style.height = Math.min(260, Math.max(32, input.scrollHeight + 2)) + 'px'; };
      input.addEventListener('input', grow);
      setTimeout(grow, 0);
    }
    if (!data.editable) input.disabled = true;
    const nullBox = c.nullable && data.editable ? h('input', { type: 'checkbox', checked: !isNew && cur == null }) : null;
    const defBox = isNew && hasDefault ? h('input', { type: 'checkbox', checked: true }) : null;
    const wrap = h('div', { class: 'edit-field' },
      h('div', { class: 'fhead' }, h('span', null, c.name), c.primary_key && h('span', { class: 'pk' }, 'PK'), h('span', { class: 'ty' }, c.type + (c.nullable ? '' : ' · not null'))),
      input,
      (defBox || nullBox) && h('div', { class: 'opts' },
        defBox && h('label', { class: 'check' }, defBox, 'use default'),
        nullBox && h('label', { class: 'check' }, nullBox, 'NULL')));
    const sync = () => {
      const off = (nullBox && nullBox.checked) || (defBox && defBox.checked) || (!isNew && generated) || !data.editable;
      input.disabled = !!off;
      wrap.classList.toggle('is-null', !!off && data.editable);
    };
    nullBox && nullBox.addEventListener('change', () => { if (nullBox.checked && defBox) defBox.checked = false; sync(); });
    defBox && defBox.addEventListener('change', () => { if (defBox.checked && nullBox) nullBox.checked = false; sync(); });
    input.addEventListener('input', () => { if (defBox) defBox.checked = false; if (nullBox) nullBox.checked = false; sync(); });
    if (isNew && generated) { input.disabled = true; if (defBox) defBox.disabled = true; }
    sync();
    fields.push({ c, input, nullBox, defBox, generated, orig: cur });
    return wrap;
  }));
  const collect = () => {
    const values = {};
    for (const f of fields) {
      if (f.generated) continue;
      if (f.defBox && f.defBox.checked) continue;
      const v = f.nullBox && f.nullBox.checked ? null : f.input.value;
      if (!isNew && v === f.orig) continue;
      values[f.c.name] = v;
    }
    return values;
  };
  return { body, collect };
}

async function rowEditorPrefilled(r, data, values) {
  // Insert dialog with values copied from another row
  const res = await modal({
    title: `Insert copy into ${r.table}`,
    size: 'mid',
    body: h('div', { class: 'stack' },
      h('p', { class: 'muted', style: { margin: 0 } }, 'Edit the JSON below, then insert. Columns you remove use their default.'),
      h('textarea', { class: 'input', rows: 14, id: 'dup-json', value: JSON.stringify(Object.fromEntries(Object.entries(values).filter(([k]) => k !== '__ctid')), null, 2) })),
    actions: [{ label: 'Cancel' }, {
      label: 'Insert', primary: true, onClick: async () => {
        let v;
        try { v = JSON.parse(document.getElementById('dup-json').value); } catch { toast('Invalid JSON', 'error'); return false; }
        return POST(`${tblPath(r)}/rows`, { values: v });
      },
    }],
  });
  if (res) { toast('Row inserted'); route(); }
}

async function importCsvModal(r, cols) {
  const file = h('input', { type: 'file', accept: '.csv,text/csv', class: 'input', style: { paddingTop: '4px' } });
  const header = checkbox('First line is a header (columns matched by name)', true);
  const delim = h('input', { class: 'input mono', value: ',', maxlength: '1', style: { width: '70px' } });
  const trunc = checkbox('Empty the table first (TRUNCATE)');
  const res = await modal({
    title: `Import CSV into ${r.table}`,
    body: [field('CSV file', file), header, field('Delimiter', delim), trunc,
      h('p', { class: 'faint', style: { margin: 0, fontSize: '12.5px' } }, 'Columns: ', cols.map(c => c.name).join(', '), '. The import runs in one transaction — any bad row cancels the whole file.')],
    actions: [{ label: 'Cancel' }, {
      label: 'Import', primary: true, onClick: async () => {
        if (!file.files[0]) { toast('Choose a file first', 'error'); return false; }
        const fd = new FormData();
        fd.append('file', file.files[0]);
        fd.append('header', header.input.checked ? 'true' : 'false');
        fd.append('delimiter', delim.value || ',');
        fd.append('truncate_first', trunc.input.checked ? 'true' : 'false');
        return api('POST', `${tblPath(r)}/import`, fd);
      },
    }],
  });
  if (res) { toast(`Imported ${fmtNum(res.imported)} rows`); route(); }
}

// ---------- structure
async function viewStructure(r, seq, seg, crumbs) {
  setMain({ title: r.table, crumbs, actions: [seg], body: null, loading: true });
  const t = await GET(tblPath(r));
  if (seq !== renderSeq) return;
  const isTable = t.kind === 'r' || t.kind === 'p';
  const st = t.stats;
  const P = tblPath(r);
  const reload = () => route();

  const colSection = h('div', { class: 'section' },
    h('div', { class: 'section-head' }, h('h3', null, 'Columns'), h('span', { class: 'count' }, t.columns.length),
      h('div', { class: 'actions' }, isTable && btn('Add column', () => columnModal(r, null, reload), { class: 'sm primary', icon: 'plus' }))),
    h('div', { style: { overflowX: 'auto' } }, h('table', { class: 'list' },
      h('thead', null, h('tr', null, ['#', 'Name', 'Type', 'Nullable', 'Default', 'Comment', ''].map(x => h('th', null, x)))),
      h('tbody', null, t.columns.map(c => h('tr', null,
        h('td', { class: 'faint' }, c.position),
        h('td', null, h('strong', null, c.name), ' ', c.primary_key && h('span', { class: 'badge warn' }, 'PK'), ' ', c.identity && h('span', { class: 'badge' }, 'identity'), c.generated === 's' && h('span', { class: 'badge' }, 'generated')),
        h('td', { class: 'mono' }, c.type),
        h('td', null, c.nullable ? h('span', { class: 'muted' }, 'yes') : h('span', { class: 'badge' }, 'NOT NULL')),
        h('td', { class: 'mono muted', style: { maxWidth: '260px', overflow: 'hidden', textOverflow: 'ellipsis' }, title: c.default || '' }, c.default || ''),
        h('td', { class: 'muted' }, c.comment || ''),
        h('td', { class: 'actions' }, isTable && [
          btn('Edit', () => columnModal(r, c, reload), { class: 'sm' }),
          btn('Drop', async () => {
            const cascade = checkbox('CASCADE (also drop dependent views/constraints)');
            if (!await confirmDanger({ title: `Drop column ${c.name}?`, message: 'All data in this column is deleted.', extra: cascade, confirmLabel: 'Drop column' })) return;
            try { await DEL(`${P}/columns/${enc(c.name)}${qs({ cascade: cascade.input.checked ? 'true' : '' })}`); toast('Column dropped'); reload(); } catch (e) { toastErr(e); }
          }, { class: 'sm danger' })])))))));

  const idxSection = t.kind !== 'v' && h('div', { class: 'section' },
    h('div', { class: 'section-head' }, h('h3', null, 'Indexes'), h('span', { class: 'count' }, t.indexes.length),
      h('div', { class: 'actions' }, btn('Add index', () => indexModal(r, t, reload), { class: 'sm', icon: 'plus' }))),
    t.indexes.length ? h('div', { style: { overflowX: 'auto' } }, h('table', { class: 'list' }, h('tbody', null, t.indexes.map(ix => h('tr', null,
      h('td', null, h('strong', null, ix.name), ' ', ix.is_primary ? h('span', { class: 'badge warn' }, 'primary') : ix.is_unique && h('span', { class: 'badge accent' }, 'unique')),
      h('td', { class: 'mono muted' }, ix.definition.replace(/^CREATE (UNIQUE )?INDEX \S+ ON \S+ /, '')),
      h('td', { class: 'num nowrap' }, fmtBytes(ix.size_bytes)),
      h('td', { class: 'actions' }, ix.backs_constraint ? h('span', { class: 'faint', style: { fontSize: '12px' } }, 'via constraint') : btn('Drop', async () => {
        if (!await confirmDanger({ title: `Drop index ${ix.name}?`, message: 'Queries that rely on it may get slower.', confirmLabel: 'Drop index' })) return;
        try { await DEL(`/api/db/${enc(r.db)}/indexes/${enc(r.schema)}/${enc(ix.name)}`); toast('Index dropped'); reload(); } catch (e) { toastErr(e); }
      }, { class: 'sm danger' }))))))) : h('div', { class: 'empty' }, 'No indexes'));

  const TYPE = { p: ['primary key', 'warn'], u: ['unique', 'accent'], c: ['check', ''], f: ['foreign key', 'ok'], x: ['exclusion', ''], t: ['trigger', ''] };
  const conSection = isTable && h('div', { class: 'section' },
    h('div', { class: 'section-head' }, h('h3', null, 'Constraints'), h('span', { class: 'count' }, t.constraints.length),
      h('div', { class: 'actions' }, btn('Add constraint', () => constraintModal(r, t, reload), { class: 'sm', icon: 'plus' }))),
    t.constraints.length ? h('table', { class: 'list' }, h('tbody', null, t.constraints.map(k => h('tr', null,
      h('td', null, h('strong', null, k.name)),
      h('td', null, h('span', { class: 'badge ' + (TYPE[k.type] || ['', ''])[1] }, (TYPE[k.type] || [k.type])[0])),
      h('td', { class: 'mono muted' }, k.definition),
      h('td', { class: 'actions' }, btn('Drop', async () => {
        if (!await confirmDanger({ title: `Drop constraint ${k.name}?`, message: 'The rule stops being enforced.', confirmLabel: 'Drop constraint' })) return;
        try { await DEL(`${P}/constraints/${enc(k.name)}`); toast('Constraint dropped'); reload(); } catch (e) { toastErr(e); }
      }, { class: 'sm danger' })))))) : h('div', { class: 'empty' }, 'No constraints'),
    t.referenced_by.length ? h('div', { class: 'section-body', style: { borderTop: '1px solid var(--border)' } },
      h('div', { class: 'muted', style: { fontSize: '12.5px', marginBottom: '6px' } }, 'Referenced by'),
      t.referenced_by.map(x => h('div', { class: 'mono', style: { fontSize: '12px' } }, x.from_table, ' — ', x.definition))) : null);

  const tableActions = h('div', { class: 'section' },
    h('div', { class: 'section-head' }, h('h3', null, 'Manage')),
    h('div', { class: 'section-body row' },
      btn('Rename / move', () => renameTableModal(r, t), { icon: 'edit' }),
      btn('Comment', async () => {
        const c = h('input', { class: 'input', value: st.comment || '' });
        const ok = await modal({ title: 'Table comment', body: field('Comment', c), actions: [{ label: 'Cancel' }, { label: 'Save', primary: true, onClick: () => PATCH(P, { comment: c.value }) }] });
        if (ok) { toast('Saved'); reload(); }
      }),
      (t.kind === 'r' || t.kind === 'p' || t.kind === 'm') && btn('VACUUM ANALYZE', async () => { try { await POST(`${P}/maintenance${qs({ action: 'vacuum_analyze' })}`); toast('Vacuum + analyze done'); reload(); } catch (e) { toastErr(e); } }),
      t.kind === 'm' && btn('Refresh view', async () => { try { await POST(`${P}/maintenance${qs({ action: 'refresh' })}`); toast('Refreshed'); } catch (e) { toastErr(e); } }),
      h('span', { class: 'grow' }),
      isTable && btn('Truncate', async () => {
        const restart = checkbox('Restart identity / sequences', true);
        const cascade = checkbox('CASCADE (also truncate tables that reference this one)');
        if (!await confirmDanger({ title: `Empty ${r.table}?`, message: 'Deletes every row. The table structure stays.', typeToConfirm: r.table, extra: h('div', { class: 'stack', style: { gap: '6px' } }, restart, cascade), confirmLabel: 'Truncate' })) return;
        try { await POST(`${P}/truncate`, { restart_identity: restart.input.checked, cascade: cascade.input.checked }); toast('Table emptied'); refreshTables(); reload(); } catch (e) { toastErr(e); }
      }, { class: 'danger' }),
      btn('Drop ' + ({ v: 'view', m: 'view' }[t.kind] || 'table'), async () => {
        const cascade = checkbox('CASCADE (also drop views and foreign keys that depend on it)');
        if (!await confirmDanger({ title: `Drop ${r.schema}.${r.table}?`, message: 'The table and all its data are permanently deleted.', typeToConfirm: r.table, extra: cascade, confirmLabel: 'Drop' })) return;
        try { await DEL(`${P}${qs({ cascade: cascade.input.checked ? 'true' : '' })}`); toast('Dropped'); await refreshTables(); go(link.db(r.db)); } catch (e) { toastErr(e); }
      }, { class: 'danger solid' })));

  setMain({
    title: r.table, crumbs,
    badges: h('span', { class: 'badge' }, KIND_NAME[t.kind] || t.kind),
    sub: (st.comment ? st.comment + ' · ' : '') + `${r.schema}.${r.table} · owner ${st.owner}`,
    actions: [seg],
    body: [
      h('div', { class: 'cards' },
        h('div', { class: 'card' }, h('div', { class: 'k' }, 'Rows (estimate)'), h('div', { class: 'v' }, t.kind === 'v' ? '—' : fmtNum(st.row_estimate))),
        h('div', { class: 'card' }, h('div', { class: 'k' }, 'Total size'), h('div', { class: 'v' }, fmtBytes(st.total_bytes)), h('div', { class: 's' }, `data ${fmtBytes(st.table_bytes)} · indexes ${fmtBytes(st.index_bytes)}`)),
        h('div', { class: 'card' }, h('div', { class: 'k' }, 'Owner'), h('div', { class: 'v', style: { fontSize: '17px' } }, st.owner)),
        h('div', { class: 'card' }, h('div', { class: 'k' }, 'Last analyzed'), h('div', { class: 'v', style: { fontSize: '17px' } }, (st.last_analyze || st.last_autoanalyze) ? since(st.last_analyze || st.last_autoanalyze) + ' ago' : 'never'))),
      colSection, idxSection, conSection, tableActions,
    ],
  });
}

async function columnModal(r, c, done) {
  const isNew = !c;
  const name = h('input', { class: 'input mono', value: c ? c.name : '' });
  const type = typeInput(c ? c.type : '');
  type.classList.remove('sm');
  const using = h('input', { class: 'input mono', placeholder: `e.g. ${c ? c.name : 'col'}::integer` });
  const usingField = field('USING (conversion)', using, 'only needed when Postgres can\'t convert automatically');
  const nullable = checkbox('Allow NULL', c ? c.nullable : true);
  const def = h('input', { class: 'input mono', value: c ? (c.default || '') : '', placeholder: "SQL expression, e.g. 0, now(), 'draft'" });
  const unique = checkbox('Unique');
  const comment = h('input', { class: 'input', value: c ? (c.comment || '') : '' });
  if (!isNew) {
    usingField.style.display = 'none';
    type.addEventListener('input', () => { usingField.style.display = type.value.trim() !== c.type ? '' : 'none'; });
  }
  const res = await modal({
    title: isNew ? `Add column to ${r.table}` : `Edit column ${c.name}`,
    drawer: true,
    body: [h('div', { class: 'grid2' }, field('Name', name), field('Type', type)), isNew ? null : usingField,
      field('Default', def, c && c.identity ? 'identity column' : ''), h('div', { class: 'row' }, nullable, isNew && unique), field('Comment', comment),
      isNew && h('p', { class: 'faint', style: { margin: 0, fontSize: '12.5px' } }, 'Adding a NOT NULL column to a table with rows needs a default.')],
    actions: [{ label: 'Cancel' }, {
      label: isNew ? 'Add column' : 'Save', primary: true, onClick: () => {
        if (isNew) {
          return POST(`${tblPath(r)}/columns`, { name: name.value.trim(), type: type.value.trim(), nullable: nullable.input.checked, default: def.value.trim() || null, unique: unique.input.checked, comment: comment.value || null });
        }
        const body = {};
        if (name.value.trim() !== c.name) body.new_name = name.value.trim();
        if (type.value.trim() !== c.type) { body.type = type.value.trim(); if (using.value.trim()) body.using = using.value.trim(); }
        if (nullable.input.checked !== c.nullable) body.nullable = nullable.input.checked;
        if (def.value.trim() !== (c.default || '')) { if (def.value.trim()) body.default = def.value.trim(); else body.drop_default = true; }
        if (comment.value !== (c.comment || '')) body.comment = comment.value;
        if (!Object.keys(body).length) { toast('No changes'); return null; }
        return PATCH(`${tblPath(r)}/columns/${enc(c.name)}`, body);
      },
    }],
  });
  if (res) { toast(isNew ? 'Column added' : 'Column updated'); done(); }
}

function columnPicker(columns, selected = []) {
  const boxes = columns.map(c => checkbox(c.name, selected.includes(c.name)));
  const el = h('div', { class: 'row', style: { gap: '6px 14px' } }, boxes);
  el.value = () => boxes.filter(b => b.input.checked).map(b => b.input.parentElement.textContent);
  return el;
}

async function indexModal(r, t, done) {
  const cols = columnPicker(t.columns);
  const name = h('input', { class: 'input mono', placeholder: 'auto' });
  const method = select(['btree', 'hash', 'gin', 'gist', 'brin'], 'btree');
  const unique = checkbox('Unique');
  const conc = checkbox('Build CONCURRENTLY (no write lock; slower)');
  const where = h('input', { class: 'input mono', placeholder: 'optional partial-index condition, e.g. deleted_at IS NULL' });
  const res = await modal({
    title: `New index on ${r.table}`,
    drawer: true,
    body: [field('Columns', cols, 'index column order follows the table'), h('div', { class: 'grid2' }, field('Name', name), field('Method', method)),
      h('div', { class: 'row' }, unique, conc), field('Where', where), h('p', { class: 'faint', style: { margin: 0, fontSize: '12.5px' } }, 'Tip: use gin for jsonb, arrays and full-text search columns.')],
    actions: [{ label: 'Cancel' }, {
      label: 'Create index', primary: true, onClick: () => POST(`${tblPath(r)}/indexes`, {
        columns: cols.value(), name: name.value.trim() || null, method: method.value, unique: unique.input.checked, concurrently: conc.input.checked, where: where.value.trim() || null,
      }),
    }],
  });
  if (res) { toast(`Index ${res.name} created`); done(); }
}

async function constraintModal(r, t, done) {
  const type = select([['foreign_key', 'Foreign key'], ['unique', 'Unique'], ['check', 'Check'], ['primary_key', 'Primary key']], 'foreign_key');
  const name = h('input', { class: 'input mono', placeholder: 'auto' });
  const cols = columnPicker(t.columns);
  const expr = h('input', { class: 'input mono', placeholder: 'e.g. price >= 0' });
  const refSchema = select(state.schemas.map(s => s.name), r.schema);
  const refTable = select([], null);
  const refCols = h('input', { class: 'input mono', placeholder: 'id' });
  const onDel = select(['NO ACTION', 'RESTRICT', 'CASCADE', 'SET NULL', 'SET DEFAULT'], 'NO ACTION');
  const onUpd = select(['NO ACTION', 'RESTRICT', 'CASCADE', 'SET NULL', 'SET DEFAULT'], 'NO ACTION');
  const loadRefTables = async () => {
    try {
      const ts = await GET(`/api/db/${enc(r.db)}/tables${qs({ schema: refSchema.value })}`);
      clear(refTable); append(refTable, ts.filter(x => x.kind === 'r' || x.kind === 'p').map(x => h('option', { value: x.name }, x.name)));
    } catch (e) { toastErr(e); }
  };
  refSchema.addEventListener('change', loadRefTables); loadRefTables();
  const colsF = field('Columns', cols);
  const exprF = field('Check expression', expr);
  const fkF = h('div', { class: 'stack' }, h('div', { class: 'grid2' }, field('References schema', refSchema), field('References table', refTable)),
    field('Referenced column(s)', refCols, 'comma-separated, same count and order as the columns above'),
    h('div', { class: 'grid2' }, field('On delete', onDel), field('On update', onUpd)));
  const sync = () => {
    colsF.style.display = type.value === 'check' ? 'none' : '';
    exprF.style.display = type.value === 'check' ? '' : 'none';
    fkF.style.display = type.value === 'foreign_key' ? '' : 'none';
  };
  type.addEventListener('change', sync); sync();
  const res = await modal({
    title: `New constraint on ${r.table}`, drawer: true,
    body: [h('div', { class: 'grid2' }, field('Type', type), field('Name', name)), colsF, exprF, fkF],
    actions: [{ label: 'Cancel' }, {
      label: 'Add constraint', primary: true, onClick: () => POST(`${tblPath(r)}/constraints`, {
        type: type.value, name: name.value.trim() || null, columns: cols.value(), expression: expr.value.trim() || null,
        ref_schema: refSchema.value, ref_table: refTable.value || null,
        ref_columns: refCols.value.split(',').map(s => s.trim()).filter(Boolean), on_delete: onDel.value, on_update: onUpd.value,
      }),
    }],
  });
  if (res) { toast('Constraint added'); done(); }
}

async function renameTableModal(r, t) {
  const name = h('input', { class: 'input mono', value: r.table });
  const schema = select(state.schemas.map(s => s.name), r.schema);
  const res = await modal({
    title: `Rename / move ${r.table}`,
    body: h('div', { class: 'grid2' }, field('Name', name), field('Schema', schema)),
    actions: [{ label: 'Cancel' }, {
      label: 'Save', primary: true, onClick: () => PATCH(tblPath(r), {
        new_name: name.value.trim() !== r.table ? name.value.trim() : null,
        new_schema: schema.value !== r.schema ? schema.value : null,
      }),
    }],
  });
  if (res) { toast('Saved'); state.schema = res.schema; await loadSchemaAndTables(); go(link.table(r.db, res.schema, res.name, 'structure')); }
}

// ---------- DDL
async function viewDdl(r, seq, seg, crumbs) {
  setMain({ title: r.table, crumbs, actions: [seg], body: null, loading: true });
  const t = await GET(tblPath(r));
  if (seq !== renderSeq) return;
  setMain({
    title: r.table, crumbs,
    sub: 'CREATE statement reconstructed from the catalog',
    actions: [seg, btn('Copy', () => copyText(t.ddl), { icon: 'copy' }), btn('Open in SQL console', () => { store.set('sql:' + r.db, t.ddl); go(link.sql(r.db)); }, { icon: 'terminal' })],
    body: [h('pre', { class: 'code' }, t.ddl), h('p', { class: 'faint', style: { fontSize: '12.5px' } }, 'Reconstructed from the catalog. For an exact, restorable copy use Backup (pg_dump).')],
  });
}

// ============================================================ SQL console
// ============================================================ SQL console
// The editor (CodeMirror 6 + PostgreSQL autocomplete) is a separate bundle, loaded
// the first time the console opens. If it can't load, a plain textarea is used.
let editorLibPromise = null;
function loadEditorLib() {
  if (window.CPEditor) return Promise.resolve(window.CPEditor);
  if (editorLibPromise) return editorLibPromise;
  const me = document.querySelector('script[src*="/static/app.js"]');
  const v = me ? (new URL(me.src, location.href).searchParams.get('v') || '') : '';
  editorLibPromise = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = '/static/vendor/sql-editor.js' + (v ? '?v=' + v : '');
    s.onload = () => (window.CPEditor ? resolve(window.CPEditor) : reject(new Error('Editor bundle is empty')));
    s.onerror = () => { editorLibPromise = null; reject(new Error('Could not load the SQL editor')); };
    document.head.appendChild(s);
  });
  return editorLibPromise;
}

function textareaEditor(parent, opts) {
  const ta = h('textarea', { class: 'editor', spellcheck: 'false', placeholder: opts.placeholder || '' });
  ta.value = opts.value || '';
  parent.appendChild(ta);
  const ls = { change: [], cursor: [] };
  const info = () => {
    const pos = ta.selectionStart;
    const before = ta.value.slice(0, pos);
    const line = before.split('\n').length;
    const stmt = { text: ta.value.trim(), from: 0, to: ta.value.length, end: ta.value.length };
    return { line, col: pos - before.lastIndexOf('\n'), statements: ta.value.trim() ? 1 : 0, statement: ta.value.trim() ? stmt : null, kind: null, index: 1 };
  };
  ta.addEventListener('input', () => ls.change.forEach(f => f(ta.value)));
  ['keyup', 'click'].forEach(ev => ta.addEventListener(ev, () => ls.cursor.forEach(f => f(info()))));
  ta.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); opts.onRun && opts.onRun(e.shiftKey ? 'statement' : 'auto'); }
    if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); ta.setRangeText('  ', ta.selectionStart, ta.selectionEnd, 'end'); }
  });
  return {
    getValue: () => ta.value,
    setValue: (t) => { ta.value = t || ''; },
    focus: () => ta.focus(),
    getSelection: () => ({ text: ta.value.substring(ta.selectionStart, ta.selectionEnd), from: ta.selectionStart, to: ta.selectionEnd }),
    statements: () => (ta.value.trim() ? [info().statement] : []),
    cursorInfo: info,
    insert: (t) => { ta.setRangeText(t, ta.selectionStart, ta.selectionEnd, 'end'); ta.focus(); ls.change.forEach(f => f(ta.value)); },
    select: (a, b) => { ta.focus(); ta.setSelectionRange(a, b); },
    markError: (p) => { ta.focus(); ta.setSelectionRange(p, Math.min(ta.value.length, p + 1)); },
    clearErrors: () => {},
    setCatalog: () => {},
    format: () => false,
    onChange: (f) => ls.change.push(f),
    onCursor: (f) => ls.cursor.push(f),
    destroy: () => ta.remove(),
  };
}

const SQL_SNIPPETS = [
  ['Largest tables', 'pg_catalog', 'SELECT table_schema, table_name,\n       pg_size_pretty(pg_total_relation_size(format(\'%I.%I\', table_schema, table_name))) AS size\nFROM information_schema.tables\nWHERE table_schema NOT IN (\'pg_catalog\', \'information_schema\')\nORDER BY pg_total_relation_size(format(\'%I.%I\', table_schema, table_name)) DESC\nLIMIT 20;'],
  ['Running queries', 'pg_stat', 'SELECT pid, usename, state, now() - query_start AS running_for, left(query, 200) AS query\nFROM pg_stat_activity\nWHERE state <> \'idle\' AND pid <> pg_backend_pid()\nORDER BY query_start;'],
  ['Slowest queries', 'pg_stat_statements', 'SELECT calls, round(mean_exec_time::numeric, 2) AS mean_ms, round(total_exec_time::numeric, 0) AS total_ms, left(query, 200) AS query\nFROM pg_stat_statements\nORDER BY mean_exec_time DESC\nLIMIT 20;'],
  ['Table health', 'pg_stat', 'SELECT relname, seq_scan, idx_scan, n_live_tup, n_dead_tup, last_autovacuum\nFROM pg_stat_user_tables\nORDER BY n_dead_tup DESC\nLIMIT 20;'],
  ['Unused indexes', 'pg_stat', 'SELECT schemaname, relname, indexrelname, idx_scan, pg_size_pretty(pg_relation_size(indexrelid)) AS size\nFROM pg_stat_user_indexes\nWHERE idx_scan = 0\nORDER BY pg_relation_size(indexrelid) DESC;'],
  ['Locks and blockers', 'pg_locks', 'SELECT blocked.pid AS blocked_pid, blocking.pid AS blocking_pid,\n       left(blocked.query, 120) AS blocked_query, left(blocking.query, 120) AS blocking_query\nFROM pg_stat_activity blocked\nJOIN pg_stat_activity blocking ON blocking.pid = ANY(pg_blocking_pids(blocked.pid));'],
  ['Create view', 'ddl', 'CREATE VIEW my_view AS\nSELECT *\nFROM my_table\nWHERE true;'],
  ['Transaction', 'tx', 'BEGIN;\n\n-- your changes here\n\nCOMMIT;'],
];

function renderPlan(rows) {
  const lines = rows.map(r => String(r[0] ?? ''));
  const exec = lines.map(l => /Execution Time: ([\d.]+)/.exec(l)).find(Boolean);
  const plan = lines.map(l => /Planning Time: ([\d.]+)/.exec(l)).find(Boolean);
  const total = exec ? parseFloat(exec[1]) : null;
  const shared = lines.map(l => /Buffers: (shared [^\n]+)/.exec(l)).find(Boolean);
  const box = h('div', { class: 'plan' });
  for (const l of lines) {
    const m = /actual time=[\d.]+\.\.([\d.]+) rows=(\d+)/.exec(l);
    const hot = total && m && parseFloat(m[1]) >= total * 0.5 && !/^\s*$/.test(l) && /->/.test(l);
    const parts = l.split(/(\(cost=[^)]*\)|\(actual[^)]*\))/);
    box.appendChild(h('div', { class: hot ? 'hot' : 'node' }, parts.map(p => /^\(cost=/.test(p) ? h('span', { class: 'cost' }, p) : /^\(actual/.test(p) ? h('span', { class: hot ? '' : 'actual' }, p) : p)));
  }
  return [
    (exec || plan) ? h('div', { class: 'plan-sum' },
      exec && h('div', null, 'Execution time', h('b', null, exec[1] + ' ms')),
      plan && h('div', null, 'Planning time', h('b', null, plan[1] + ' ms')),
      shared && h('div', null, 'Buffers', h('b', { class: 'mono', style: { fontSize: '13px' } }, shared[1]))) : null,
    box,
  ];
}

async function viewSql(r, seq) {
  const db = r.db;
  const key = 'scripts:' + db;
  let saved = store.get(key, null);
  if (!saved) {
    const legacy = store.get('sql:' + db, '');
    saved = { active: 1, next: 2, tabs: [{ id: 1, name: 'query_1.sql', sql: legacy }] };
  }
  const persist = (() => { let t = null; return () => { clearTimeout(t); t = setTimeout(() => store.set(key, saved), 250); }; })();
  const activeTab = () => saved.tabs.find(t => t.id === saved.active) || saved.tabs[0];

  const host = h('div', { class: 'editor-host' });
  const tabsEl = h('div', { class: 'script-tabs', role: 'tablist' });
  const results = h('div', { class: 'results' });
  const stmtInfo = h('span', { class: 'stmt-info' });
  const sidePanel = h('aside', { class: 'sql-side' });
  let editor = null;
  let catalog = null;
  let lastResult = null;

  const limit = select([['100', '100 rows'], ['500', '500 rows'], ['1000', '1,000 rows'], ['5000', '5,000 rows'], ['50000', '50,000 rows']], String(store.get('sqlLimit', '1000')), { class: 'input sm', style: { width: 'auto' }, title: 'Row limit for results', onchange: (e) => store.set('sqlLimit', e.target.value) });
  const dbOwner = (state.dbs.find(d => d.name === db) || {}).owner;
  const runAs = select([['owner', `as ${dbOwner || 'DB owner'} (owner)`], ['admin', `as panel login`]], store.get('sqlRunAs:' + db, 'owner'), {
    class: 'input sm', style: { width: 'auto' }, title: 'Objects you create belong to the role the SQL runs as. Run as the database owner so the app (and its migrations) own them.',
    onchange: (e) => store.set('sqlRunAs:' + db, e.target.value),
  });
  const fileIn = h('input', { type: 'file', accept: '.sql,text/plain', style: { display: 'none' } });
  fileIn.addEventListener('change', async () => {
    const f = fileIn.files[0]; if (!f) return;
    if (f.size > 5 * 1024 * 1024) { toast('File is larger than 5 MB. Use psql for big restores.', 'error'); return; }
    const text = await f.text();
    newTab(f.name, text);
    toast(`Loaded ${f.name}`);
    fileIn.value = '';
  });
  const mod = IS_MAC ? '⌘' : 'Ctrl';
  const runBtn = btn('Run', () => run('auto'), { class: 'sm primary', icon: 'play', title: `${mod} + Enter: runs the selection, or everything` });
  const runStmtBtn = btn('Run statement', () => run('statement'), { class: 'sm', title: `${mod} + Shift + Enter: runs the statement at the cursor` });

  // ---------- tabs
  function drawTabs() {
    clear(tabsEl);
    for (const t of saved.tabs) {
      const el = h('button', { type: 'button', role: 'tab', class: 'script-tab' + (t.id === saved.active ? ' active' : ''), title: 'Double-click to rename',
        onclick: () => switchTab(t.id), ondblclick: () => renameTab(t) },
        icon('file', 13), t.name,
        h('span', { class: 'x', title: 'Close', onclick: (e) => { e.stopPropagation(); closeTab(t.id); } }, icon('x', 12)));
      tabsEl.appendChild(el);
    }
    tabsEl.appendChild(h('button', { type: 'button', class: 'add', title: 'New script', onclick: () => newTab() }, icon('plus', 15)));
  }
  function switchTab(id) {
    if (id === saved.active) return;
    activeTab().sql = editor.getValue();
    saved.active = id; persist(); drawTabs();
    editor.setValue(activeTab().sql); editor.clearErrors(); editor.focus();
  }
  function newTab(name, sql = '') {
    if (editor) activeTab().sql = editor.getValue();
    const id = saved.next++;
    saved.tabs.push({ id, name: name || `query_${id}.sql`, sql });
    saved.active = id; persist(); drawTabs();
    if (editor) { editor.setValue(sql); editor.focus(); }
  }
  async function closeTab(id) {
    const t = saved.tabs.find(x => x.id === id);
    const text = t.id === saved.active && editor ? editor.getValue() : t.sql;
    if (text.trim() && saved.tabs.length > 0 && !await confirmDanger({ title: `Close ${t.name}?`, message: 'Its SQL is not kept anywhere else.', confirmLabel: 'Close' })) return;
    saved.tabs = saved.tabs.filter(x => x.id !== id);
    if (!saved.tabs.length) saved.tabs.push({ id: saved.next, name: `query_${saved.next++}.sql`, sql: '' });
    if (saved.active === id) { saved.active = saved.tabs[saved.tabs.length - 1].id; editor.setValue(activeTab().sql); }
    persist(); drawTabs();
  }
  async function renameTab(t) {
    const input = h('input', { class: 'input mono', value: t.name });
    const ok = await modal({ title: 'Rename script', body: field('Name', input), actions: [{ label: 'Cancel' }, { label: 'Rename', primary: true, onClick: () => !!input.value.trim() }] });
    if (ok) { t.name = input.value.trim(); persist(); drawTabs(); }
  }

  // ---------- statement info under the editor
  function paintInfo(i) {
    clear(stmtInfo);
    if (!i) return;
    const unsafe = i.statement && window.CPEditor && window.CPEditor.unsafeWrite(i.statement.text);
    append(stmtInfo, [
      h('span', null, `Ln ${i.line}, Col ${i.col}`),
      i.statements > 1 && h('span', null, `Statement ${i.index} of ${i.statements}`),
      i.kind && h('span', { class: 'kind ' + (unsafe ? 'unsafe' : i.kind.category), title: unsafe || i.kind.category }, i.kind.verb + (unsafe ? ' · no WHERE' : '')),
    ]);
  }

  // ---------- running
  async function run(mode, prefix = '') {
    if (!editor) return;
    const sel = editor.getSelection();
    let text; let base = 0;
    if (mode === 'statement' && !sel.text.trim()) {
      const info = editor.cursorInfo();
      if (!info.statement) return;
      text = info.statement.text; base = info.statement.from;
    } else if (sel.text.trim()) { text = sel.text; base = sel.from; } else { text = editor.getValue(); base = 0; }
    const lead = text.length - text.trimStart().length;
    let sql = text.trim(); base += lead;
    if (!sql) return;
    if (window.CPEditor && !prefix.startsWith('EXPLAIN (ANALYZE') && !prefix.startsWith('EXPLAIN ')) {
      const warns = window.CPEditor.splitStatements(sql).map(s => window.CPEditor.unsafeWrite(s.text)).filter(Boolean);
      if (warns.length && !await confirmDanger({ title: 'Change every row?', message: warns[0] + ' Add a WHERE clause, or run it anyway.', confirmLabel: 'Run anyway' })) return;
    }
    let offset = base;
    if (prefix) { sql = prefix + sql.replace(/;\s*$/, ''); offset = base - prefix.length; }
    runBtn.disabled = true; runStmtBtn.disabled = true;
    editor.clearErrors();
    clear(results).appendChild(loadingView());
    const started = Date.now();
    const hist = store.get('history', []);
    try {
      const res = await POST(`/api/db/${enc(db)}/sql`, { sql, limit: Number(limit.value), run_as: runAs.value });
      store.set('history', [{ db, sql, at: started, ms: res.duration_ms, ok: true, rows: res.row_count }, ...hist.filter(x => x.sql !== sql)].slice(0, 100));
      lastResult = { res, plan: !!prefix && /^EXPLAIN/i.test(prefix) || /^\s*EXPLAIN\b/i.test(sql) };
      showResult(lastResult);
      if (/\b(create|drop|alter|comment)\b/i.test(sql)) { refreshTables(); loadCatalog(true); }
    } catch (e) {
      store.set('history', [{ db, sql, at: started, ok: false, error: e.message }, ...hist.filter(x => x.sql !== sql)].slice(0, 100));
      clear(results).appendChild(h('div', { class: 'result-body' },
        h('div', { class: 'error-box' }, e instanceof ApiError ? e.full + (e.body.pg_position ? `\nAt character ${e.body.pg_position}` : '') : String(e))));
      if (e.body && e.body.pg_position) {
        const p = offset + Number(e.body.pg_position) - 1;
        if (p >= 0) editor.markError(p, e.message);
      }
      if (runAs.value === 'owner' && /permission denied|must be owner/i.test(String(e.message || e))) {
        results.firstChild.appendChild(h('div', { class: 'callout', style: { margin: '0 24px' } }, `This ran as ${dbOwner}. Some objects here aren't owned by it. Fix that on `,
          h('a', { href: link.access(db) }, 'Access & ownership'), ', or switch "Run as" to the panel login.'));
      }
    } finally {
      runBtn.disabled = false; runStmtBtn.disabled = false;
      if (sideTab === 'history') drawSide();
    }
  }

  function showResult({ res, plan }, view) {
    clear(results);
    const isPlan = plan && res.kind === 'rows' && res.columns.length === 1 && /QUERY PLAN/i.test(res.columns[0].name);
    const current = view || (isPlan ? 'plan' : 'rows');
    if (res.kind !== 'rows') {
      append(results, [h('div', { class: 'result-tabs' }, h('button', { class: 'rt active' }, 'Messages')),
        h('div', { class: 'result-meta' }, h('span', { class: 'ok' }, '✓ ' + (res.status || 'OK')), h('span', null, `${res.duration_ms} ms`),
          res.kind === 'script' && h('span', { class: 'muted' }, 'Script ran as one batch; only the last status is shown.'),
          res.ran_as && h('span', { class: 'badge' }, 'as ' + res.ran_as))]);
      return;
    }
    const exportCsv = () => {
      const esc = (v) => v == null ? '' : (typeof v === 'object' ? JSON.stringify(v) : String(v));
      const q = (s) => /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
      const lines = [res.columns.map(c => q(c.name)).join(',')].concat(res.rows.map(row => row.map(v => q(esc(v))).join(',')));
      const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }));
      const a = h('a', { href: url, download: `query-${db}.csv` }); document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    const tabsBar = h('div', { class: 'result-tabs' },
      h('button', { class: 'rt' + (current === 'rows' ? ' active' : ''), onclick: () => showResult(lastResult, 'rows') }, `Results (${fmtNum(res.row_count)})`),
      isPlan && h('button', { class: 'rt' + (current === 'plan' ? ' active' : ''), onclick: () => showResult(lastResult, 'plan') }, 'Plan'),
      h('span', { class: 'grow' }),
      res.rows.length ? btn('Export CSV', exportCsv, { class: 'sm ghost', icon: 'download' }) : null);
    const meta = h('div', { class: 'result-meta' },
      h('span', { class: 'ok' }, `✓ ${fmtNum(res.row_count)} row${res.row_count === 1 ? '' : 's'}`),
      res.truncated && h('span', { class: 'badge warn' }, `limited to ${fmtNum(res.row_count)}`),
      h('span', null, `${res.duration_ms} ms`), res.ran_as && h('span', { class: 'badge' }, 'as ' + res.ran_as));
    if (current === 'plan') {
      append(results, [tabsBar, meta, h('div', { class: 'result-body' }, renderPlan(res.rows))]);
      return;
    }
    const table = h('table', { class: 'grid' },
      h('thead', null, h('tr', null, h('th', null, h('div', { class: 'h' }, h('span', { class: 'n' }, '#'), h('span', { class: 't' }, ' '))),
        res.columns.map(c => h('th', null, h('div', { class: 'h', style: { cursor: 'default' } }, h('span', { class: 'n' }, c.name), h('span', { class: 't' }, c.type)))))),
      h('tbody', null, res.rows.map((row, i) => h('tr', null, h('td', { class: 'rn' }, i + 1), row.map(v => {
        if (v == null) return h('td', { class: 'null' }, 'NULL');
        const s = typeof v === 'object' ? JSON.stringify(v) : String(v);
        return h('td', { class: typeof v === 'number' ? 'numv' : typeof v === 'boolean' ? (v ? 'bool-t' : 'bool-f') : '', title: s.length > 40 ? s.slice(0, 2000) : null }, s.length > 300 ? s.slice(0, 300) + '…' : s);
      })))));
    append(results, [tabsBar, meta, h('div', { class: 'result-body' }, h('div', { class: 'grid-wrap' }, res.rows.length ? table : h('div', { class: 'loading' }, 'Query returned no rows.')))]);
  }

  // ---------- side panel: schema tree, snippets, history
  let sideTab = store.get('sqlSide', 'schema');
  let sideFilter = '';
  const sideBody = h('div', { class: 'side-body' });
  const sideTabs = h('div', { class: 'side-tabs' });
  function drawSideTabs() {
    clear(sideTabs);
    for (const [k, label] of [['schema', 'Schema'], ['snippets', 'Snippets'], ['history', 'History']]) {
      sideTabs.appendChild(h('button', { type: 'button', class: k === sideTab ? 'active' : '', onclick: () => { sideTab = k; store.set('sqlSide', k); drawSideTabs(); drawSide(); } }, label));
    }
  }
  const qident = (n) => (/^[a-z_][a-z0-9_$]*$/.test(n) ? n : '"' + n.replace(/"/g, '""') + '"');
  function drawSide() {
    clear(sideBody);
    if (sideTab === 'schema') {
      const search = h('input', { class: 'input sm', placeholder: 'Filter tables and columns', value: sideFilter, oninput: (e) => { sideFilter = e.target.value; paintTree(); } });
      const tree = h('div', { class: 'tree' });
      append(sideBody, [h('div', { class: 'side-search row', style: { gap: '6px', flexWrap: 'nowrap' } }, h('div', { class: 'searchbox grow' }, icon('search', 13), search),
        btn('', () => loadCatalog(true), { class: 'sm ghost icon', icon: 'refresh', title: 'Reload schema' })), tree]);
      const paintTree = () => {
        clear(tree);
        if (!catalog) { tree.appendChild(loadingView()); return; }
        const f = sideFilter.trim().toLowerCase();
        const open = state.sqlTreeOpen || (state.sqlTreeOpen = new Set([catalog.default_schema]));
        for (const s of catalog.schemas) {
          const tables = s.tables.filter(t => !f || t.name.toLowerCase().includes(f) || t.columns.some(c => c.name.toLowerCase().includes(f)));
          if (f && !tables.length) continue;
          const sk = 's:' + s.name;
          const isOpen = f ? true : open.has(s.name) || open.has(sk);
          const sn = h('div', { class: 'node' + (isOpen ? ' open' : ''), title: s.name, onclick: () => { if (open.has(sk) || open.has(s.name)) { open.delete(sk); open.delete(s.name); } else open.add(sk); paintTree(); } },
            h('span', { class: 'tw' }, icon('chevron', 11)), icon('folder', 14), h('span', { class: 'nm' }, s.name), h('span', { class: 'ty' }, String(s.tables.length)));
          const kids = h('div', { class: 'kids' });
          if (isOpen) {
            for (const t of tables) {
              const tk = 't:' + s.name + '.' + t.name;
              const tOpen = open.has(tk) || (f && t.columns.some(c => c.name.toLowerCase().includes(f)) && !t.name.toLowerCase().includes(f));
              const qn = (s.name === catalog.default_schema ? '' : qident(s.name) + '.') + qident(t.name);
              const tn = h('div', { class: 'node l1' + (tOpen ? ' open' : ''), title: `${s.name}.${t.name} · click to expand, double-click to insert` },
                h('span', { class: 'tw', onclick: (e) => { e.stopPropagation(); open.has(tk) ? open.delete(tk) : open.add(tk); paintTree(); } }, icon('chevron', 11)),
                icon(t.kind === 'v' || t.kind === 'm' ? 'view' : 'table', 13), h('span', { class: 'nm' }, t.name),
                h('span', { class: 'ty' }, h('button', { type: 'button', class: 'btn ghost sm icon', style: { width: '22px', height: '22px' }, title: 'Select 100 rows', onclick: (e) => {
                  e.stopPropagation(); newTab(t.name + '.sql', `SELECT *\nFROM ${qn}\nLIMIT 100;`); run('auto');
                } }, icon('play', 11))));
              tn.addEventListener('click', () => { open.has(tk) ? open.delete(tk) : open.add(tk); paintTree(); });
              tn.addEventListener('dblclick', (e) => { e.preventDefault(); editor.insert(qn); });
              const ck = h('div', { class: 'kids' }, t.columns.map(c => h('div', { class: 'node l2', title: `${c.name} ${c.type} · double-click to insert`, ondblclick: () => editor.insert(qident(c.name)) },
                h('span', { class: 'tw' }), icon(c.pk ? 'key' : 'dot', 12), h('span', { class: 'nm' }, c.name), c.pk && h('span', { class: 'pk' }, 'PK'), h('span', { class: 'ty' }, c.type))));
              append(kids, [tn, ck]);
            }
          }
          append(tree, [sn, kids]);
        }
        if (!tree.firstChild) tree.appendChild(h('div', { class: 'side-list' }, h('div', { class: 'empty' }, f ? 'No match' : 'No tables')));
        if (catalog.truncated) tree.appendChild(h('div', { class: 'faint small', style: { padding: '8px 12px' } }, 'Very large schema: some columns are left out of autocomplete.'));
      };
      paintTree();
      setTimeout(() => { if (sideFilter) search.focus(); }, 0);
    } else if (sideTab === 'snippets') {
      const mine = store.get('snippets', []);
      const list = h('div', { class: 'side-list' });
      const item = (name, tag, sql, onDelete) => h('button', { type: 'button', class: 'it', title: sql, onclick: () => editor.insert(sql) },
        h('b', null, name, h('span', { class: 'badge' }, tag), onDelete && h('span', { class: 'btn ghost sm icon', style: { width: '20px', height: '20px' }, title: 'Delete snippet', onclick: (e) => { e.stopPropagation(); onDelete(); } }, icon('trash', 12))),
        h('span', { class: 'q' }, sql.replace(/\s+/g, ' ')));
      if (mine.length) list.appendChild(h('div', { class: 'nav-label', style: { padding: '10px 14px 4px' } }, 'Saved'));
      mine.forEach((s, i) => list.appendChild(item(s.name, s.db || 'saved', s.sql, () => { mine.splice(i, 1); store.set('snippets', mine); drawSide(); })));
      list.appendChild(h('div', { class: 'nav-label', style: { padding: '10px 14px 4px' } }, 'Built in'));
      SQL_SNIPPETS.forEach(([n, tag, sql]) => list.appendChild(item(n, tag, sql)));
      append(sideBody, [list]);
    } else {
      const hist = store.get('history', []).filter(x => x.db === db);
      const list = h('div', { class: 'side-list' });
      if (!hist.length) list.appendChild(h('div', { class: 'empty' }, 'Queries you run here show up in this list.'));
      for (const x of hist) {
        list.appendChild(h('button', { type: 'button', class: 'it', title: x.sql, onclick: () => { newTab('history.sql', x.sql); } },
          h('span', { class: 'q' }, x.sql.replace(/\s+/g, ' ')),
          h('span', { class: 'meta' }, x.ok ? h('span', null, (x.ms != null ? x.ms + ' ms' : '')) : h('span', { class: 'bad' }, 'ERROR'), h('span', null, since(new Date(x.at).toISOString()) + ' ago'), x.rows != null && h('span', null, fmtNum(x.rows) + ' rows'))));
      }
      if (hist.length) list.appendChild(h('div', { style: { padding: '10px 14px' } }, btn('Clear history', () => { store.set('history', store.get('history', []).filter(x => x.db !== db)); drawSide(); }, { class: 'sm ghost' })));
      append(sideBody, [list]);
    }
  }
  async function loadCatalog(force = false) {
    state.sqlCatalogs = state.sqlCatalogs || {};
    if (!force && state.sqlCatalogs[db]) catalog = state.sqlCatalogs[db];
    else {
      try { catalog = state.sqlCatalogs[db] = await GET(`/api/db/${enc(db)}/sql/catalog`); } catch (e) { toastErr(e, 'Could not load the schema for autocomplete'); catalog = { schemas: [], default_schema: 'public' }; }
    }
    if (editor) editor.setCatalog(catalog);
    if (sideTab === 'schema') drawSide();
  }

  async function saveSnippet() {
    const sel = editor.getSelection();
    const sql = (sel.text.trim() ? sel.text : editor.getValue()).trim();
    if (!sql) return toast('Nothing to save', 'error');
    const name = h('input', { class: 'input', placeholder: 'e.g. Recent paid orders' });
    const ok = await modal({ title: 'Save snippet', body: [field('Name', name), h('pre', { class: 'code', style: { maxHeight: '200px' } }, sql)], actions: [{ label: 'Cancel' }, { label: 'Save', primary: true, onClick: () => !!name.value.trim() }] });
    if (!ok) return;
    store.set('snippets', [{ name: name.value.trim(), sql, db }, ...store.get('snippets', [])].slice(0, 100));
    sideTab = 'snippets'; store.set('sqlSide', 'snippets'); drawSideTabs(); drawSide();
    toast('Snippet saved');
  }
  const downloadSql = () => {
    const t = activeTab();
    const url = URL.createObjectURL(new Blob([editor.getValue()], { type: 'text/plain' }));
    const a = h('a', { href: url, download: t.name.endsWith('.sql') ? t.name : t.name + '.sql' }); document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  // resizable editor height
  const resize = h('div', { class: 'resize', title: 'Drag to resize' });
  const mainCol = h('div', { class: 'sql-main' });
  mainCol.style.setProperty('--editor-h', store.get('sqlEditorH', 280) + 'px');
  resize.addEventListener('mousedown', (e) => {
    e.preventDefault();
    const startY = e.clientY; const startH = host.getBoundingClientRect().height;
    const move = (ev) => { const nh = Math.max(120, Math.min(window.innerHeight - 260, startH + ev.clientY - startY)); mainCol.style.setProperty('--editor-h', nh + 'px'); };
    const up = () => { document.removeEventListener('mousemove', move); document.removeEventListener('mouseup', up); store.set('sqlEditorH', Math.round(host.getBoundingClientRect().height)); };
    document.addEventListener('mousemove', move); document.addEventListener('mouseup', up);
  });

  const conn = state.conn;
  append(mainCol, [tabsEl, host,
    h('div', { class: 'editor-bar' }, resize,
      runBtn, runStmtBtn,
      btn('Explain', () => run('auto', 'EXPLAIN '), { class: 'sm ghost', title: 'Shows the plan without running the query' }),
      btn('Explain analyze', () => run('auto', 'EXPLAIN (ANALYZE, BUFFERS) '), { class: 'sm ghost', title: 'Runs the query with EXPLAIN ANALYZE (it really executes)' }),
      btn('Format', () => { if (!editor.format()) toast('Nothing to format, or the editor is in plain mode', 'error'); }, { class: 'sm ghost', title: (IS_MAC ? '⌘' : 'Ctrl') + ' + Shift + F' }),
      h('span', { class: 'vsep' }), limit, runAs,
      h('span', { class: 'grow' }), stmtInfo)
    , results]);
  append(sidePanel, [sideTabs, sideBody]);
  clear(results).appendChild(h('div', { class: 'loading' }, h('span', { class: 'faint' }, h('kbd', null, mod), ' ', h('kbd', null, '↵'), ' runs the selection or everything · ', h('kbd', null, mod), ' ', h('kbd', null, '⇧'), ' ', h('kbd', null, '↵'), ' runs the statement at the cursor · ', h('kbd', null, 'Ctrl'), ' ', h('kbd', null, 'Space'), ' suggests')));

  setMain({
    title: 'SQL console',
    crumbs: [[db, link.db(db)]],
    flush: true,
    sub: h('span', null, 'Connected to ', h('span', { class: 'mono' }, db), state.serverVersion ? ' · PostgreSQL ' + state.serverVersion : '', conn && conn.host ? ' on ' + conn.host : ''),
    actions: [
      select(state.dbs.filter(d => d.can_connect).map(d => d.name), db, { class: 'input sm mono', style: { width: 'auto' }, onchange: (e) => go(link.sql(e.target.value)), 'aria-label': 'Database', title: 'Database' }),
      btn('Open .sql', () => fileIn.click(), { class: 'sm', icon: 'upload' }), fileIn,
      btn('Download', () => downloadSql(), { class: 'sm', icon: 'download', title: 'Download this script as .sql' }),
      btn('Save snippet', () => saveSnippet(), { class: 'sm', icon: 'bookmark' }),
    ],
    body: h('div', { class: 'sql-layout' }, mainCol, sidePanel),
  });
  drawTabs(); drawSideTabs(); drawSide();

  const opts = {
    value: activeTab().sql,
    placeholder: 'SELECT * FROM my_table LIMIT 10;',
    onRun: (mode) => run(mode),
    onFormatError: (e) => toast('Could not format: ' + e.message, 'error'),
  };
  try {
    const lib = await loadEditorLib();
    if (seq !== renderSeq) return;
    editor = lib.create(host, opts);
  } catch (e) {
    if (seq !== renderSeq) return;
    toast('The SQL editor bundle did not load, so autocomplete is off. ' + e.message, 'error');
    editor = textareaEditor(host, opts);
  }
  editor.onChange((text) => { activeTab().sql = text; persist(); });
  editor.onCursor(paintInfo);
  paintInfo(editor.cursorInfo());
  editor.focus();
  loadCatalog(false);
}

// ============================================================ first-run setup
async function renderSetup() {
  $shell = null;
  clear($app);
  const inst = state.instance || {};
  const s = inst.settings || {};
  const name = h('input', { class: 'input', value: s.name || '', placeholder: 'e.g. Prod DB Panel', maxlength: 60 });
  const url = h('input', { class: 'input mono', value: s.panel_url || location.origin, placeholder: 'https://pg.example.com' });
  const theme = select([['auto', 'Follow the system'], ['light', 'Light'], ['dark', 'Dark']], s.default_theme || 'auto');
  const STEPS = ['Name this instance', 'Check the database', 'Review sign-in', 'Done'];
  let step = 0;
  let checks = null;
  const body = h('div', { class: 'setup-body' });
  const foot = h('div', { class: 'setup-foot' });
  const stepper = h('div', { class: 'stepper' });
  const ci = (level) => h('span', { class: 'ci ' + level }, icon(level === 'ok' ? 'check' : level === 'bad' ? 'x' : 'alert', 13));
  const row = (level, title, sub, val) => h('div', null, ci(level), h('div', { class: 'tx' }, title, sub && h('small', null, sub)), val != null && h('span', { class: 'val', title: String(val) }, val));

  async function loadChecks() {
    const [conn, ov, bk, auth] = await Promise.allSettled([GET('/api/connection-info'), GET('/api/overview'), GET('/api/backup/status'), GET('/api/instance/auth')]);
    checks = { conn: conn.value, connErr: conn.reason, ov: ov.value, bk: bk.value, auth: auth.value };
  }

  async function draw() {
    clear(stepper);
    STEPS.forEach((t, i) => stepper.appendChild(h('div', { class: 'st' + (i < step ? ' done' : i === step ? ' on' : '') }, h('i'), t)));
    clear(body); clear(foot);
    const back = step > 0 && step < 3 ? btn('Back', () => { step--; draw(); }) : null;
    const skip = step < 3 ? h('button', { type: 'button', class: 'btn ghost', onclick: () => finish(true) }, 'Skip setup') : null;
    if (step === 0) {
      append(body, [h('h2', null, 'Name this instance'), h('p', { class: 'lead' }, 'Shown in the sidebar, on the log-in page and in the browser tab. You can change it later in Settings.'),
        field('Instance name', name), field('Panel URL', url, 'the address people open this panel at'), field('Default theme', theme, 'for people who haven\'t picked one')]);
      append(foot, [skip, h('span', { class: 'grow' }), btn('Continue', async () => {
        try {
          await PATCH('/api/instance', { name: name.value, panel_url: url.value, default_theme: theme.value });
          step = 1; draw();
        } catch (e) { toastErr(e); }
      }, { class: 'primary' })]);
      setTimeout(() => name.focus(), 20);
    } else if (step === 1) {
      append(body, [h('h2', null, 'Check the database connection'), h('p', { class: 'lead' }, 'The panel connects with DATABASE_URL from your .env file.'), loadingView()]);
      append(foot, [back, skip, h('span', { class: 'grow' }), btn('Continue', () => { step = 2; draw(); }, { class: 'primary' })]);
      if (!checks) await loadChecks();
      const c = checks.conn; const ov = checks.ov; const bk = checks.bk;
      const list = h('div', { class: 'checklist' },
        c ? row('ok', 'Connected to PostgreSQL ' + c.server_version, `${c.user}@${c.host}:${c.port}/${c.database}`, null)
          : row('bad', 'Cannot reach the database', checks.connErr ? checks.connErr.message : 'Check DATABASE_URL in .env and restart the container.'),
        ov && row(ov.server.is_superuser ? 'ok' : 'warn', ov.server.is_superuser ? 'The panel\'s login is a superuser' : 'The panel\'s login is not a superuser',
          ov.server.is_superuser ? 'Full backups include role passwords.' : 'Managed Postgres (e.g. Render): backups won\'t include role passwords.', ov.server.current_user),
        ov && row(ov.server.can_create_db ? 'ok' : 'warn', 'Can create databases', ov.server.can_create_db ? null : 'CREATEDB is missing; "New database" will fail.', ov.server.can_create_db ? 'yes' : 'no'),
        ov && row(ov.server.can_create_role ? 'ok' : 'warn', 'Can create roles', ov.server.can_create_role ? null : 'CREATEROLE is missing; roles and API keys need it.', ov.server.can_create_role ? 'yes' : 'no'),
        bk && row(bk.tools && bk.tools.ok ? 'ok' : 'warn', 'Backup tools (pg_dump, pg_restore, psql)', bk.tools && bk.tools.ok ? null : (bk.tools && bk.tools.message) || 'Rebuild the image with PG_MAJOR set to your server\'s version.', bk.tools && bk.tools.versions && bk.tools.versions.pg_dump ? 'v' + bk.tools.versions.pg_dump : null),
        bk && row('ok', 'Backup storage', bk.auto && bk.auto.every_hours ? `Automatic backups every ${bk.auto.every_hours} h, keeping ${bk.auto.keep}.` : 'Automatic backups are off (AUTO_BACKUP_HOURS).', bk.backup_dir),
        ov && row('ok', `${ov.databases.length} database${ov.databases.length === 1 ? '' : 's'} found`, ov.databases.slice(0, 6).map(d => d.name).join(', ') + (ov.databases.length > 6 ? '…' : '')),
      );
      body.replaceChild(list, body.lastChild);
    } else if (step === 2) {
      append(body, [h('h2', null, 'Review sign-in'), h('p', { class: 'lead' }, 'Sign-in is configured in .env, so changes need a container restart. This is what\'s set now.'), loadingView()]);
      append(foot, [back, skip, h('span', { class: 'grow' }), btn('Finish setup', () => finish(false), { class: 'primary' })]);
      if (!checks) await loadChecks();
      const a = checks.auth || {};
      const https = location.protocol === 'https:';
      const list = h('div', { class: 'checklist' },
        row(a.password_login ? 'ok' : 'warn', 'Password log-in', a.password_login ? 'Admin account from ADMIN_USERNAME / ADMIN_PASSWORD.' : 'Off (PASSWORD_LOGIN=false).', a.password_login ? a.admin_username : 'off'),
        row(a.google ? 'ok' : 'warn', 'Google sign-in', a.google ? 'Allowed: ' + a.google_allowed.join(', ') : 'Optional. Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and GOOGLE_ALLOWED_EMAILS.', a.google ? 'on' : 'off'),
        row(a.secret_key_set ? 'ok' : 'warn', 'SECRET_KEY', a.secret_key_set ? 'Sessions survive restarts.' : 'Not set: everyone is logged out on every restart.', a.secret_key_set ? 'set' : 'missing'),
        row(https ? 'ok' : 'warn', 'HTTPS', https ? 'The panel is served over HTTPS.' : 'Put the panel behind HTTPS (nginx + certbot); it has full control of your database.', location.protocol.replace(':', '')),
        row('ok', 'Session length and log-in limit', `Sessions last ${a.session_hours} h; ${a.login_rate_limit ? a.login_rate_limit.failures + ' failed log-ins per ' + a.login_rate_limit.window_minutes + ' min per IP' : ''}.`),
        row(a.admin_api_keys ? 'warn' : 'ok', 'Admin API keys (API_KEYS)', a.admin_api_keys ? 'These have full control. Keep them secret.' : 'None set.', String(a.admin_api_keys || 0)));
      body.replaceChild(list, body.lastChild);
    }
  }

  async function finish(skipped) {
    try {
      await PATCH('/api/instance', { setup_completed: true });
      await loadInstance();
      if (skipped) toast('Setup skipped. You can run it again from Settings.');
      else toast('Setup complete');
      renderShell();
      startPolling();
      if (!location.hash || location.hash === '#/setup') history.replaceState(null, '', '#/overview');
      route();
    } catch (e) { toastErr(e); }
  }

  $app.appendChild(h('div', { class: 'setup' },
    h('div', { class: 'setup-card' },
      h('div', { class: 'setup-head' }, logoMark(20), h('div', null, h('h1', null, 'Set up Central Postgres'), h('p', null, 'A few checks before you start. Takes a minute.'))),
      stepper, body, foot),
    h('div', { class: 'login-under' }, h('span', null, `Central Postgres ${versionLabel()} · self-hosted`))));
  draw();
}

// ============================================================ settings
const SETTINGS_TABS = [['general', 'General', 'settings'], ['auth', 'Authentication', 'lock'], ['backups', 'Backups', 'archive'], ['about', 'About & updates', 'info'], ['danger', 'Danger zone', 'alert']];

async function viewSettings(r, seq) {
  const tab = SETTINGS_TABS.some(t => t[0] === r.tab) ? r.tab : 'general';
  setMain({ title: 'Settings', body: null, loading: true });
  const nav = h('nav', { class: 'settings-nav' }, SETTINGS_TABS.map(([k, label, ic]) =>
    h('a', { href: link.settings(k), class: (k === tab ? 'active ' : '') + (k === 'danger' ? 'danger-link' : '') }, icon(ic, 16), label)));
  const fr = (label, sub, ctl) => h('div', { class: 'fr' }, h('div', { class: 'lb' }, h('b', null, label), sub && h('small', null, sub)), h('div', { class: 'ctl' }, ctl));
  const env = (...names) => h('span', { class: 'envline' }, names.join(' · '));
  let content;

  if (tab === 'general') {
    await loadInstance();
    if (seq !== renderSeq) return;
    const s = state.instance.settings;
    const name = h('input', { class: 'input', value: s.name, placeholder: 'Central Postgres', maxlength: 60 });
    const url = h('input', { class: 'input mono', value: s.panel_url, placeholder: location.origin });
    const theme = select([['auto', 'Follow the system'], ['light', 'Light'], ['dark', 'Dark']], s.default_theme);
    const save = btn('Save changes', async () => {
      try {
        await PATCH('/api/instance', { name: name.value, panel_url: url.value, default_theme: theme.value });
        await loadInstance(); renderSidebar(); toast('Settings saved');
      } catch (e) { toastErr(e); }
    }, { class: 'primary' });
    content = [h('div', { class: 'section' },
      h('div', { class: 'section-head' }, h('h3', null, 'General'), h('div', { class: 'desc' }, 'Stored in this instance\'s metadata database, so they move with full backups.')),
      h('div', { class: 'form-rows' },
        fr('Instance name', 'Sidebar, log-in page and browser tab.', name),
        fr('Panel URL', 'The address people use to open this panel. Used in the setup checks and connection examples.', url),
        fr('Default theme', 'Used until someone picks a theme with the top-bar button (that choice stays in their browser).', theme),
        fr('First-run setup', 'Shows the setup checks again.', h('div', null, btn('Run setup again', async () => { await PATCH('/api/instance', { setup_completed: false }); await loadInstance(); renderSetup(); })))),
      h('div', { class: 'section-foot' }, h('span', { class: 'grow' }), save))];
  } else if (tab === 'auth') {
    const a = await GET('/api/instance/auth');
    if (seq !== renderSeq) return;
    const onoff = (v) => h('span', { class: 'badge ' + (v ? 'ok' : '') }, v ? 'On' : 'Off');
    content = [
      h('div', { class: 'callout info', style: { marginBottom: '16px' } }, 'Sign-in is configured with environment variables in ', h('code', null, '.env'), '. Change them there and restart: ', h('code', null, 'docker compose up -d')),
      h('div', { class: 'section' },
        h('div', { class: 'section-head' }, h('h3', null, 'Authentication')),
        h('div', { class: 'form-rows' },
          fr('Password log-in', 'One admin account.', h('div', { class: 'row' }, onoff(a.password_login), a.admin_username && h('span', { class: 'mono' }, a.admin_username), env('PASSWORD_LOGIN', 'ADMIN_USERNAME', 'ADMIN_PASSWORD'))),
          fr('Google sign-in', 'Only these addresses (or @domains) get in. Checked on every request.', h('div', { class: 'stack', style: { gap: '6px' } },
            h('div', { class: 'row' }, onoff(a.google), env('GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_ALLOWED_EMAILS')),
            a.google ? h('div', { class: 'badges' }, a.google_allowed.map(e => h('span', { class: 'badge mono' }, e))) : null,
            h('span', { class: 'small muted' }, 'Redirect URI: ', h('code', null, a.google_redirect_url || location.origin + '/api/auth/google/callback')))),
          fr('Session length', 'How long a log-in lasts.', h('div', { class: 'row' }, h('b', null, a.session_hours + ' hours'), env('SESSION_MAX_AGE (seconds)'))),
          fr('Log-in rate limit', 'Failed attempts allowed per IP before it is blocked for a while.', h('div', { class: 'row' }, h('b', null, `${a.login_rate_limit.failures} per ${a.login_rate_limit.window_minutes} min`))),
          fr('Session key', 'Signs session cookies.', h('div', { class: 'row' }, a.secret_key_set ? h('span', { class: 'badge ok' }, 'Set') : h('span', { class: 'badge warn' }, 'Missing: restarts log everyone out'), env('SECRET_KEY'))),
          fr('Secure cookies', null, h('div', { class: 'row' }, h('span', { class: 'mono' }, a.cookie_secure), env('COOKIE_SECURE'))),
          fr('Admin API keys', 'Full-control keys for your own scripts.', h('div', { class: 'row' }, h('b', null, String(a.admin_api_keys)), env('API_KEYS'))))),
    ];
  } else if (tab === 'backups') {
    const b = await GET('/api/backup/status');
    if (seq !== renderSeq) return;
    const auto = b.auto || {};
    content = [h('div', { class: 'section' },
      h('div', { class: 'section-head' }, h('h3', null, 'Backups'), h('div', { class: 'actions' }, h('a', { class: 'btn sm', href: link.backups() }, icon('archive'), 'Open backups'))),
      h('div', { class: 'form-rows' },
        fr('Automatic backups', 'Full-server backups on a timer.', h('div', { class: 'row' },
          auto.every_hours ? h('b', null, `Every ${auto.every_hours} h, keeping ${auto.keep}`) : h('span', { class: 'badge' }, 'Off'), env('AUTO_BACKUP_HOURS', 'AUTO_BACKUP_KEEP'))),
        auto.next_run && fr('Next automatic backup', null, h('span', null, new Date(auto.next_run * 1000).toLocaleString())),
        fr('Storage path', 'A Docker volume, so backups survive redeploys.', h('div', { class: 'stack', style: { gap: '6px' } }, h('code', null, b.backup_dir), env('BACKUP_DIR'),
          h('span', { class: 'small muted' }, 'Copy one off the server: ', h('code', null, `docker cp central-postgres-application:${b.backup_dir}/<file> .`)))),
        fr('Disk space', null, h('div', { style: { maxWidth: '420px' } }, h('div', { class: 'row small' }, h('span', null, fmtBytes(b.disk.total_bytes - b.disk.free_bytes) + ' used'), h('span', { class: 'grow' }), h('span', { class: 'muted' }, fmtBytes(b.disk.free_bytes) + ' free')),
          h('div', { class: 'bar' }, h('i', { style: { width: Math.round(100 * (1 - b.disk.free_bytes / b.disk.total_bytes)) + '%' } })))),
        fr('Backup tools', 'pg_dump, pg_restore and psql in the container.', h('div', { class: 'row' }, b.tools && b.tools.ok ? h('span', { class: 'badge ok' }, 'Ready') : h('span', { class: 'badge warn' }, 'Check'), h('span', { class: 'muted small' }, (b.tools && (b.tools.message || (b.tools.versions && 'pg_dump ' + b.tools.versions.pg_dump))) || ''), env('PG_MAJOR (build arg)'))),
        fr('Largest upload', null, h('span', null, fmtBytes(b.upload_max_bytes), ' ', env('BACKUP_UPLOAD_MAX_GB')))))];
  } else if (tab === 'about') {
    const a = state.about = await GET('/api/instance/about');
    if (seq !== renderSeq) return;
    paintUpdatePill();
    const l = a.latest || {};
    const cmd = a.update_command;
    const banner = l.status === 'update'
      ? h('div', { class: 'update-banner' }, icon('upload', 20), h('div', { class: 'tx' }, h('b', null, `Update available: v${l.latest}`), h('small', null, `You're on v${a.version}.${l.published_at ? ' Released ' + new Date(l.published_at).toLocaleDateString() + '.' : ''}`)),
        l.notes_url && h('a', { class: 'btn sm', href: l.notes_url, target: '_blank', rel: 'noopener' }, 'Release notes', icon('external', 13)))
      : l.status === 'current' ? h('div', { class: 'update-banner ok' }, icon('check', 20), h('div', { class: 'tx' }, h('b', null, 'You\'re up to date'), h('small', null, `v${a.version} is the latest release.`)))
        : h('div', { class: 'update-banner muted' }, icon('info', 20), h('div', { class: 'tx' }, h('b', null, l.status === 'disabled' ? 'Update checks are off' : l.status === 'none' ? 'No releases published yet' : 'Couldn\'t check for updates'), h('small', null, l.message || '')));
    const check = btn('Check now', async () => {
      try { a.latest = await POST('/api/instance/check-updates'); state.about = a; route(); } catch (e) { toastErr(e); }
    }, { class: 'sm', icon: 'refresh' });
    content = [banner, h('div', { class: 'section' },
      h('div', { class: 'section-head' }, h('h3', null, 'About this instance'), h('div', { class: 'actions' }, a.update_check ? check : null)),
      h('div', { class: 'form-rows' },
        fr('Version', null, h('div', { class: 'row' }, h('span', { class: 'ver', style: { height: '22px', fontSize: '12px' } }, 'v' + a.version), a.release_notes_url && h('a', { href: a.release_notes_url, target: '_blank', rel: 'noopener', class: 'small' }, 'All releases'))),
        fr('Docker image', 'Set with the IMAGE_TAG build arg.', h('span', { class: 'mono' }, a.image_tag)),
        fr('Container uptime', null, h('span', null, since(a.started_at), h('span', { class: 'muted small' }, ' · started ' + new Date(a.started_at).toLocaleString()))),
        fr('PostgreSQL server', null, h('span', { class: 'mono' }, a.server_version || '—')),
        fr('PostgreSQL client (pg_dump)', null, h('span', { class: 'mono' }, a.pg_dump || 'not installed')),
        fr('Python', null, h('span', { class: 'mono' }, a.python)),
        fr('Update command', 'Run this on the server, in the folder with docker-compose.yml. Set UPDATE_COMMAND to change it.', h('div', { class: 'stack', style: { gap: '8px' } }, codeBlock(cmd))),
        fr('Update checks', 'Looks at GitHub releases every 6 hours.', h('div', { class: 'row' }, h('span', { class: 'mono' }, a.update_repo), env('UPDATE_REPO', 'UPDATE_CHECK')))))];
  } else {
    content = [h('div', { class: 'section danger-zone' },
      h('div', { class: 'section-head' }, h('h3', null, 'Danger zone')),
      h('div', { class: 'danger-row' }, h('div', { class: 'tx' }, h('b', null, 'Clear the activity log'), h('small', null, 'Deletes every entry. Entries older than the retention period are removed automatically.')),
        btn('Clear log', async () => {
          if (!await confirmDanger({ title: 'Clear the activity log?', message: 'Every entry is deleted. This cannot be undone.', confirmLabel: 'Clear log', typeToConfirm: 'clear' })) return;
          try { const r2 = await DEL('/api/activity'); toast(`Deleted ${fmtNum(r2.deleted)} entries`); } catch (e) { toastErr(e); }
        }, { class: 'danger' })),
      h('div', { class: 'danger-row' }, h('div', { class: 'tx' }, h('b', null, 'Revoke API keys'), h('small', null, 'Revoke app keys one by one on the API keys page; each revoke drops that key\'s Postgres role.')),
        h('a', { class: 'btn', href: link.keys() }, 'Open API keys')),
      h('div', { class: 'danger-row' }, h('div', { class: 'tx' }, h('b', null, 'Reset first-run setup'), h('small', null, 'Shows the setup checks at the next page load. Changes nothing else.')),
        btn('Reset setup', async () => { await PATCH('/api/instance', { setup_completed: false }); await loadInstance(); toast('Setup will show at the next page load'); })))];
  }
  setMain({
    title: 'Settings',
    sub: 'This instance\'s name, sign-in, backups and version.',
    body: h('div', { class: 'settings-layout' }, nav, h('div', null, content)),
  });
}

// ============================================================ activity log
const ACT_CATS = [['', 'All actions'], ['database', 'Databases'], ['schema', 'Schema / DDL'], ['data', 'Data'], ['sql', 'SQL console'], ['role', 'Roles & grants'], ['key', 'API keys'], ['backup', 'Backups'], ['auth', 'Sign-ins'], ['connection', 'Connections'], ['redis', 'Redis'], ['settings', 'Settings'], ['other', 'Other']];
async function viewActivity(r, seq) {
  setMain({ title: 'Activity log', body: null, loading: true });
  const f = state.actFilter || (state.actFilter = { category: '', actor: '', q: '' });
  const [facets, rows] = await Promise.all([GET('/api/activity/facets'), GET('/api/activity' + qs({ limit: 100, category: f.category, actor: f.actor, q: f.q }))]);
  if (seq !== renderSeq) return;
  state.activityFacets = facets;
  const tbody = h('tbody');
  let last = rows.length ? rows[rows.length - 1].id : null;
  const more = btn('Load older', async () => {
    try {
      const older = await GET('/api/activity' + qs({ limit: 100, before: last, category: f.category, actor: f.actor, q: f.q }));
      older.forEach(a => tbody.appendChild(actRow(a)));
      if (older.length) last = older[older.length - 1].id;
      if (older.length < 100) more.remove();
    } catch (e) { toastErr(e); }
  }, { class: 'sm' });
  const catSel = select(ACT_CATS, f.category, { onchange: (e) => { f.category = e.target.value; route(); } });
  const actorSel = select([['', 'Everyone'], ...facets.actors.map(a => [a, a])], f.actor, { onchange: (e) => { f.actor = e.target.value; route(); } });
  const q = h('input', { class: 'input', placeholder: 'Search target, action, detail…', value: f.q });
  let t = null;
  q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { f.q = q.value.trim(); route(); }, 350); });
  rows.forEach(a => tbody.appendChild(actRow(a)));
  setMain({
    title: 'Activity log',
    sub: 'Changes made from this panel and with admin API keys: schema changes, grants, backups, keys and sign-ins.',
    actions: [btn('Refresh', () => route(), { icon: 'refresh' }), btn('Export CSV', () => download('/api/activity/export' + qs({ category: f.category, actor: f.actor, q: f.q })), { icon: 'download' })],
    body: h('div', { class: 'section' },
      h('div', { class: 'filter-bar' }, field('Member', actorSel), field('Action', catSel), h('div', { class: 'searchbox', style: { alignSelf: 'flex-end' } }, icon('search', 14), q),
        h('span', { class: 'grow' }), h('span', { class: 'faint small', style: { alignSelf: 'center' } }, `${fmtNum(facets.total)} entries · kept ${facets.retention_days} days`)),
      rows.length ? h('div', { class: 'scroll-x' }, h('table', { class: 'list' },
        h('thead', null, h('tr', null, h('th', null, 'Member'), h('th', null, 'Action'), h('th', null, 'Target / detail'), h('th', null, 'Database'), h('th', null, 'When'))),
        tbody)) : h('div', { class: 'empty' }, f.category || f.actor || f.q ? 'Nothing matches these filters.' : 'Nothing logged yet. Changes you make in the panel show up here.'),
      rows.length >= 100 ? h('div', { class: 'section-foot' }, more) : null),
  });
  setTimeout(() => { if (f.q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }, 0);
}
function actRow(a) {
  const when = new Date(a.at);
  return h('tr', null,
    h('td', null, h('div', { class: 'who-cell' }, h('span', { class: 'avatar' }, a.actor === 'system' || a.actor === 'job' ? icon('server', 12) : initials(a.actor)), h('span', null, a.actor))),
    h('td', null, h('span', { class: 'cat' }, icon(a.ok ? (CAT_ICON[a.category] || 'activity') : 'alert', 14), a.action), !a.ok && h('span', { class: 'badge danger', style: { marginLeft: '6px' } }, a.status ? String(a.status) : 'failed')),
    h('td', { style: { maxWidth: '520px' } }, a.target && h('div', { class: 'act-target' }, a.target), a.detail && h('div', { class: 'act-detail' }, a.detail), !a.target && !a.detail && h('span', { class: 'faint' }, '—')),
    h('td', { class: 'mono muted' }, a.database || '—'),
    h('td', { class: 'when', title: (a.ip ? 'IP ' + a.ip + ' · ' : '') + when.toLocaleString() }, when.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + ' ' + when.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      h('div', { class: 'faint small' }, since(a.at) + ' ago')));
}

// ============================================================ relationship diagram (ER)
function dbTabs(db, active) {
  return h('div', { class: 'tabs db-tabs' },
    h('a', { href: link.db(db), class: active === 'db' ? 'active' : null }, icon('table', 15), 'Tables'),
    h('a', { href: link.diagram(db), class: active === 'diagram' ? 'active' : null }, icon('share', 15), 'Relationships'),
    h('a', { href: link.access(db), class: active === 'access' ? 'active' : null }, icon('shield', 15), 'Access & ownership'));
}

const ERD = { W: 248, HEAD: 34, ROW: 22, PAD: 6, GX: 150, GXW: 40, GY: 28 };

// Layered layout: referenced ("parent") tables to the left, tables holding the foreign
// keys to the right; within a layer, nodes are ordered by the position of what they
// link to (barycenter sweeps). Tall layers wrap into extra columns. Tables without
// any foreign key go into a grid after the linked part.
function erdLayout(nodes, edges) {
  const parents = new Map(nodes.map(n => [n.id, new Set()]));
  const children = new Map(nodes.map(n => [n.id, new Set()]));
  for (const e of edges) {
    if (e.from === e.to || !parents.has(e.from) || !parents.has(e.to)) continue;
    parents.get(e.from).add(e.to); children.get(e.to).add(e.from);
  }
  const linked = nodes.filter(n => parents.get(n.id).size || children.get(n.id).size);
  const isolated = nodes.filter(n => !parents.get(n.id).size && !children.get(n.id).size);
  const rank = new Map(); const visiting = new Set();
  const rk = (id) => {
    if (rank.has(id)) return rank.get(id);
    if (visiting.has(id)) return 0;
    visiting.add(id);
    let r = 0;
    for (const p of parents.get(id)) r = Math.max(r, rk(p) + 1);
    visiting.delete(id); rank.set(id, r);
    return r;
  };
  linked.forEach(n => rk(n.id));
  const layers = [];
  for (const n of linked) (layers[rank.get(n.id)] = layers[rank.get(n.id)] || []).push(n);
  for (const L of layers) L.sort((a, b) => children.get(b.id).size - children.get(a.id).size || a.id.localeCompare(b.id));
  const pos = new Map();
  const index = () => layers.forEach(L => L && L.forEach((n, i) => pos.set(n.id, i / Math.max(1, L.length - 1))));
  index();
  const bary = (n, rel) => { const ps = [...rel.get(n.id)].filter(id => pos.has(id)); return ps.length ? ps.reduce((s, id) => s + pos.get(id), 0) / ps.length : pos.get(n.id); };
  for (let it = 0; it < 6; it++) {
    for (let l = 1; l < layers.length; l++) if (layers[l]) { layers[l].sort((a, b) => bary(a, parents) - bary(b, parents)); index(); }
    for (let l = layers.length - 2; l >= 0; l--) if (layers[l]) { layers[l].sort((a, b) => bary(a, children) - bary(b, children)); index(); }
  }
  const area = nodes.reduce((s, n) => s + (ERD.W + ERD.GXW) * (n.h + ERD.GY), 0);
  const H = Math.max(1100, Math.sqrt(area) * 1.15);
  let x = 0;
  for (const L of layers) {
    if (!L) continue;
    let y = 0; let cx = x;
    const total = L.reduce((s, n) => s + n.h + ERD.GY, 0);
    if (total <= H) y = Math.max(0, (Math.min(H, total) - total) / 2);
    for (const n of L) {
      if (y > 0 && y + n.h > H) { cx += ERD.W + ERD.GXW; y = 0; }
      n.x = cx; n.y = y; y += n.h + ERD.GY;
    }
    x = cx + ERD.W + ERD.GX;
  }
  // unlinked tables: a grid after the linked part
  let gx = linked.length ? x : 0; let gy = 0;
  const gridH = linked.length ? H : Math.max(900, Math.sqrt(area) * 0.9);
  for (const n of isolated) {
    if (gy > 0 && gy + n.h > gridH) { gx += ERD.W + ERD.GXW; gy = 0; }
    n.x = gx; n.y = gy; gy += n.h + ERD.GY;
  }
  return { linked: linked.length, isolated: isolated.length };
}

async function viewDiagram(r, seq) {
  const db = r.db;
  const schema = r.schema || state.schema || 'public';
  const crumbs = [['Databases', link.databases()], [db, link.db(db), true]];
  setMain({ title: 'Relationships', crumbs, flush: true, tabs: dbTabs(db, 'diagram'), loading: true });
  const prefs = store.get('erd', { keys: false, unlinked: true, views: false });
  const [data, schemas] = await Promise.all([
    GET(`/api/db/${enc(db)}/relationships` + qs({ schema, views: prefs.views ? 'true' : null })),
    GET(`/api/db/${enc(db)}/schemas`).catch(() => state.schemas),
  ]);
  if (seq !== renderSeq) return;

  const keyOf = (s, t) => s + '.' + t;
  const fkCols = new Map(); // table key -> Map(col -> fk)
  for (const f of data.foreign_keys) {
    const k = keyOf(f.from_schema, f.from_table);
    if (!fkCols.has(k)) fkCols.set(k, new Map());
    f.from_columns.forEach(c => fkCols.get(k).set(c, f));
  }
  const refCols = new Map(); // columns other tables point at
  for (const f of data.foreign_keys) {
    const k = keyOf(f.to_schema, f.to_table);
    if (!refCols.has(k)) refCols.set(k, new Set());
    f.to_columns.forEach(c => refCols.get(k).add(c));
  }
  const all = [...data.tables, ...data.external].map(t => ({ ...t, id: keyOf(t.schema, t.name) }));
  const byId = new Map(all.map(t => [t.id, t]));
  const edges = data.foreign_keys.map(f => ({ fk: f, from: keyOf(f.from_schema, f.from_table), to: keyOf(f.to_schema, f.to_table) })).filter(e => byId.has(e.from) && byId.has(e.to));
  const degree = new Map(all.map(t => [t.id, 0]));
  edges.forEach(e => { degree.set(e.from, degree.get(e.from) + 1); if (e.to !== e.from) degree.set(e.to, degree.get(e.to) + 1); });

  const viewport = h('div', { class: 'erd-viewport', tabindex: '0' });
  const world = h('div', { class: 'erd-world' });
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('class', 'erd-edges');
  world.appendChild(svg);
  viewport.appendChild(world);
  const listEl = h('div', { class: 'erd-list' });
  const search = h('input', { class: 'input sm', placeholder: 'Find a table or column', 'aria-label': 'Find a table or column' });
  const zoomLabel = h('span', { class: 'erd-zoom-label' }, '100%');
  let tx = 0, ty = 0, k = 1;
  let visible = [];
  let nodeEls = new Map(); let edgeEls = [];

  const apply = () => { world.style.transform = `translate(${tx}px, ${ty}px) scale(${k})`; zoomLabel.textContent = Math.round(k * 100) + '%'; };
  const zoomAt = (px, py, f) => {
    const nk = Math.max(0.08, Math.min(2.5, k * f));
    tx = px - (px - tx) * (nk / k); ty = py - (py - ty) * (nk / k); k = nk; apply();
  };
  const fit = () => {
    if (!visible.length) return;
    const minX = Math.min(...visible.map(n => n.x)); const minY = Math.min(...visible.map(n => n.y));
    const maxX = Math.max(...visible.map(n => n.x + ERD.W)); const maxY = Math.max(...visible.map(n => n.y + n.h));
    const vw = viewport.clientWidth || 1000; const vh = viewport.clientHeight || 600;
    k = Math.max(0.08, Math.min(1, (vw - 60) / (maxX - minX), (vh - 60) / (maxY - minY)));
    tx = (vw - (maxX - minX) * k) / 2 - minX * k; ty = (vh - (maxY - minY) * k) / 2 - minY * k; apply();
  };
  const centerOn = (n) => {
    const vw = viewport.clientWidth; const vh = viewport.clientHeight;
    k = Math.max(k, 0.85);
    tx = vw / 2 - (n.x + ERD.W / 2) * k; ty = vh / 2 - (n.y + Math.min(n.h, vh / k) / 2) * k; apply();
    const el = nodeEls.get(n.id);
    if (el) { el.classList.remove('pulse'); void el.offsetWidth; el.classList.add('pulse'); }
  };

  function shownColumns(t) {
    if (!prefs.keys) return { cols: t.columns, hidden: 0 };
    const fk = fkCols.get(t.id) || new Map(); const ref = refCols.get(t.id) || new Set();
    const cols = t.columns.filter(c => c.pk || fk.has(c.name) || ref.has(c.name));
    return { cols, hidden: t.columns.length - cols.length };
  }

  function draw() {
    for (const el of world.querySelectorAll('.erd-node')) el.remove();
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    nodeEls = new Map(); edgeEls = [];
    visible = all.filter(t => prefs.unlinked || degree.get(t.id) > 0);
    for (const t of visible) {
      const { cols, hidden } = shownColumns(t);
      t.shown = cols;
      t.h = ERD.HEAD + cols.length * ERD.ROW + (hidden ? ERD.ROW : 0) + ERD.PAD;
    }
    const stats = erdLayout(visible, edges);
    const maxX = Math.max(0, ...visible.map(n => n.x + ERD.W)) + 200;
    const maxY = Math.max(0, ...visible.map(n => n.y + n.h)) + 200;
    svg.setAttribute('width', maxX); svg.setAttribute('height', maxY);

    for (const t of visible) {
      const fk = fkCols.get(t.id) || new Map();
      const el = h('div', { class: 'erd-node' + (t.external ? ' ext' : '') + (degree.get(t.id) ? '' : ' lonely'), style: { left: t.x + 'px', top: t.y + 'px', width: ERD.W + 'px' }, 'data-id': t.id },
        h('div', { class: 'erd-head', title: (t.external ? t.schema + '.' : '') + t.name + (t.comment ? ' · ' + t.comment : '') },
          icon(t.kind === 'v' || t.kind === 'm' ? 'view' : 'table', 13),
          h('span', { class: 'nm' }, t.external ? t.schema + '.' + t.name : t.name),
          h('span', { class: 'rc' }, t.external ? 'other schema' : (t.kind === 'v' ? 'view' : t.row_estimate ? shortNum(t.row_estimate) : ''))),
        t.shown.map(c => {
          const f = fk.get(c.name);
          return h('div', { class: 'erd-col' + (c.pk ? ' pk' : '') + (f ? ' fk' : ''), 'data-col': c.name,
            title: f ? `${c.name} → ${f.to_schema === schema ? '' : f.to_schema + '.'}${f.to_table}.${f.to_columns.join(', ')} (on delete ${f.on_delete.toLowerCase()})` : `${c.name} ${c.type}${c.nullable ? '' : ' not null'}` },
            h('span', { class: 'kk' }, c.pk ? 'PK' : f ? 'FK' : ''),
            h('span', { class: 'cn' }, c.name), h('span', { class: 'ct' }, c.type + (c.nullable ? '' : ' !')));
        }),
        t.shown.length < t.columns.length ? h('div', { class: 'erd-more' }, `+${t.columns.length - t.shown.length} more column${t.columns.length - t.shown.length === 1 ? '' : 's'}`) : null);
      world.appendChild(el);
      nodeEls.set(t.id, el);
    }
    const rowY = (t, col) => {
      const i = t.shown.findIndex(c => c.name === col);
      return t.y + (i < 0 ? ERD.HEAD / 2 : ERD.HEAD + i * ERD.ROW + ERD.ROW / 2);
    };
    for (const e of edges) {
      const a = byId.get(e.from); const b = byId.get(e.to);
      if (!nodeEls.has(a.id) || !nodeEls.has(b.id)) continue;
      const ay = rowY(a, e.fk.from_columns[0]); const by = rowY(b, e.fk.to_columns[0]);
      let d; let sx; let ex;
      if (a === b) { sx = a.x + ERD.W; ex = sx; d = `M${sx},${ay} C${sx + 60},${ay} ${sx + 60},${by} ${ex},${by}`; }
      else {
        let sdir; let edir;
        if (a.x > b.x + ERD.W) { sx = a.x; sdir = -1; ex = b.x + ERD.W; edir = 1; }
        else if (a.x + ERD.W < b.x) { sx = a.x + ERD.W; sdir = 1; ex = b.x; edir = -1; }
        else { sx = a.x + ERD.W; sdir = 1; ex = b.x + ERD.W; edir = 1; }
        const dx = Math.max(50, Math.abs(ex - sx) / 2);
        d = `M${sx},${ay} C${sx + sdir * dx},${ay} ${ex + edir * dx},${by} ${ex},${by}`;
      }
      const g = document.createElementNS(svgNS, 'g');
      g.setAttribute('class', 'erd-edge');
      const p = document.createElementNS(svgNS, 'path'); p.setAttribute('d', d);
      const title = document.createElementNS(svgNS, 'title');
      title.textContent = `${e.fk.from_table}(${e.fk.from_columns.join(', ')}) → ${e.fk.to_table}(${e.fk.to_columns.join(', ')}) · ${e.fk.name}`;
      const c1 = document.createElementNS(svgNS, 'circle'); c1.setAttribute('cx', sx); c1.setAttribute('cy', ay); c1.setAttribute('r', 3);
      const c2 = document.createElementNS(svgNS, 'circle'); c2.setAttribute('cx', ex); c2.setAttribute('cy', by); c2.setAttribute('r', 4.5); c2.setAttribute('class', 'one');
      g.append(title, p, c1, c2);
      svg.appendChild(g);
      edgeEls.push({ e, g });
    }
    drawList();
    paintSearch();
    clear(statsEl).append(`${data.tables.length} table${data.tables.length === 1 ? '' : 's'} · ${data.foreign_keys.length} foreign key${data.foreign_keys.length === 1 ? '' : 's'}${stats.isolated ? ' · ' + stats.isolated + ' not linked' : ''}${data.external.length ? ' · ' + data.external.length + ' from other schemas' : ''}`);
  }

  // hover: light up a table's links
  const related = (id) => {
    const ids = new Set([id]);
    for (const { e } of edgeEls) if (e.from === id || e.to === id) { ids.add(e.from); ids.add(e.to); }
    return ids;
  };
  const focus = (id) => {
    world.classList.toggle('focusing', !!id);
    const ids = id ? related(id) : new Set();
    nodeEls.forEach((el, nid) => { el.classList.toggle('rel', ids.has(nid)); el.classList.toggle('self', nid === id); });
    for (const { e, g } of edgeEls) g.classList.toggle('rel', !!id && (e.from === id || e.to === id));
    if (id) for (const { g } of edgeEls) if (g.classList.contains('rel')) svg.appendChild(g);
  };
  world.addEventListener('mouseover', (ev) => { const n = ev.target.closest('.erd-node'); if (!dragging) focus(n ? n.dataset.id : null); });
  world.addEventListener('mouseleave', () => focus(null));

  // pan (drag), zoom (Ctrl/⌘ + wheel or pinch), scroll to pan; a click without a drag opens the table
  let dragging = false; let moved = 0; let last = null;
  viewport.addEventListener('mousedown', (ev) => {
    if (ev.button !== 0) return;
    dragging = true; moved = 0; last = [ev.clientX, ev.clientY]; viewport.classList.add('grabbing');
  });
  const move = (ev) => {
    if (!document.body.contains(viewport)) { window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up); return; }
    if (!dragging) return;
    tx += ev.clientX - last[0]; ty += ev.clientY - last[1]; moved += Math.abs(ev.clientX - last[0]) + Math.abs(ev.clientY - last[1]);
    last = [ev.clientX, ev.clientY]; apply();
  };
  window.addEventListener('mousemove', move);
  const up = (ev) => {
    if (!dragging) return;
    dragging = false; viewport.classList.remove('grabbing');
    if (!document.body.contains(viewport)) { window.removeEventListener('mouseup', up); window.removeEventListener('mousemove', move); return; }
    const n = ev.target.closest && ev.target.closest('.erd-node');
    if (n && moved < 5) {
      const t = byId.get(n.dataset.id);
      go(link.table(db, t.schema, t.name, 'structure'));
    }
  };
  window.addEventListener('mouseup', up);
  viewport.addEventListener('wheel', (ev) => {
    ev.preventDefault();
    const rect = viewport.getBoundingClientRect();
    if (ev.ctrlKey || ev.metaKey) zoomAt(ev.clientX - rect.left, ev.clientY - rect.top, Math.exp(-ev.deltaY * 0.008));
    else { tx -= ev.deltaX; ty -= ev.deltaY; apply(); }
  }, { passive: false });
  viewport.addEventListener('keydown', (ev) => {
    if (ev.target !== viewport) return;
    const c = [viewport.clientWidth / 2, viewport.clientHeight / 2];
    if (ev.key === '+' || ev.key === '=') zoomAt(c[0], c[1], 1.2);
    else if (ev.key === '-') zoomAt(c[0], c[1], 1 / 1.2);
    else if (ev.key === '0') fit();
  });

  // side list + search
  function matches(t, q) { return !q || t.name.toLowerCase().includes(q) || t.columns.some(c => c.name.toLowerCase().includes(q)); }
  function drawList() {
    clear(listEl);
    const q = search.value.trim().toLowerCase();
    const items = visible.filter(t => matches(t, q)).sort((a, b) => (a.external - b.external) || a.name.localeCompare(b.name));
    if (!items.length) listEl.appendChild(h('div', { class: 'empty' }, 'No match'));
    for (const t of items) {
      listEl.appendChild(h('button', { type: 'button', class: 'it', onclick: () => { centerOn(t); focus(t.id); }, onmouseenter: () => focus(t.id), onmouseleave: () => focus(null) },
        icon(t.kind === 'v' || t.kind === 'm' ? 'view' : 'table', 13),
        h('span', { class: 'nm' }, t.external ? t.schema + '.' + t.name : t.name),
        h('span', { class: 'n', title: 'Foreign keys to and from this table' }, degree.get(t.id) ? String(degree.get(t.id)) : '–')));
    }
  }
  function paintSearch() {
    const q = search.value.trim().toLowerCase();
    world.classList.toggle('searching', !!q);
    nodeEls.forEach((el, id) => el.classList.toggle('match', !!q && matches(byId.get(id), q)));
    nodeEls.forEach((el) => el.querySelectorAll('.erd-col').forEach(c => c.classList.toggle('hit', !!q && c.dataset.col.toLowerCase().includes(q))));
  }
  search.addEventListener('input', () => { drawList(); paintSearch(); });
  search.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') { const q = search.value.trim().toLowerCase(); const t = visible.find(x => matches(x, q)); if (t) centerOn(t); }
    if (ev.key === 'Escape') { search.value = ''; drawList(); paintSearch(); }
  });

  const toggle = (label, keyName, onChange, title) => {
    const c = checkbox(label, prefs[keyName], { onchange: (e) => { prefs[keyName] = e.target.checked; store.set('erd', prefs); onChange(); } });
    c.title = title; return c;
  };
  const statsEl = h('span', { class: 'faint small' });
  const schemaSel = select(schemas.map(s => [s.name, `${s.name} (${s.tables})`]), schema, { class: 'input sm', style: { width: 'auto' }, 'aria-label': 'Schema', onchange: (e) => go(link.diagram(db, e.target.value)) });
  const toolbar = h('div', { class: 'toolbar' },
    h('span', { class: 'small muted' }, 'Schema'), schemaSel,
    h('span', { class: 'vsep' }),
    toggle('Keys only', 'keys', () => { draw(); fit(); }, 'Show only primary key, foreign key and referenced columns'),
    toggle('Unlinked tables', 'unlinked', () => { draw(); fit(); }, 'Show tables that have no foreign keys'),
    toggle('Views', 'views', () => route(), 'Include views and materialized views'),
    h('span', { class: 'grow' }), statsEl);
  const zoomBar = h('div', { class: 'erd-zoom' },
    btn('', () => zoomAt(viewport.clientWidth / 2, viewport.clientHeight / 2, 1 / 1.25), { class: 'sm ghost icon', icon: 'minus', title: 'Zoom out (−)' }),
    zoomLabel,
    btn('', () => zoomAt(viewport.clientWidth / 2, viewport.clientHeight / 2, 1.25), { class: 'sm ghost icon', icon: 'plus', title: 'Zoom in (+)' }),
    h('span', { class: 'vsep' }),
    btn('Fit', fit, { class: 'sm ghost', title: 'Fit to screen (0)' }));
  const legend = h('div', { class: 'erd-legend' },
    h('span', null, h('b', { class: 'kk pk' }, 'PK'), 'primary key'), h('span', null, h('b', { class: 'kk fk' }, 'FK'), 'foreign key'),
    h('span', null, h('i', { class: 'ln' }), 'links to'), h('span', { class: 'faint' }, 'Drag to move · scroll to pan · ' + (IS_MAC ? '⌘' : 'Ctrl') + ' + scroll to zoom · click a table to open it'));

  setMain({
    title: 'Relationships',
    crumbs,
    flush: true,
    sub: h('span', null, 'How the tables in ', h('span', { class: 'mono' }, db + '.' + schema), ' link to each other through foreign keys'),
    actions: [btn('Refresh', () => route(), { icon: 'refresh' })],
    tabs: dbTabs(db, 'diagram'),
    body: [toolbar, h('div', { class: 'erd-layout' },
      h('div', { class: 'erd-stage' }, viewport, zoomBar, legend,
        !data.tables.length ? h('div', { class: 'erd-empty' }, 'No tables in this schema.') : null),
      h('aside', { class: 'erd-side' }, h('div', { class: 'side-search' }, h('div', { class: 'searchbox' }, icon('search', 13), search)), listEl))],
  });
  draw();
  requestAnimationFrame(fit);
}

// ============================================================ boot
function applyDefaultTheme(t) {
  // The server's default applies until someone picks a theme in this browser.
  let mine = null;
  try { mine = localStorage.getItem('cp:theme'); } catch { /* storage blocked */ }
  if (mine == null && (t === 'light' || t === 'dark')) document.documentElement.setAttribute('data-theme', t);
}
async function loadInstance() {
  try {
    state.instance = await GET('/api/instance');
    applyDefaultTheme(state.instance.settings.default_theme);
  } catch (e) {
    state.instance = state.instance || { name: 'Central Postgres', version: '', settings: {}, first_run: false };
  }
  return state.instance;
}

async function boot() {
  try {
    const me = await api('GET', '/api/auth/me');
    state.user = me.user;
    state.me = me;
  } catch (e) {
    renderLogin(e.status === 401 ? undefined : e.message);
    return;
  }
  await loadInstance();
  if (state.instance.first_run && state.me.method !== 'api-key') {
    try { await loadDatabases(); await loadSchemaAndTables(); } catch { /* shown in the setup checks */ }
    renderSetup();
    return;
  }
  renderShell();
  startPolling();
  GET('/api/redis/projects?stats=false').then((ps) => { state.redisProjects = ps; }).catch(() => {});
  GET('/api/connection-info').then((c) => { state.conn = c; if (c.server_version) state.serverVersion = c.server_version; renderSidebar(); }).catch(() => {});
  GET('/api/instance/about').then((a) => { state.about = a; paintUpdatePill(); }).catch(() => {});
  try {
    await loadDatabases();
    await loadSchemaAndTables();
  } catch (e) {
    toastErr(e, 'Cannot reach the database');
  }
  if (!location.hash || location.hash === '#/setup') history.replaceState(null, '', '#/overview');
  route();
}
boot();
