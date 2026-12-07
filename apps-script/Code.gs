// Gala Payment Tracker: stores everything in the "Data" tab of this spreadsheet.
const SHEET_ID = '1BfyUUQHvxTlC-nAwFwfFcInGBMVQohFFz9RiOz9nSQo';
const DATA_SHEET = 'Data';
const VIEW_SHEET = '_Views';
const LOG_SHEET = '_Log';
const PROOF_SHEET = '_Proofs';
const PAY_SHEET = '_Pay';
const RATE_SHEET = '_Rates';
const BACKUP_PREFIX = 'Backup ';
const KEEP_BACKUPS = 14;
const MAX_TRASH = 100;
const CHUNK = 45000;
const HEAD = ['Record', 'ID', 'Outing', 'Name', 'Date', 'Currency', 'Amount', 'Person', 'Details'];

function doGet(e) {
  const p = (e && e.parameter) || {};
  const clean = s => String(s || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 64);
  const t = HtmlService.createTemplateFromFile('Index');
  t.boot = JSON.stringify({ admin: clean(p.admin), token: clean(p.k), editor: clean(p.e) });
  t.logic = HtmlService.createTemplateFromFile('Logic').getRawContent();
  return t.evaluate()
    .setTitle('Gala Payment Tracker')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

// Data address for the phone app (installable web app): same actions as the page, answered as JSON.
function doPost(e) {
  let out;
  try { out = api(JSON.parse((e && e.postData && e.postData.contents) || '{}')); }
  catch (err) { out = JSON.stringify({ error: String((err && err.message) || err) }); }
  return ContentService.createTextOutput(out).setMimeType(ContentService.MimeType.JSON);
}

function adminKey_() {
  const pr = PropertiesService.getScriptProperties();
  let k = pr.getProperty('ADMIN');
  if (!k) { k = Utilities.getUuid().replace(/-/g, ''); pr.setProperty('ADMIN', k); }
  return k;
}

// Run this from the editor to get your private edit link (backup way in).
function getAdminUrl() {
  const url = ScriptApp.getService().getUrl() + '?admin=' + adminKey_();
  Logger.log(url);
  return url;
}

function isOwner_(admin) {
  if (admin && admin === adminKey_()) return true;
  try {
    const a = Session.getActiveUser().getEmail();
    return !!a && a === Session.getEffectiveUser().getEmail();
  } catch (e) { return false; }
}

function ss_() { return SpreadsheetApp.openById(SHEET_ID); }
// Phase 3 expense fields: split mode, shares, items, fees, own currency and rate.
function xfields_(e) {
  const x = {};
  if (e.mode === 'shares' || e.mode === 'items') x.mode = e.mode;
  if (e.weights && typeof e.weights === 'object') x.weights = e.weights;
  if (Array.isArray(e.items) && e.items.length) x.items = e.items.map(i => ({ id: String(i.id), name: String(i.name || '').slice(0, 60), amount: Number(i.amount) || 0, who: Array.isArray(i.who) ? i.who.map(String) : [] }));
  if (Number(e.fees)) x.fees = Number(e.fees);
  if (e.cur) x.cur = String(e.cur).toUpperCase().slice(0, 3);
  if (Number(e.rate)) x.rate = Number(e.rate);
  if (e.rateAt) x.rateAt = String(e.rateAt).slice(0, 16);
  return x;
}
// Live exchange rates from Google Finance, via a hidden sheet (no extra permissions needed).
function rates_(from, to) {
  const code = c => { c = String(c || '').toUpperCase().replace(/[^A-Z]/g, ''); if (c.length !== 3) throw new Error('Use 3-letter currency codes, like PHP or USD.'); return c; };
  to = code(to); from = (from || []).map(code);
  const out = {}, need = [], cache = CacheService.getScriptCache();
  from.forEach(f => { if (f === to) out[f] = 1; else { const h = cache.get('fx_' + f + to); if (h) out[f] = Number(h); else if (need.indexOf(f) < 0) need.push(f); } });
  if (need.length) {
    const sh = sheet_(RATE_SHEET, true);
    sh.clear(); sh.getRange(1, 1, need.length, 1).setFormulas(need.map(f => ['=GOOGLEFINANCE("CURRENCY:' + f + to + '")']));
    let v = [];
    for (let i = 0; i < 8; i++) { SpreadsheetApp.flush(); v = sh.getRange(1, 1, need.length, 1).getValues(); if (v.every(r => typeof r[0] === 'number' && r[0] > 0)) break; Utilities.sleep(800); }
    need.forEach((f, i) => { const x = v[i] && v[i][0]; if (typeof x === 'number' && x > 0) { out[f] = Math.round(x * 1e6) / 1e6; cache.put('fx_' + f + to, String(out[f]), 1800); } });
  }
  const miss = from.filter(f => !out[f]);
  if (miss.length) throw new Error('Could not get a live rate for ' + miss.join(', ') + ' to ' + to + '. Type the rate in yourself.');
  return out;
}

function sheet_(name, hidden) {
  const ss = ss_();
  let s = ss.getSheetByName(name);
  if (!s) { s = ss.insertSheet(name); if (hidden) s.hideSheet(); }
  return s;
}
const tz_ = () => Session.getScriptTimeZone();
const now_ = () => Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd HH:mm');

/* ---------- shared logic (same code the page uses) ---------- */
let L_ = null;
function logic_() {
  if (!L_) {
    const src = HtmlService.createTemplateFromFile('Logic').getRawContent();
    L_ = (0, eval)('(function(){' + src + '\n;return {setS:function(x){S=x}, buildViews:buildViews};})()');
  }
  return L_;
}
function rebuildViews_(S) {
  const L = logic_();
  L.setS(JSON.parse(JSON.stringify(S)));
  const r = L.buildViews();
  writeViews_(r.views, r.pub);
}

/* ---------- storage ---------- */
function load_() {
  const S = { friends: [], outings: [], trash: [], claims: [], organizers: [], publicLevel: 'none', ownerName: 'Charlie' };
  const v = sheet_(DATA_SHEET).getDataRange().getValues();
  const O = {};
  const det = s => { try { return s ? JSON.parse(s) : {}; } catch (e) { return {}; } };
  const day = d => d instanceof Date ? Utilities.formatDate(d, tz_(), 'yyyy-MM-dd') : String(d || '');
  for (let i = 1; i < v.length; i++) {
    const [r, id, , name, date, cur, , , d] = v[i], D = det(d);
    if (r === 'Friend') S.friends.push({ id: String(id), name: String(name), access: D.access || 'own', token: D.token || '', rev: D.rev || 0 });
    else if (r === 'Outing') { const o = { id: String(id), name: String(name), date: day(date), currency: String(cur || 'CAD'), shared: !!D.shared, locked: !!D.locked, access: D.access || {}, stops: D.stops || [], rev: D.rev || 0, people: [], expenses: [], covers: [], payments: [] }; if (D.kind === 'iou') { o.kind = 'iou'; o.dir = D.dir === 'borrowed' ? 'borrowed' : 'lent'; o.note = String(D.note || ''); } S.outings.push(o); O[o.id] = o; }
    else if (r === 'Organizer') S.organizers.push({ id: String(id), name: String(name), token: D.token || '', trips: D.trips || [], rev: D.rev || 0 });
    else if (r === 'Claim' && D.id) S.claims.push(D);
    else if (r === 'Trash' && D.id) S.trash.push(D);
    else if (r === 'Setting' && name === 'publicLevel') S.publicLevel = D.value || 'none';
    else if (r === 'Setting' && name === 'ownerName') S.ownerName = D.value || 'Charlie';
  }
  for (let i = 1; i < v.length; i++) {
    const [r, id, out, name, date, , amt, person, d] = v[i], D = det(d), o = O[String(out)];
    if (!o) continue;
    if (r === 'Attendee') o.people.push(String(person));
    else if (r === 'Expense') o.expenses.push(Object.assign({ id: String(id), name: String(name), amount: Number(amt) || 0, excluded: D.excluded || [], included: D.included || null, stop: D.stop || '', paidBy: D.paidBy || 'me' }, xfields_(D)));
    else if (r === 'Cover') o.covers.push({ id: String(id), personId: String(person), expenseId: D.expenseId || '', coverers: D.coverers || [], mode: D.mode || 'equal', amounts: D.amounts || {} });
    else if (r === 'Payment') o.payments.push(Object.assign({ id: String(id), personId: String(person), to: D.to || 'me', amount: Number(amt) || 0, date: day(date) }, D.claimId ? { claimId: D.claimId } : {}));
  }
  S.hasPay = PropertiesService.getScriptProperties().getProperty('HAS_PAY') === '1';
  S.iou = true; // tells the page this server can store IOUs
  return S;
}

function save_(S) {
  const nm = id => id === 'me' ? 'You' : ((S.friends.find(f => f.id === id) || {}).name || '');
  const rows = [HEAD];
  rows.push(['Setting', '', '', 'publicLevel', '', '', '', '', JSON.stringify({ value: S.publicLevel || 'none' })]);
  rows.push(['Setting', '', '', 'ownerName', '', '', '', '', JSON.stringify({ value: S.ownerName || 'Charlie' })]);
  for (const f of S.friends) rows.push(['Friend', f.id, '', f.name, '', '', '', '', JSON.stringify({ access: f.access, token: f.token, rev: f.rev || 0 })]);
  for (const g of S.organizers || []) rows.push(['Organizer', g.id, '', g.name, '', '', '', '', JSON.stringify({ token: g.token, trips: g.trips || [], rev: g.rev || 0 })]);
  for (const o of S.outings) {
    rows.push(['Outing', o.id, '', o.name, o.date, o.currency, '', '', JSON.stringify(Object.assign({ shared: !!o.shared, locked: !!o.locked, access: o.access || {}, stops: o.stops || [], rev: o.rev || 0 }, o.kind === 'iou' ? { kind: 'iou', dir: o.dir === 'borrowed' ? 'borrowed' : 'lent', note: String(o.note || '').slice(0, 60) } : {}))]);
    for (const p of o.people) rows.push(['Attendee', '', o.id, nm(p), '', '', '', p, '']);
    for (const e of o.expenses) rows.push(['Expense', e.id, o.id, e.name, '', o.currency, Number(e.amount) || 0, '', JSON.stringify(Object.assign(e.included ? { included: e.included } : { excluded: e.excluded || [] }, e.stop ? { stop: e.stop } : {}, e.paidBy && e.paidBy !== 'me' ? { paidBy: e.paidBy } : {}, xfields_(e)))]);
    for (const c of o.covers) rows.push(['Cover', c.id, o.id, 'Covers ' + nm(c.personId), '', o.currency, '', c.personId, JSON.stringify({ expenseId: c.expenseId || '', coverers: c.coverers || [], mode: c.mode, amounts: c.amounts || {} })]);
    for (const x of o.payments) rows.push(['Payment', x.id, o.id, nm(x.personId) + ' to ' + nm(x.to || 'me'), x.date, o.currency, Number(x.amount) || 0, x.personId, JSON.stringify(Object.assign({ to: x.to || 'me' }, x.claimId ? { claimId: x.claimId } : {}))]);
  }
  for (const c of S.claims || []) rows.push(['Claim', c.id, c.outingId, nm(c.from) + ' says paid ' + nm(c.to), String(c.at || '').slice(0, 10), '', Number(c.amount) || 0, c.from, JSON.stringify(c)]);
  for (const t of S.trash || []) rows.push(['Trash', t.id, t.outingId || '', t.kind + ': ' + ((t.item && (t.item.name || t.item.id)) || ''), Utilities.formatDate(new Date(t.at || Date.now()), tz_(), 'yyyy-MM-dd'), '', '', '', JSON.stringify(t)]);
  const sh = sheet_(DATA_SHEET);
  sh.clearContents();
  sh.getRange(1, 1, rows.length, HEAD.length).setNumberFormat('@').setValues(rows.map(r => r.map(c => c === '' ? '' : (typeof c === 'number' ? c : String(c)))));
  sh.getRange(2, 7, Math.max(rows.length - 1, 1), 1).setNumberFormat('0.00');
  sh.getRange(1, 1, 1, HEAD.length).setFontWeight('bold');
  sh.setFrozenRows(1);
}

function writeViews_(views, pub) {
  const vs = sheet_(VIEW_SHEET, true);
  const vr = [['Token', 'View']];
  for (const t in views) vr.push([t, JSON.stringify(views[t])]);
  vr.push(['__public', JSON.stringify(pub)]);
  vs.clearContents();
  vs.getRange(1, 1, vr.length, 2).setNumberFormat('@').setValues(vr);
  if (!vs.isSheetHidden()) vs.hideSheet();
}

function view_(token) {
  const v = sheet_(VIEW_SHEET, true).getDataRange().getValues();
  let pub = null;
  for (let i = 1; i < v.length; i++) {
    if (token && v[i][0] === token) return JSON.parse(v[i][1]);
    if (v[i][0] === '__public') pub = v[i][1];
  }
  return pub ? JSON.parse(pub) : null;
}

/* images (proofs, QR) are stored as text chunks in hidden sheets */
function putChunks_(name, key, data) {
  const sh = sheet_(name, true), parts = [];
  for (let i = 0; i < data.length; i += CHUNK) parts.push(data.slice(i, i + CHUNK));
  const row = [key].concat(parts);
  const keys = sh.getLastRow() ? sh.getRange(1, 1, sh.getLastRow(), 1).getValues().map(r => String(r[0])) : [];
  let r = keys.indexOf(key) + 1;
  if (r) sh.getRange(r, 1, 1, sh.getLastColumn() || 1).clearContent(); else r = sh.getLastRow() + 1;
  sh.getRange(r, 1, 1, row.length).setNumberFormat('@').setValues([row]);
}
function getChunks_(name, key) {
  const sh = ss_().getSheetByName(name);
  if (!sh || !sh.getLastRow()) return '';
  const v = sh.getDataRange().getValues();
  const row = v.find(r => String(r[0]) === key);
  return row ? row.slice(1).join('') : '';
}

function log_(who, lines) {
  if (!lines.length) return;
  const sh = sheet_(LOG_SHEET, true);
  if (!sh.getLastRow()) sh.appendRow(['When', 'Who', 'What']);
  const t = now_();
  sh.getRange(sh.getLastRow() + 1, 1, lines.length, 3).setValues(lines.map(l => [t, who, l]));
}
function summarize_(before, ch) {
  const out = [], bo = id => before.outings.find(o => o.id === id);
  for (const id in ch.outings || {}) {
    const b = bo(id), d = ch.outings[id].data;
    if (!d) { out.push('Deleted trip ' + (b ? b.name : '')); continue; }
    if (!b) { out.push('Added trip ' + d.name); continue; }
    const parts = [];
    if (b.name !== d.name) parts.push('renamed from ' + b.name);
    for (const k of ['people', 'expenses', 'covers', 'payments']) {
      const n1 = (b[k] || []).length, n2 = (d[k] || []).length;
      if (n1 !== n2) parts.push(k + ' ' + n1 + ' to ' + n2);
    }
    if (JSON.stringify(b.expenses) !== JSON.stringify(d.expenses) && !parts.some(p => p.indexOf('expenses') === 0)) parts.push('expenses edited');
    if (!!b.locked !== !!d.locked) parts.push(d.locked ? 'locked' : 'unlocked');
    if (!!b.shared !== !!d.shared) parts.push(d.shared ? 'shared' : 'made private');
    out.push('Edited trip ' + d.name + (parts.length ? ' (' + parts.join(', ') + ')' : ''));
  }
  for (const id in ch.friends || {}) {
    const b = before.friends.find(f => f.id === id), d = ch.friends[id].data;
    out.push(!d ? 'Removed friend ' + (b ? b.name : '') : !b ? 'Added friend ' + d.name : 'Edited friend ' + d.name);
  }
  for (const id in ch.organizers || {}) {
    const b = (before.organizers || []).find(f => f.id === id), d = ch.organizers[id].data;
    out.push(!d ? 'Removed co-organizer ' + (b ? b.name : '') : !b ? 'Added co-organizer ' + d.name : 'Changed co-organizer ' + d.name);
  }
  return out;
}

/* ---------- backups ---------- */
function backup_() {
  const ss = ss_(), name = BACKUP_PREFIX + Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd');
  if (ss.getSheetByName(name)) return;
  const data = ss.getSheetByName(DATA_SHEET);
  if (!data || data.getLastRow() < 2) return;
  data.copyTo(ss).setName(name).hideSheet();
  const daily = ss.getSheets().map(s => s.getName()).filter(n => /^Backup \d{4}-\d\d-\d\d$/.test(n)).sort().reverse();
  daily.slice(KEEP_BACKUPS).forEach(n => ss.deleteSheet(ss.getSheetByName(n)));
}
function listBackups_() {
  return ss_().getSheets().map(s => s.getName()).filter(n => n.indexOf(BACKUP_PREFIX) === 0).sort().reverse();
}
function restore_(name) {
  const ss = ss_(), b = ss.getSheetByName(name);
  if (!b || name.indexOf(BACKUP_PREFIX) !== 0) throw new Error('Backup not found.');
  const data = sheet_(DATA_SHEET);
  data.copyTo(ss).setName(BACKUP_PREFIX + 'before restore ' + now_().replace(':', '-')).hideSheet();
  const vals = b.getDataRange().getValues();
  data.clearContents();
  data.getRange(1, 1, vals.length, vals[0].length).setValues(vals);
  return load_();
}

/* ---------- roles ---------- */
function role_(req, S) {
  if (isOwner_(req.admin)) return { kind: 'owner', who: 'Owner' };
  if (req.editor) {
    const g = (S || load_()).organizers.find(x => x.token && x.token === req.editor);
    if (g) return { kind: 'editor', org: g, who: g.name + ' (co-organizer)' };
  }
  return { kind: 'viewer' };
}
function forRole_(S, role) {
  if (role.kind === 'owner') return S;
  const trips = role.org.trips || [];
  return {
    role: 'editor', me: role.org.name, ownerName: S.ownerName, publicLevel: S.publicLevel,
    friends: S.friends.map(f => ({ id: f.id, name: f.name, access: f.access, rev: f.rev })),
    outings: S.outings.filter(o => trips.indexOf(o.id) >= 0),
    trash: (S.trash || []).filter(t => trips.indexOf(t.outingId) >= 0),
    claims: (S.claims || []).filter(c => trips.indexOf(c.outingId) >= 0),
    organizers: []
  };
}
// What a co-organizer is allowed to change: only their assigned, unlocked trips; they can add (not edit) friends.
function limitForEditor_(S, ch, org) {
  const trips = org.trips || [], out = { outings: {}, friends: {}, trash: {} }, blocked = [];
  for (const id in ch.outings || {}) {
    const c = ch.outings[id], cur = S.outings.find(o => o.id === id);
    if (!cur || trips.indexOf(id) < 0 || !c.data || cur.locked) { blocked.push(id); continue; }
    c.data.shared = cur.shared; c.data.access = cur.access; c.data.locked = cur.locked;
    out.outings[id] = c;
  }
  for (const id in ch.friends || {}) {
    const c = ch.friends[id];
    if (c.data && !S.friends.some(f => f.id === id)) { c.data.token = ''; c.data.access = 'own'; out.friends[id] = c; }
  }
  for (const id in ch.trash || {}) {
    const v = ch.trash[id], cur = S.trash.find(t => t.id === id), oid = v ? v.outingId : (cur && cur.outingId);
    if (oid && trips.indexOf(oid) >= 0) out.trash[id] = v;
  }
  return { ch: out, blocked: blocked };
}

function apply_(list, map, conflicts) {
  for (const id in map) {
    const ch = map[id], i = list.findIndex(x => x.id === id), curRev = i >= 0 ? (list[i].rev || 0) : 0;
    if (i < 0 && ch.base > 0 && ch.data) { conflicts.push(id); continue; }  // deleted elsewhere
    if (i >= 0 && curRev !== ch.base) { conflicts.push(id); continue; }      // changed elsewhere
    if (!ch.data) { if (i >= 0) list.splice(i, 1); continue; }
    ch.data.rev = curRev + 1;
    if (i >= 0) list[i] = ch.data; else list.push(ch.data);
  }
}

function friendByToken_(S, token) { return token ? S.friends.find(f => f.token && f.token === token) : null; }

/* ---------- API ---------- */
function api(req) {
  req = req || {};
  const url = ScriptApp.getService().getUrl();
  if (req.action === 'load') {
    const S = load_(), role = role_(req, S);
    if (role.kind === 'viewer') return JSON.stringify({ mode: 'viewer', view: view_(req.token) });
    return JSON.stringify({ mode: 'owner', role: role.kind, state: forRole_(S, role), url: url });
  }
  if (req.action === 'payinfo') {
    const S = load_();
    if (!friendByToken_(S, req.token) && role_(req, S).kind === 'viewer') throw new Error('Not allowed.');
    return JSON.stringify({ text: getChunks_(PAY_SHEET, 'text'), image: getChunks_(PAY_SHEET, 'qr') });
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const S = load_(), role = role_(req, S);
    if (req.action === 'claim') {
      const f = friendByToken_(S, req.token), o = S.outings.find(x => x.id === req.outingId);
      if (!f || !o || !o.shared || o.people.indexOf(f.id) < 0) throw new Error('This payment could not be recorded.');
      const amount = Math.round((Number(req.amount) || 0) * 100) / 100;
      if (!(amount > 0)) throw new Error('Enter the amount you paid.');
      const c = { id: Utilities.getUuid().slice(0, 8), outingId: o.id, from: f.id, to: String(req.to || 'me'), amount: amount, method: String(req.method || '').slice(0, 30), note: String(req.note || '').slice(0, 200), at: now_(), status: 'pending', proof: false };
      if (req.image && /^data:image\/(jpeg|png|webp);base64,/.test(req.image) && req.image.length < 400000) { putChunks_(PROOF_SHEET, c.id, req.image); c.proof = true; }
      S.claims.push(c);
      save_(S); rebuildViews_(S); log_(f.name + ' (friend)', ['Said they paid ' + amount + ' for ' + o.name]);
      return JSON.stringify({ ok: true, view: view_(req.token) });
    }
    if (role.kind === 'viewer') throw new Error('Only the owner or a co-organizer can make changes.');
    const allowed = id => role.kind === 'owner' || (role.org.trips || []).indexOf(id) >= 0;
    if (req.action === 'save') {
      const before = JSON.parse(JSON.stringify(S)), conflicts = [];
      let ch = JSON.parse(req.changes);
      if (role.kind === 'editor') { const lim = limitForEditor_(S, ch, role.org); ch = lim.ch; lim.blocked.forEach(id => conflicts.push(id)); }
      apply_(S.outings, ch.outings || {}, conflicts);
      apply_(S.friends, ch.friends || {}, conflicts);
      if (role.kind === 'owner') apply_(S.organizers, ch.organizers || {}, conflicts);
      for (const id in ch.trash || {}) {
        const i = S.trash.findIndex(t => t.id === id), v = ch.trash[id];
        if (v === null) { if (i >= 0) S.trash.splice(i, 1); } else if (i >= 0) S.trash[i] = v; else S.trash.push(v);
      }
      S.trash.sort((a, b) => (b.at || 0) - (a.at || 0)); S.trash = S.trash.slice(0, MAX_TRASH);
      if (role.kind === 'owner' && ch.settings) { S.publicLevel = ch.settings.publicLevel || 'none'; S.ownerName = ch.settings.ownerName || 'Charlie'; }
      backup_();
      save_(S); rebuildViews_(S);
      log_(role.who, summarize_(before, ch));
      return JSON.stringify({ state: forRole_(S, role), conflicts: conflicts });
    }
    if (req.action === 'rate') return JSON.stringify({ rates: rates_([].concat(req.from || []), req.to), at: now_() });
    if (req.action === 'views') { rebuildViews_(S); return JSON.stringify({ ok: true }); }
    if (req.action === 'resolve') {
      const c = S.claims.find(x => x.id === req.id);
      if (!c || !allowed(c.outingId)) throw new Error('Payment claim not found.');
      const o = S.outings.find(x => x.id === c.outingId);
      if (req.ok && c.status !== 'confirmed') {
        if (!o) throw new Error('That trip no longer exists.');
        o.payments.push({ id: 'p' + c.id, personId: c.from, to: c.to, amount: c.amount, date: c.at.slice(0, 10), claimId: c.id });
        o.rev = (o.rev || 0) + 1; c.status = 'confirmed';
      } else if (!req.ok) c.status = 'rejected';
      c.resolvedAt = now_(); c.resolvedBy = role.who;
      save_(S); rebuildViews_(S);
      log_(role.who, [(req.ok ? 'Confirmed' : 'Rejected') + ' a payment of ' + c.amount + (o ? ' for ' + o.name : '')]);
      return JSON.stringify({ state: forRole_(S, role) });
    }
    if (req.action === 'proof') {
      const c = S.claims.find(x => x.id === req.id);
      if (!c || !allowed(c.outingId)) throw new Error('Not found.');
      return JSON.stringify({ image: getChunks_(PROOF_SHEET, c.id) });
    }
    if (role.kind !== 'owner') throw new Error('Only the owner can do that.');
    if (req.action === 'setPayinfo') {
      const text = String(req.text || '').slice(0, 500);
      putChunks_(PAY_SHEET, 'text', text);
      if (req.image === '') putChunks_(PAY_SHEET, 'qr', '');
      else if (req.image && /^data:image\/(jpeg|png|webp);base64,/.test(req.image) && req.image.length < 400000) putChunks_(PAY_SHEET, 'qr', req.image);
      const has = !!(text || getChunks_(PAY_SHEET, 'qr'));
      PropertiesService.getScriptProperties().setProperty('HAS_PAY', has ? '1' : '0');
      const S2 = load_(); rebuildViews_(S2);
      return JSON.stringify({ ok: true, hasPay: S2.hasPay });
    }
    if (req.action === 'history') {
      const sh = ss_().getSheetByName(LOG_SHEET);
      const v = sh && sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, 3).getValues() : [];
      return JSON.stringify({ rows: v.slice(-150).reverse().map(r => [String(r[0]), String(r[1]), String(r[2])]) });
    }
    if (req.action === 'backups') return JSON.stringify({ backups: listBackups_() });
    if (req.action === 'restore') { const S2 = restore_(String(req.name || '')); rebuildViews_(S2); log_('Owner', ['Restored ' + req.name]); return JSON.stringify({ state: S2 }); }
  } finally { lock.releaseLock(); }
  throw new Error('Unknown action');
}
