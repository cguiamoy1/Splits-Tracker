// Splits Tracker data server.
// One Durable Object ("main") holds everything: the tracker state as JSON, payment
// screenshots, the payment QR, the change history and daily backups.
// The phone app (GitHub Pages) calls POST /api with the same actions the Apps Script used.
import { DurableObject } from 'cloudflare:workers';
import * as L from './logic.js';

// The old Apps Script server, used once to copy the data over (and as a pass-through until then).
const GAS = 'https://script.google.com/macros/s/AKfycbwjMBqCTAtLjWUUSfLYJNEyB77OpB7l3Olbfw6jm7tBQC_hpBIxxb3eWs5wn4vYdRQ/exec';
const ORIGINS = ['https://cguiamoy1.github.io', 'http://localhost:8765'];
const SESS_MS = 12 * 3600 * 1000, PIN_TRIES = 5, PIN_LOCK_MS = 15 * 60 * 1000;
const KEEP_BACKUPS = 14, MAX_TRASH = 100, KEEP_DAYS = 15, MAX_IMG = 400000, TZ = 'Asia/Manila';

const cors = req => {
  const o = req.headers.get('Origin') || '';
  return { 'Access-Control-Allow-Origin': ORIGINS.includes(o) ? o : ORIGINS[0], 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400', Vary: 'Origin' };
};

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) });
    if (url.pathname === '/api' && req.method === 'POST') {
      let body;
      try { body = JSON.parse(await req.text() || '{}'); } catch (e) { body = null; }
      const out = body ? await env.TRACKER.get(env.TRACKER.idFromName('main')).api(body) : JSON.stringify({ error: 'Bad request.' });
      return new Response(out, { headers: { 'Content-Type': 'application/json; charset=utf-8', ...cors(req) } });
    }
    return new Response('KKB Club data server is running.', { headers: { 'Content-Type': 'text/plain' } });
  }
};

const clone = x => JSON.parse(JSON.stringify(x));
const r2 = x => Math.round((Number(x) || 0) * 100) / 100;
const uid = () => crypto.randomUUID().replace(/-/g, '').slice(0, 8);
const isImg = s => typeof s === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(s) && s.length < MAX_IMG;
const parts = d => Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map(p => [p.type, p.value]));
const now = () => { const p = parts(new Date()); return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`; };
const today = () => now().slice(0, 10);

export class Tracker extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS log (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT, who TEXT, what TEXT)');
  }
  get(k) { const r = this.sql.exec('SELECT v FROM kv WHERE k = ?', k).toArray(); return r.length ? r[0].v : null; }
  put(k, v) { this.sql.exec('INSERT INTO kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v', k, v); }
  del(k) { this.sql.exec('DELETE FROM kv WHERE k = ?', k); }
  keys(prefix) { return this.sql.exec('SELECT k FROM kv WHERE k LIKE ? ORDER BY k DESC', prefix + '%').toArray().map(r => r.k); }

  load() {
    const S = JSON.parse(this.get('state') || 'null');
    if (!S) return null;
    S.trash = S.trash || []; S.claims = S.claims || []; S.organizers = S.organizers || []; S.plans = S.plans || []; S.planReqs = S.planReqs || [];
    S.hasPay = this.get('pay:has') === '1'; S.iou = true;
    return S;
  }
  save(S) {
    const keep = clone(S); delete keep.hasPay; delete keep.iou;
    this.put('state', JSON.stringify(keep));
  }
  // History and trash keep 15 days; anything older is removed for good.
  prune(S) {
    const cut = Date.now() - KEEP_DAYS * 864e5;
    const n = S.trash.length; S.trash = S.trash.filter(t => (t.at || 0) >= cut);
    for (const r of this.sql.exec('SELECT id, at FROM log').toArray()) {
      const t = Date.parse(String(r.at).replace(' ', 'T') + (/[zZ+]/.test(String(r.at)) ? '' : '+08:00'));
      if (!isNaN(t) && t < cut) this.sql.exec('DELETE FROM log WHERE id = ?', r.id);
    }
    return S.trash.length !== n;
  }
  log(who, lines) { const t = now(); for (const l of lines || []) this.sql.exec('INSERT INTO log (at, who, what) VALUES (?, ?, ?)', t, who, l); }
  backup() {
    const k = 'backup:' + today();
    if (this.get(k) || !this.get('state')) return;
    this.put(k, this.get('state'));
    this.keys('backup:').filter(n => /^backup:\d{4}-\d\d-\d\d$/.test(n)).slice(KEEP_BACKUPS).forEach(n => this.del(n));
  }
  view(S, token) {
    L.setS(clone(S));
    const r = L.buildViews();
    return (token && r.views[token]) || r.pub;
  }

  /* ---------- one-time copy from the old Apps Script server ---------- */
  async gas(req) {
    const res = await fetch((this.env && this.env.GAS_URL) || GAS, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(req), redirect: 'follow' });
    const j = await res.json();
    if (j && j.error) throw new Error(j.error);
    return j;
  }
  async importFromGas(admin) {
    const r = await this.gas({ action: 'load', admin });
    if (!r || r.mode !== 'owner' || r.role !== 'owner') return false;
    const S = r.state; delete S.hasPay; delete S.iou;
    const pay = await this.gas({ action: 'payinfo', admin }).catch(() => ({}));
    if (pay.text) this.put('pay:text', String(pay.text).slice(0, 500));
    if (isImg(pay.image)) this.put('pay:qr', pay.image);
    this.put('pay:has', pay.text || isImg(pay.image) ? '1' : '0');
    for (const c of (S.claims || []).filter(c => c.proof)) {
      const p = await this.gas({ action: 'proof', admin, id: c.id }).catch(() => ({}));
      if (isImg(p.image)) this.put('proof:' + c.id, p.image);
    }
    const h = await this.gas({ action: 'history', admin }).catch(() => ({ rows: [] }));
    for (const row of (h.rows || []).slice().reverse()) this.sql.exec('INSERT INTO log (at, who, what) VALUES (?, ?, ?)', String(row[0]), String(row[1]), String(row[2]));
    this.save(S);
    this.put('admin', admin);
    this.put('importedAt', now());
    this.log('System', ['Moved the tracker from Google Apps Script to Cloudflare']);
    return true;
  }

  /* ---------- roles ---------- */
  // Admin PIN: when set, the admin key alone isn't enough; each app session unlocks with the PIN.
  async pinHash(pin, salt) {
    const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ':' + pin));
    return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('');
  }
  sessOk(tok) {
    if (!tok || !/^[A-Za-z0-9]{16,64}$/.test(tok)) return false;
    const exp = +this.get('sess:' + tok) || 0;
    if (exp > Date.now()) return true;
    if (exp) this.del('sess:' + tok);
    return false;
  }
  newSess() { const t = uid() + uid() + uid(); this.put('sess:' + t, String(Date.now() + SESS_MS)); return t; }
  role(req, S) {
    const admin = this.get('admin');
    if (admin && req.admin && req.admin === admin) return this.get('pin:hash') && !this.sessOk(req.sess) ? { kind: 'locked' } : { kind: 'owner', who: 'Owner' };
    if (req.editor) { const g = S.organizers.find(x => x.token && x.token === req.editor); if (g) return { kind: 'editor', org: g, who: g.name + ' (co-organizer)' }; }
    return { kind: 'viewer' };
  }
  forRole(S, role) {
    if (role.kind === 'owner') return S;
    const trips = role.org.trips || [];
    return {
      role: 'editor', me: role.org.name, ownerName: S.ownerName, publicLevel: S.publicLevel, hasPay: S.hasPay, iou: true,
      friends: S.friends.map(f => ({ id: f.id, name: f.name, access: f.access, rev: f.rev })),
      outings: S.outings.filter(o => trips.includes(o.id)),
      trash: S.trash.filter(t => trips.includes(t.outingId)), plans: [], planReqs: [],
      claims: S.claims.filter(c => trips.includes(c.outingId)),
      organizers: []
    };
  }
  limitForEditor(S, ch, org) {
    const trips = org.trips || [], out = { outings: {}, friends: {}, trash: {} }, blocked = [];
    for (const id in ch.outings || {}) {
      const c = ch.outings[id], cur = S.outings.find(o => o.id === id);
      if (!cur || !trips.includes(id) || !c.data || cur.locked) { blocked.push(id); continue; }
      c.data.shared = cur.shared; c.data.locked = cur.locked;
      // Co-organizers may set what each person in the trip sees (none / own / all), nothing else about sharing.
      { const want = (c.data.access && typeof c.data.access === 'object') ? c.data.access : {}, ppl = new Set([...(cur.people || []), ...(c.data.people || [])]), acc = {};
        for (const k in want) if (ppl.has(k) && ['none', 'own', 'all'].includes(want[k])) acc[k] = want[k];
        c.data.access = acc; }
      out.outings[id] = c;
    }
    for (const id in ch.friends || {}) {
      const c = ch.friends[id];
      if (c.data && !S.friends.some(f => f.id === id)) { c.data.token = ''; c.data.access = 'own'; out.friends[id] = c; }
    }
    for (const id in ch.trash || {}) {
      const v = ch.trash[id], cur = S.trash.find(t => t.id === id), oid = v ? v.outingId : (cur && cur.outingId);
      if (oid && trips.includes(oid)) out.trash[id] = v;
    }
    return { ch: out, blocked };
  }
  // What a friend still owes `to` on one trip (after confirmed payments).
  owesOn(S, o, fid, to, cur) {
    L.setS(S); cur = cur || o.currency;
    return r2(L.calc(o).debts.filter(d => d.from === fid && d.to === to && !d.refund && (d.cur || o.currency) === cur).reduce((t, d) => t + Math.max(0, d.left), 0));
  }
  // Netting: when two people owe each other (same currency) across trips, record matching offset payments on both sides so every balance shows the net.
  applyOffsets(S) {
    L.setS(S);
    const name = id => id === 'me' ? (S.ownerName || 'Owner') : ((S.friends.find(f => f.id === id) || {}).name || 'someone');
    const title = o => o.kind === 'iou' ? (o.note || 'an IOU') : (o.name || 'a trip');
    const owed = {};
    for (const o of S.outings.slice().sort((a, b) => String(a.date).localeCompare(String(b.date)))) {
      if (o.locked) continue;
      for (const d of L.calc(o).debts) {
        if (d.refund || d.left <= 0.004) continue;
        const k = d.from + '|' + d.to + '|' + (d.cur || o.currency);
        (owed[k] = owed[k] || []).push({ o, left: r2(d.left), cur: d.cur || o.currency });
      }
    }
    const lines = [], seen = new Set();
    for (const k of Object.keys(owed)) {
      const [a, b, cur] = k.split('|'), back = b + '|' + a + '|' + cur;
      if (seen.has(k) || !owed[back]) continue; seen.add(k); seen.add(back);
      const ab = owed[k], ba = owed[back];
      const m = r2(Math.min(ab.reduce((t, x) => t + x.left, 0), ba.reduce((t, x) => t + x.left, 0)));
      if (m <= 0.004) continue;
      const pay = (list, from, to, other) => {
        let need = m;
        for (const x of list) {
          if (need <= 0.004) break;
          const amt = r2(Math.min(x.left, need)); need = r2(need - amt);
          x.o.payments.push({ id: 'n' + uid(), personId: from, to, amount: amt, date: today(), offset: true, ...(x.cur !== x.o.currency ? { cur: x.cur } : {}), note: 'Offset against ' + other.map(y => title(y.o)).filter((t, i, z) => z.indexOf(t) === i).slice(0, 3).join(', ') });
          x.o.rev = (x.o.rev || 0) + 1;
        }
      };
      pay(ab, a, b, ba); pay(ba, b, a, ab);
      lines.push('Netted ' + m + ' ' + cur + ' between ' + name(a) + ' and ' + name(b));
    }
    return lines;
  }
  // A friend's credit (money paid beyond everything they owed you) pays down whatever they owe you next, oldest first.
  applyCredits(S) {
    const lines = [];
    for (const f of S.friends) {
      const cr = f.credit || {};
      for (const cur of Object.keys(cr)) {
        let left = r2(+cr[cur] || 0); if (left <= 0.004) { delete cr[cur]; continue; }
        const outs = S.outings.filter(o => (o.people || []).includes(f.id)).sort((a, b) => String(a.date).localeCompare(String(b.date)));
        for (const o of outs) {
          if (left <= 0.004) break;
          const owe = this.owesOn(S, o, f.id, 'me', cur); if (owe <= 0.004) continue;
          const x = r2(Math.min(owe, left));
          o.payments.push({ id: 'k' + uid(), personId: f.id, to: 'me', amount: x, date: today(), note: 'Paid from credit', credit: true, ...(cur !== o.currency ? { cur } : {}) });
          o.rev = (o.rev || 0) + 1; left = r2(left - x); lines.push('Used ' + x + ' of ' + f.name + '\u2019s credit on ' + (o.name || o.note || 'a trip'));
        }
        if (left <= 0.004) delete cr[cur]; else cr[cur] = left;
        f.credit = cr; f.rev = (f.rev || 0) + 1;
      }
      if (f.credit && !Object.keys(f.credit).length) delete f.credit;
    }
    return lines;
  }

  applyChanges(list, map, conflicts) {
    for (const id in map) {
      const ch = map[id], i = list.findIndex(x => x.id === id), curRev = i >= 0 ? (list[i].rev || 0) : 0;
      if (i < 0 && ch.base > 0 && ch.data) { conflicts.push(id); continue; }
      if (i >= 0 && curRev !== ch.base) { conflicts.push(id); continue; }
      if (!ch.data) { if (i >= 0) list.splice(i, 1); continue; }
      ch.data.rev = curRev + 1;
      if (i >= 0) list[i] = ch.data; else list.push(ch.data);
    }
  }
  summarize(before, ch) {
    const out = [], bo = id => before.outings.find(o => o.id === id);
    for (const id in ch.outings || {}) {
      const b = bo(id), d = ch.outings[id].data;
      if (!d) { out.push('Deleted trip ' + (b ? b.name : '')); continue; }
      if (!b) { out.push('Added ' + (d.kind === 'iou' ? 'IOU ' : 'trip ') + d.name); continue; }
      const p = [];
      if (b.name !== d.name) p.push('renamed from ' + b.name);
      for (const k of ['people', 'expenses', 'covers', 'payments']) { const n1 = (b[k] || []).length, n2 = (d[k] || []).length; if (n1 !== n2) p.push(k + ' ' + n1 + ' to ' + n2); }
      if (JSON.stringify(b.expenses) !== JSON.stringify(d.expenses) && !p.some(x => x.startsWith('expenses'))) p.push('expenses edited');
      if (!!b.locked !== !!d.locked) p.push(d.locked ? 'locked' : 'unlocked');
      if (!!b.shared !== !!d.shared) p.push(d.shared ? 'shared' : 'made private');
      out.push('Edited ' + (d.kind === 'iou' ? 'IOU ' : 'trip ') + d.name + (p.length ? ' (' + p.join(', ') + ')' : ''));
    }
    for (const id in ch.friends || {}) { const b = before.friends.find(f => f.id === id), d = ch.friends[id].data; out.push(!d ? 'Removed friend ' + (b ? b.name : '') : !b ? 'Added friend ' + d.name : 'Edited friend ' + d.name); }
    const fn = id => (before.friends.find(f => f.id === id) || {}).name || 'a friend';
    for (const id in ch.plans || {}) { const b = before.plans.find(p => p.id === id), d = ch.plans[id].data; out.push(!d ? 'Deleted the payment plan for ' + fn(b && b.friend) : !b ? 'Set up a payment plan for ' + fn(d.friend) + ': ' + d.amounts.length + ' months' : 'Changed the payment plan for ' + fn(d.friend) + ' (' + d.amounts.length + ' months, due on day ' + d.day + ')'); }
    for (const id in ch.planReqs || {}) { const b = before.planReqs.find(p => p.id === id), d = ch.planReqs[id].data; if (d && b && b.status !== d.status) out.push((d.status === 'approved' ? 'Approved' : 'Declined') + ' a payment plan request from ' + fn(d.from)); }
    for (const id in ch.organizers || {}) { const b = before.organizers.find(f => f.id === id), d = ch.organizers[id].data; out.push(!d ? 'Removed co-organizer ' + (b ? b.name : '') : !b ? 'Added co-organizer ' + d.name : 'Changed co-organizer ' + d.name); }
    return out;
  }

  /* ---------- live exchange rates ---------- */
  // Reference rates for display only (people type the rate that counts).
  // Frankfurter first (free, no key, central-bank data); ExchangeRate-API's open feed as backup.
  // Each answer is saved and reused for an hour, so the sources see at most ~24 calls a day per pair.
  async rates(from, to) {
    const code = c => { c = String(c || '').toUpperCase().replace(/[^A-Z]/g, ''); if (c.length !== 3) throw new Error('Use 3-letter currency codes, like PHP or USD.'); return c; };
    to = code(to); from = [].concat(from || []).map(code);
    const HOUR = 60 * 60 * 1000, out = {}, src = {}, miss = [];
    let tab = null;
    const erTable = async () => {
      if (tab) return tab;
      tab = JSON.parse(this.get('fx:' + to) || 'null');
      if (!tab || Date.now() - tab.t > HOUR) {
        try {
          const j = await (await fetch('https://open.er-api.com/v6/latest/' + to)).json();
          if (j && j.result === 'success' && j.rates) { tab = { t: Date.now(), rates: j.rates }; this.put('fx:' + to, JSON.stringify(tab)); }
        } catch (e) { /* keep the saved table, if any */ }
      }
      return tab;
    };
    for (const f of from) {
      if (f === to) { out[f] = 1; continue; }
      const key = 'fxf:' + f + '>' + to;
      let hit = JSON.parse(this.get(key) || 'null');
      if (!hit || Date.now() - hit.t > HOUR) {
        try {
          const r = await fetch('https://api.frankfurter.dev/v2/rate/' + f + '/' + to, { headers: { accept: 'application/json' } });
          if (r.ok) { let j = await r.json(); if (Array.isArray(j)) j = j[0] || {}; const v = +j.rate; if (v > 0 && isFinite(v)) { hit = { t: Date.now(), rate: Math.round(v * 1e6) / 1e6, date: String(j.date || '') }; this.put(key, JSON.stringify(hit)); } }
        } catch (e) { /* use the saved value or the backup */ }
      }
      if (hit && hit.rate > 0 && Date.now() - hit.t < 3 * 24 * HOUR) { out[f] = hit.rate; src[f] = 'frankfurter'; continue; }
      const t = await erTable();
      if (t && t.rates[f] > 0) { out[f] = Math.round(1e6 / t.rates[f]) / 1e6; src[f] = 'erapi'; } else miss.push(f);
    }
    if (miss.length) throw new Error('Could not get a live rate for ' + miss.join(', ') + ' to ' + to + '. Type the rate in yourself.');
    return { rates: out, src };
  }

  /* ---------- API ---------- */
  async api(req) {
    try { return JSON.stringify(await this.handle(req || {})); }
    catch (e) { return JSON.stringify({ error: String((e && e.message) || e) }); }
  }
  async handle(req) {
    let S = this.load();
    if (!S) {
      // Not moved yet: the owner's first visit copies everything from Apps Script; until then, pass requests through.
      if (req.admin && await this.importFromGas(req.admin)) S = this.load();
      else return await this.gas(req);
    }
    if (req.action === 'unlock') {
      const admin = this.get('admin');
      if (!admin || req.admin !== admin) throw new Error('Not allowed.');
      const until = +this.get('pin:until') || 0;
      if (until > Date.now()) throw new Error('Too many wrong tries. Try again in ' + Math.ceil((until - Date.now()) / 60000) + ' min.');
      const hash = this.get('pin:hash'); if (!hash) return { sess: '' };
      if (await this.pinHash(String(req.pin || ''), this.get('pin:salt') || '') !== hash) {
        const n = (+this.get('pin:fails') || 0) + 1;
        if (n >= PIN_TRIES) { this.put('pin:until', String(Date.now() + PIN_LOCK_MS)); this.put('pin:fails', '0'); this.log('Owner', ['Admin PIN: too many wrong tries, locked for 15 minutes']); throw new Error('Too many wrong tries. Try again in 15 min.'); }
        this.put('pin:fails', String(n));
        throw new Error('Wrong PIN. ' + (PIN_TRIES - n) + ' ' + (PIN_TRIES - n === 1 ? 'try' : 'tries') + ' left.');
      }
      this.put('pin:fails', '0');
      return { sess: this.newSess() };
    }
    const role = this.role(req, S);
    if (role.kind === 'locked') return { error: 'PIN required.', locked: true };
    if (req.action === 'setPin') {
      if (role.kind !== 'owner') throw new Error('Only the owner can do that.');
      const pin = String(req.pin || '');
      if (!pin) { this.del('pin:hash'); this.del('pin:salt'); this.log('Owner', ['Removed the admin PIN']); return { ok: true, pin: false, sess: '' }; }
      if (!/^\d{4,6}$/.test(pin)) throw new Error('Use 4 to 6 digits.');
      const salt = uid() + uid(); this.put('pin:salt', salt); this.put('pin:hash', await this.pinHash(pin, salt)); this.put('pin:fails', '0');
      this.log('Owner', ['Set the admin PIN']);
      return { ok: true, pin: true, sess: this.newSess() };
    }
    if (req.action === 'load') {
      if (role.kind === 'owner' && this.prune(S)) this.save(S);
      if (role.kind === 'viewer') return { mode: 'viewer', view: this.view(S, req.token) };
      return { mode: 'owner', role: role.kind, state: this.forRole(S, role), url: '', pin: role.kind === 'owner' && !!this.get('pin:hash') };
    }
    const friend = req.token ? S.friends.find(f => f.token && f.token === req.token) : null;
    if (req.action === 'payinfo') {
      if (!friend && role.kind === 'viewer') throw new Error('Not allowed.');
      return { text: this.get('pay:text') || '', image: this.get('pay:qr') || '' };
    }
    if (req.action === 'planReq') {
      // A friend asks for a payment plan; the organizer approves (and sets the months) or declines.
      if (!friend) throw new Error('This request could not be sent.');
      if (!friend.allowPlan) throw new Error('Payment plans aren\'t available right now.');
      if (S.planReqs.some(r => r.from === friend.id && r.status === 'pending')) throw new Error('You already have a request waiting.');
      const scope = req.scope === 'trip' ? 'trip' : 'all', oid = scope === 'trip' ? String(req.outingId || '') : '';
      if (scope === 'trip' && !S.outings.some(o => o.id === oid && o.people.includes(friend.id))) throw new Error('Pick one of your trips.');
      const months = Math.max(0, Math.min(24, Math.round(Number(req.months) || 0)));
      S.planReqs.push({ id: 'r' + crypto.randomUUID().slice(0, 8), from: friend.id, scope, outingId: oid, months, note: String(req.note || '').slice(0, 200), at: now(), status: 'pending', rev: 1 });
      S.planReqs = S.planReqs.slice(-200);
      this.save(S);
      this.log(friend.name + ' (friend)', ['Asked for a payment plan' + (oid ? ' for ' + (S.outings.find(o => o.id === oid) || {}).name : '')]);
      return { ok: true, view: this.view(S, req.token) };
    }
    if (req.action === 'claim') {
      // One payment can be split across several trips (allocs); a plain claim is one trip.
      if (!friend) throw new Error('This payment could not be recorded.');
      const to = String(req.to || 'me');
      const allocs = (Array.isArray(req.allocs) && req.allocs.length ? req.allocs : [{ outingId: req.outingId, amount: req.amount }])
        .map(a => ({ o: S.outings.find(x => x.id === a.outingId), amount: r2(a.amount) })).filter(a => a.amount > 0);
      if (!allocs.length && !(Number(req.extra) > 0)) throw new Error('Enter the amount you paid.');
      if (allocs.length > 20) throw new Error('Split the payment across fewer trips.');
      for (const a of allocs) if (!a.o || !a.o.shared || !a.o.people.includes(friend.id)) throw new Error('This payment could not be recorded.');
      if (new Set(allocs.map(a => a.o.currency)).size > 1) throw new Error('A payment can only cover trips in one currency.');
      // Anything paid beyond the trips they picked goes to the rest of what they owe this person, oldest first; past that it's credit (only when paying the owner).
      const cur = allocs.length ? allocs[0].o.currency : String(req.cur || '').slice(0, 3);
      let extra = r2(Math.max(0, Number(req.extra) || 0));
      if (extra > 0) {
        if (!cur) throw new Error('This payment could not be recorded.');
        const outs = S.outings.filter(o => o.shared && o.currency === cur && (o.people || []).includes(friend.id)).sort((a, b) => String(a.date).localeCompare(String(b.date)));
        for (const o of outs) {
          if (extra <= 0.004) break;
          const taken = allocs.filter(a => a.o.id === o.id).reduce((t, a) => t + a.amount, 0);
          const room = r2(this.owesOn(S, o, friend.id, to) - taken); if (room <= 0.004) continue;
          const x = r2(Math.min(room, extra)); const ex = allocs.find(a => a.o.id === o.id);
          if (ex) ex.amount = r2(ex.amount + x); else allocs.push({ o, amount: x });
          extra = r2(extra - x);
        }
        if (extra > 0.004 && to !== 'me') throw new Error('That\u2019s more than you owe this person.');
      }
      if (allocs.length + (extra > 0.004 ? 1 : 0) > 20) throw new Error('Split the payment across fewer trips.');
      const parts = allocs.length + (extra > 0.004 ? 1 : 0);
      const group = parts > 1 ? uid() : '', base = { from: friend.id, to, method: String(req.method || '').slice(0, 30), note: String(req.note || '').slice(0, 200), at: now(), status: 'pending', proof: false };
      const total = r2(allocs.reduce((t, x) => t + x.amount, 0) + (extra > 0.004 ? extra : 0));
      const made = allocs.map(a => Object.assign({ id: uid(), outingId: a.o.id, amount: a.amount }, base, group ? { group, total } : {}));
      if (extra > 0.004) made.push(Object.assign({ id: uid(), outingId: '', credit: true, cur, amount: extra }, base, group ? { group, total } : {}));
      if (isImg(req.image)) { const key = group || made[0].id; this.put('proof:' + key, req.image); made.forEach(c => { c.proof = true; c.proofKey = key; }); }
      S.claims.push(...made); this.save(S);
      this.log(friend.name + ' (friend)', made.map(c => 'Said they paid ' + c.amount + (c.credit ? ' extra (credit)' : ' for ' + (S.outings.find(o => o.id === c.outingId) || {}).name)));
      return { ok: true, view: this.view(S, req.token) };
    }
    if (role.kind === 'viewer') throw new Error('Only the owner or a co-organizer can make changes.');
    const allowed = id => role.kind === 'owner' || (role.org.trips || []).includes(id);
    if (req.action === 'save') {
      const before = clone(S), conflicts = [];
      let ch = JSON.parse(req.changes || '{}');
      if (role.kind === 'editor') { const lim = this.limitForEditor(S, ch, role.org); ch = lim.ch; conflicts.push(...lim.blocked); }
      this.applyChanges(S.outings, ch.outings || {}, conflicts);
      this.applyChanges(S.friends, ch.friends || {}, conflicts);
      if (role.kind === 'owner') { this.applyChanges(S.organizers, ch.organizers || {}, conflicts); this.applyChanges(S.plans, ch.plans || {}, conflicts); this.applyChanges(S.planReqs, ch.planReqs || {}, conflicts); }
      for (const id in ch.trash || {}) {
        const i = S.trash.findIndex(t => t.id === id), v = ch.trash[id];
        if (v === null) { if (i >= 0) S.trash.splice(i, 1); } else if (i >= 0) S.trash[i] = v; else S.trash.push(v);
      }
      S.trash.sort((a, b) => (b.at || 0) - (a.at || 0)); S.trash = S.trash.slice(0, MAX_TRASH); this.prune(S);
      const credLines = this.applyOffsets(S).concat(this.applyCredits(S));
      if (role.kind === 'owner' && ch.settings) { S.publicLevel = ch.settings.publicLevel || 'none'; S.ownerName = ch.settings.ownerName || 'Charlie'; S.dueDay = Math.max(0, Math.min(31, Math.round(+ch.settings.dueDay || 0))); S.mainCur = /^[A-Z]{3}$/.test(ch.settings.mainCur || '') ? ch.settings.mainCur : ''; }
      this.backup(); this.save(S);
      this.log(role.who, this.summarize(before, ch).concat(credLines));
      return { state: this.forRole(S, role), conflicts };
    }
    if (req.action === 'views') return { ok: true };
    if (req.action === 'rate') { const r = await this.rates(req.from, req.to); return { rates: r.rates, src: r.src, at: now() }; }
    if (req.action === 'resolve') {
      const first = S.claims.find(x => x.id === req.id);
      const okFor = c => c.credit ? role.kind === 'owner' : allowed(c.outingId);
      if (!first || !okFor(first)) throw new Error('Payment claim not found.');
      const list = first.group ? S.claims.filter(x => x.group === first.group && okFor(x) && x.status === 'pending') : [first], lines = [];
      // The organizer may correct what the friend typed before confirming.
      const fix = {};
      if (req.ok && req.amounts && typeof req.amounts === 'object') {
        for (const c of list) {
          if (req.amounts[c.id] === undefined || req.amounts[c.id] === '') continue;
          const n = Math.round(Number(req.amounts[c.id]) * 100) / 100;
          if (!Number.isFinite(n) || n < 0 || n > 1e9) throw new Error('Enter a valid amount.');
          fix[c.id] = n;
        }
        if (list.reduce((t, c) => t + (c.id in fix ? fix[c.id] : c.amount), 0) <= 0) throw new Error('The amount received must be more than zero.');
      }
      for (const c of list) {
        if (c.id in fix && fix[c.id] !== c.amount) {
          lines.push('Changed a payment from ' + c.amount + ' to ' + fix[c.id]);
          if (c.origAmount === undefined) c.origAmount = c.amount;
          c.amount = fix[c.id];
        }
        if (req.ok && c.status !== 'confirmed' && c.amount <= 0) { c.status = 'confirmed'; c.resolvedAt = now(); c.resolvedBy = role.who; continue; }
        if (c.credit) {
          if (req.ok && c.status !== 'confirmed') { const f = S.friends.find(x => x.id === c.from); if (f) { f.credit = f.credit || {}; f.credit[c.cur] = r2((+f.credit[c.cur] || 0) + c.amount); f.rev = (f.rev || 0) + 1; } c.status = 'confirmed'; }
          else if (!req.ok) c.status = 'rejected';
          c.resolvedAt = now(); c.resolvedBy = role.who; lines.push((req.ok ? 'Confirmed' : 'Rejected') + ' ' + c.amount + ' extra as credit'); continue;
        }
        const o = S.outings.find(x => x.id === c.outingId);
        if (req.ok && c.status !== 'confirmed') {
          if (!o) continue;
          o.payments.push(Object.assign({ id: 'p' + c.id, personId: c.from, to: c.to, amount: c.amount, date: String(c.at).slice(0, 10), claimId: c.id }, c.group ? { batch: c.group } : {}));
          o.rev = (o.rev || 0) + 1; c.status = 'confirmed';
        } else if (!req.ok) c.status = 'rejected';
        c.resolvedAt = now(); c.resolvedBy = role.who;
        lines.push((req.ok ? 'Confirmed' : 'Rejected') + ' a payment of ' + c.amount + (o ? ' for ' + o.name : ''));
      }
      lines.push(...this.applyOffsets(S), ...this.applyCredits(S));
      this.save(S);
      this.log(role.who, lines);
      return { state: this.forRole(S, role) };
    }
    if (req.action === 'proof') {
      const c = S.claims.find(x => x.id === req.id);
      if (!c || !allowed(c.outingId)) throw new Error('Not found.');
      return { image: this.get('proof:' + (c.proofKey || c.id)) || '' };
    }
    if (role.kind !== 'owner') throw new Error('Only the owner can do that.');
    if (req.action === 'setPayinfo') {
      const text = String(req.text || '').slice(0, 500);
      this.put('pay:text', text);
      if (req.image === '') this.del('pay:qr'); else if (isImg(req.image)) this.put('pay:qr', req.image);
      const has = !!(text || this.get('pay:qr'));
      this.put('pay:has', has ? '1' : '0');
      return { ok: true, hasPay: has };
    }
    if (req.action === 'history') {
      if (role.kind === 'owner' && this.prune(S)) this.save(S);
      const rows = this.sql.exec('SELECT id, at, who, what FROM log ORDER BY id DESC LIMIT 500').toArray();
      const fix = at => { if (/^\d{4}-\d\d-\d\d/.test(at)) return at; const d = new Date(at); if (isNaN(d)) return at; const p = parts(d); return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`; };
      return { rows: rows.map(r => [fix(String(r.at)), r.who, r.what, r.id]) };
    }
    if (req.action === 'delLog') {
      if (role.kind !== 'owner') throw new Error('Only the owner can do that.');
      this.sql.exec('DELETE FROM log WHERE id = ?', Number(req.id) || 0);
      return { ok: true };
    }
    if (req.action === 'backups') return { backups: this.keys('backup:').map(k => 'Backup ' + k.slice(7)) };
    if (req.action === 'restore') {
      const name = String(req.name || ''), k = 'backup:' + name.replace(/^Backup /, ''), data = name.startsWith('Backup ') && this.get(k);
      if (!data) throw new Error('Backup not found.');
      this.put('backup:before restore ' + now().replace(':', '-'), this.get('state'));
      this.put('state', data);
      this.log('Owner', ['Restored ' + name]);
      return { state: this.load() };
    }
    throw new Error('Unknown action');
  }
}
