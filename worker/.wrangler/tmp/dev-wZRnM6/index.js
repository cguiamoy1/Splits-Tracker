var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// src/index.js
import { DurableObject } from "cloudflare:workers";

// src/logic.js
var ME = "me";
var r2 = /* @__PURE__ */ __name((x) => Math.round((+x || 0) * 100) / 100, "r2");
var fmt = /* @__PURE__ */ __name((n, c) => {
  try {
    return new Intl.NumberFormat(void 0, { style: "currency", currency: c || "CAD" }).format(n || 0);
  } catch (e) {
    return (c || "") + " " + (+n || 0).toFixed(2);
  }
}, "fmt");
var effAcc = /* @__PURE__ */ __name((o, f) => o.access && o.access[f.id] || f.access || "own", "effAcc");
var S = { friends: [], outings: [], trash: [], claims: [], organizers: [], publicLevel: "none" };
var fr = /* @__PURE__ */ __name((id) => S.friends.find((f) => f.id === id), "fr");
var ME_LABEL = "You";
var nm = /* @__PURE__ */ __name((id) => id === ME ? ME_LABEL : fr(id)?.name || "Removed friend", "nm");
var sharers = /* @__PURE__ */ __name((e, people) => e.included ? people.filter((p) => e.included.includes(p)) : people.filter((p) => !(e.excluded || []).includes(p)), "sharers");
var stopName = /* @__PURE__ */ __name((o, id) => ((o.stops || []).find((s) => s.id === id) || {}).name || "", "stopName");
var payer = /* @__PURE__ */ __name((e, people) => people.includes(e.paidBy) ? e.paidBy : ME, "payer");
var ecur = /* @__PURE__ */ __name((e, o) => String(e.cur || "").toUpperCase() || o.currency, "ecur");
var conv = /* @__PURE__ */ __name((e, o) => ecur(e, o) === o.currency ? 1 : +e.rate || 0, "conv");
var needsRate = /* @__PURE__ */ __name((e, o) => ecur(e, o) !== o.currency && !(+e.rate > 0), "needsRate");
var eTotal = /* @__PURE__ */ __name((e) => e.mode === "items" ? r2((e.items || []).reduce((a, i) => a + (+i.amount || 0), 0) + (+e.fees || 0)) : +e.amount || 0, "eTotal");
var amt = /* @__PURE__ */ __name((e, o) => eTotal(e) * conv(e, o), "amt");
var wOf = /* @__PURE__ */ __name((e, p) => {
  const w = e.weights && e.weights[p];
  return w === void 0 || w === "" || w === null ? 1 : Math.max(0, +w || 0);
}, "wOf");
function split(e, people, o) {
  const k = conv(e, o), out = {}, add = /* @__PURE__ */ __name((p, v) => {
    out[p] = (out[p] || 0) + v;
  }, "add");
  if (e.mode === "items") {
    const had = [], loose = [];
    for (const it of e.items || []) {
      const w = (it.who || []).filter((p) => people.includes(p));
      if (!w.length) {
        loose.push(+it.amount || 0);
        continue;
      }
      w.forEach((p) => {
        if (!had.includes(p)) had.push(p);
        add(p, (+it.amount || 0) / w.length);
      });
    }
    const grp = had.length ? had : sharers(e, people), rest = loose.reduce((a, x) => a + x, 0) + (+e.fees || 0);
    if (rest && grp.length) grp.forEach((p) => add(p, rest / grp.length));
  } else {
    const sh = sharers(e, people), tot = +e.amount || 0;
    if (e.mode === "shares") {
      const W = sh.reduce((a, p) => a + wOf(e, p), 0);
      sh.forEach((p) => add(p, W ? tot * wOf(e, p) / W : tot / sh.length));
    } else sh.forEach((p) => add(p, tot / sh.length));
  }
  for (const p in out) out[p] *= k;
  return out;
}
__name(split, "split");
var payTo = /* @__PURE__ */ __name((x) => x.to || ME, "payTo");
function calc(o) {
  const people = [ME, ...o.people.filter(fr)], per = {}, s = {}, issues = [];
  for (const e of o.expenses) {
    const sp = split(e, people, o);
    per[e.id] = {};
    s[e.id] = {};
    for (const p in sp) {
      per[e.id][p] = sp[p];
      s[e.id][p] = sp[p];
    }
    if (needsRate(e, o)) issues.push(e.id);
  }
  for (const c of o.covers) {
    if (!people.includes(c.personId)) continue;
    const cov = (c.coverers || []).filter((p) => p !== c.personId && people.includes(p));
    const tgt = c.expenseId ? o.expenses.filter((e) => e.id === c.expenseId) : o.expenses;
    const amt2 = tgt.reduce((a, e) => a + (per[e.id][c.personId] || 0), 0);
    c._amt = amt2;
    c._diff = 0;
    if (!cov.length || !amt2) continue;
    let given = 0;
    for (const e of tgt) {
      const a = per[e.id][c.personId] || 0;
      if (!a) continue;
      const w = a / amt2;
      let g = 0;
      for (const p of cov) {
        const v = c.mode === "custom" ? (+c.amounts?.[p] || 0) * w : a / cov.length;
        s[e.id][p] = (s[e.id][p] || 0) + v;
        g += v;
      }
      s[e.id][c.personId] -= g;
      given += g;
    }
    if (c.mode === "custom") {
      c._diff = r2(amt2 - given);
      if (Math.abs(c._diff) >= 0.01) issues.push(c.id);
    }
  }
  const rows = {}, owe = {};
  people.forEach((p) => rows[p] = { owed: 0, spent: 0 });
  for (const e of o.expenses) {
    const pb = payer(e, people);
    rows[pb].spent += amt(e, o);
    for (const p in s[e.id]) {
      if (!people.includes(p)) continue;
      const v = s[e.id][p];
      rows[p].owed += v;
      if (p !== pb && v) owe[p + ">" + pb] = (owe[p + ">" + pb] || 0) + v;
    }
  }
  people.forEach((p) => {
    rows[p].owed = r2(rows[p].owed);
    rows[p].spent = r2(rows[p].spent);
  });
  const sumPay = /* @__PURE__ */ __name((a, b) => o.payments.filter((x) => x.personId === a && payTo(x) === b).reduce((t, x) => t + (+x.amount || 0), 0), "sumPay");
  const debts = [];
  for (let i = 0; i < people.length; i++) for (let j = i + 1; j < people.length; j++) {
    const a = people[i], b = people[j];
    const net = (owe[a + ">" + b] || 0) - (owe[b + ">" + a] || 0), pab = sumPay(a, b), pba = sumPay(b, a);
    if (Math.abs(net) < 5e-3 && !pab && !pba) continue;
    if (Math.abs(net) < 5e-3) {
      const bal = pba - pab;
      if (Math.abs(bal) >= 5e-3) debts.push({ from: bal > 0 ? a : b, to: bal > 0 ? b : a, amount: r2(Math.abs(bal)), paid: 0, left: r2(Math.abs(bal)), status: "Unpaid", refund: true });
      continue;
    }
    const [from, to, amt2, paid] = net > 0 ? [a, b, net, pab - pba] : [b, a, -net, pba - pab], left = r2(amt2 - paid);
    if (left < -4e-3) debts.push({ from: to, to: from, amount: r2(-left), paid: 0, left: r2(-left), status: "Unpaid", refund: true });
    else debts.push({ from, to, amount: r2(amt2), paid: r2(paid), left, status: left <= 4e-3 ? "Paid" : paid > 0 ? "Partial" : "Unpaid" });
  }
  return { people, rows, per, s, issues, debts };
}
__name(calc, "calc");
var owes = /* @__PURE__ */ __name((d, name, me) => `${d.from === me ? "You owe" : name(d.from) + " owes"} ${d.to === me ? "you" : name(d.to)}${d.refund ? " (overpaid, refund due)" : ""}`, "owes");
function outingView(o, meId, full) {
  const c = calc(o), ON = S.ownerName || "Charlie", vn = /* @__PURE__ */ __name((p) => p === meId ? "You" : p === ME ? ON : nm(p), "vn");
  const exps = o.expenses.map((e) => {
    const sp = c.per[e.id] || {}, sh = Object.keys(sp).filter((p) => sp[p] > 4e-3), md = e.mode || "equal", ec = ecur(e, o), mine = !!meId && (sh.includes(meId) || payer(e, c.people) === meId);
    const items = md === "items" ? (e.items || []).map((i) => ({ name: i.name, amount: +i.amount || 0, who: (i.who || []).filter((p) => c.people.includes(p)) })).filter((i) => full || i.who.includes(meId)).map((i) => ({ name: i.name, amount: i.amount, who: i.who.map(vn) })) : null;
    return {
      name: e.name,
      stop: stopName(o, e.stop),
      payer: vn(payer(e, c.people)),
      amount: r2(amt(e, o)),
      each: md === "equal" && sh.length ? r2(amt(e, o) / sh.length) : null,
      yours: meId && sp[meId] ? r2(sp[meId]) : null,
      mode: md,
      n: sh.length,
      who: sh.map((p) => md === "shares" ? vn(p) + " \xD7" + wOf(e, p) : vn(p)),
      orig: ec !== o.currency ? { cur: ec, amount: eTotal(e), rate: +e.rate || 0 } : null,
      items,
      fees: md === "items" ? +e.fees || 0 : 0,
      mine
    };
  }).filter((x) => full || x.mine);
  const covers = o.covers.filter((cv) => c.people.includes(cv.personId) && cv._amt && (cv.coverers || []).some((p) => p !== cv.personId && c.people.includes(p)) && (full || cv.personId === meId || (cv.coverers || []).includes(meId))).map((cv) => {
    const ex = o.expenses.find((e) => e.id === cv.expenseId), cov = cv.coverers.filter((p) => p !== cv.personId && c.people.includes(p));
    return `${cv.personId === meId ? "Your" : vn(cv.personId) + "'s"} share${ex ? " of " + ex.name : ""} (${fmt(cv._amt, o.currency)}) is covered by ${cov.map((p) => p === meId ? "you" : vn(p)).join(", ")}${cv.mode === "custom" ? "" : " equally"}.`;
  });
  const claims = (S.claims || []).filter((x) => x.outingId === o.id && meId && x.from === meId && x.status !== "confirmed").map((x) => ({ to: vn(x.to), toId: x.to, amount: x.amount, method: x.method || "", status: x.status, at: x.at }));
  const iou = o.kind === "iou", fv = iou ? vn(o.people[0]) : "", oname = iou ? (o.dir === "borrowed" ? ON + " borrowed from " + (fv === "You" ? "you" : fv) : fv + " borrowed from " + ON) + (o.note ? " \xB7 " + o.note : "") : o.name;
  return {
    id: o.id,
    name: oname,
    kind: iou ? "iou" : "",
    note: o.note || "",
    date: o.date,
    cur: o.currency,
    total: r2(o.expenses.reduce((a, e) => a + amt(e, o), 0)),
    people: c.people.length,
    full: !!full,
    claims,
    debts: c.debts.filter((d) => full || d.from === meId || d.to === meId).map((d) => ({ label: owes(d, vn, meId), amount: d.amount, paid: d.paid, left: d.left, status: d.status, you: !!meId && (d.from === meId || d.to === meId), fromMe: !!meId && d.from === meId && !d.refund, toId: d.to })),
    expenses: exps,
    covers
  };
}
__name(outingView, "outingView");
function buildViews() {
  const shared = S.outings.filter((o) => o.shared).sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const views = {}, ON = S.ownerName || "Charlie";
  for (const f of S.friends) {
    if (!f.token) continue;
    const mine = shared.filter((o) => o.people.includes(f.id) && effAcc(o, f) !== "none");
    if (!mine.length) continue;
    const outs = mine.map((o) => outingView(o, f.id, effAcc(o, f) === "all"));
    const owe = {}, owed = {};
    for (const o of mine) for (const d of calc(o).debts) {
      if (d.left <= 4e-3) continue;
      if (d.from === f.id) owe[o.currency] = (owe[o.currency] || 0) + d.left;
      if (d.to === f.id) owed[o.currency] = (owed[o.currency] || 0) + d.left;
    }
    views[f.token] = { title: "Hi " + f.name, owner: ON, pay: !!S.hasPay, access: "own", outings: outs, totals: { owe: Object.entries(owe), owed: Object.entries(owed) } };
  }
  const pub = S.publicLevel === "totals" ? { title: "Shared outings", owner: ON, pay: false, access: "public", outings: shared.map((o) => outingView(o, null, true)), totals: { owe: [], owed: [] } } : { title: "", access: "none", outings: [], totals: { owe: [], owed: [] } };
  return { views, pub };
}
__name(buildViews, "buildViews");
function setS(x) {
  S = x;
}
__name(setS, "setS");

// src/index.js
var GAS = "https://script.google.com/macros/s/AKfycbwjMBqCTAtLjWUUSfLYJNEyB77OpB7l3Olbfw6jm7tBQC_hpBIxxb3eWs5wn4vYdRQ/exec";
var ORIGINS = ["https://cguiamoy1.github.io", "http://localhost:8765"];
var KEEP_BACKUPS = 14;
var MAX_TRASH = 100;
var MAX_IMG = 4e5;
var TZ = "Asia/Manila";
var cors = /* @__PURE__ */ __name((req) => {
  const o = req.headers.get("Origin") || "";
  return { "Access-Control-Allow-Origin": ORIGINS.includes(o) ? o : ORIGINS[0], "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400", Vary: "Origin" };
}, "cors");
var src_default = {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
    if (url.pathname === "/api" && req.method === "POST") {
      let body;
      try {
        body = JSON.parse(await req.text() || "{}");
      } catch (e) {
        body = null;
      }
      const out = body ? await env.TRACKER.get(env.TRACKER.idFromName("main")).api(body) : JSON.stringify({ error: "Bad request." });
      return new Response(out, { headers: { "Content-Type": "application/json; charset=utf-8", ...cors(req) } });
    }
    return new Response("Splits Tracker data server is running.", { headers: { "Content-Type": "text/plain" } });
  }
};
var clone = /* @__PURE__ */ __name((x) => JSON.parse(JSON.stringify(x)), "clone");
var r22 = /* @__PURE__ */ __name((x) => Math.round((Number(x) || 0) * 100) / 100, "r2");
var uid = /* @__PURE__ */ __name(() => crypto.randomUUID().replace(/-/g, "").slice(0, 8), "uid");
var isImg = /* @__PURE__ */ __name((s) => typeof s === "string" && /^data:image\/(jpeg|png|webp);base64,/.test(s) && s.length < MAX_IMG, "isImg");
var parts = /* @__PURE__ */ __name((d) => Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d).map((p) => [p.type, p.value])), "parts");
var now = /* @__PURE__ */ __name(() => {
  const p = parts(/* @__PURE__ */ new Date());
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
}, "now");
var today = /* @__PURE__ */ __name(() => now().slice(0, 10), "today");
var Tracker = class extends DurableObject {
  static {
    __name(this, "Tracker");
  }
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec("CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS log (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT, who TEXT, what TEXT)");
  }
  get(k) {
    const r = this.sql.exec("SELECT v FROM kv WHERE k = ?", k).toArray();
    return r.length ? r[0].v : null;
  }
  put(k, v) {
    this.sql.exec("INSERT INTO kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v", k, v);
  }
  del(k) {
    this.sql.exec("DELETE FROM kv WHERE k = ?", k);
  }
  keys(prefix) {
    return this.sql.exec("SELECT k FROM kv WHERE k LIKE ? ORDER BY k DESC", prefix + "%").toArray().map((r) => r.k);
  }
  load() {
    const S2 = JSON.parse(this.get("state") || "null");
    if (!S2) return null;
    S2.trash = S2.trash || [];
    S2.claims = S2.claims || [];
    S2.organizers = S2.organizers || [];
    S2.hasPay = this.get("pay:has") === "1";
    S2.iou = true;
    return S2;
  }
  save(S2) {
    const keep = clone(S2);
    delete keep.hasPay;
    delete keep.iou;
    this.put("state", JSON.stringify(keep));
  }
  log(who, lines) {
    const t = now();
    for (const l of lines || []) this.sql.exec("INSERT INTO log (at, who, what) VALUES (?, ?, ?)", t, who, l);
  }
  backup() {
    const k = "backup:" + today();
    if (this.get(k) || !this.get("state")) return;
    this.put(k, this.get("state"));
    this.keys("backup:").filter((n) => /^backup:\d{4}-\d\d-\d\d$/.test(n)).slice(KEEP_BACKUPS).forEach((n) => this.del(n));
  }
  view(S2, token) {
    setS(clone(S2));
    const r = buildViews();
    return token && r.views[token] || r.pub;
  }
  /* ---------- one-time copy from the old Apps Script server ---------- */
  async gas(req) {
    const res = await fetch(this.env && this.env.GAS_URL || GAS, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(req), redirect: "follow" });
    const j = await res.json();
    if (j && j.error) throw new Error(j.error);
    return j;
  }
  async importFromGas(admin) {
    const r = await this.gas({ action: "load", admin });
    if (!r || r.mode !== "owner" || r.role !== "owner") return false;
    const S2 = r.state;
    delete S2.hasPay;
    delete S2.iou;
    const pay = await this.gas({ action: "payinfo", admin }).catch(() => ({}));
    if (pay.text) this.put("pay:text", String(pay.text).slice(0, 500));
    if (isImg(pay.image)) this.put("pay:qr", pay.image);
    this.put("pay:has", pay.text || isImg(pay.image) ? "1" : "0");
    for (const c of (S2.claims || []).filter((c2) => c2.proof)) {
      const p = await this.gas({ action: "proof", admin, id: c.id }).catch(() => ({}));
      if (isImg(p.image)) this.put("proof:" + c.id, p.image);
    }
    const h = await this.gas({ action: "history", admin }).catch(() => ({ rows: [] }));
    for (const row of (h.rows || []).slice().reverse()) this.sql.exec("INSERT INTO log (at, who, what) VALUES (?, ?, ?)", String(row[0]), String(row[1]), String(row[2]));
    this.save(S2);
    this.put("admin", admin);
    this.put("importedAt", now());
    this.log("System", ["Moved the tracker from Google Apps Script to Cloudflare"]);
    return true;
  }
  /* ---------- roles ---------- */
  role(req, S2) {
    const admin = this.get("admin");
    if (admin && req.admin && req.admin === admin) return { kind: "owner", who: "Owner" };
    if (req.editor) {
      const g = S2.organizers.find((x) => x.token && x.token === req.editor);
      if (g) return { kind: "editor", org: g, who: g.name + " (co-organizer)" };
    }
    return { kind: "viewer" };
  }
  forRole(S2, role) {
    if (role.kind === "owner") return S2;
    const trips = role.org.trips || [];
    return {
      role: "editor",
      me: role.org.name,
      ownerName: S2.ownerName,
      publicLevel: S2.publicLevel,
      hasPay: S2.hasPay,
      iou: true,
      friends: S2.friends.map((f) => ({ id: f.id, name: f.name, access: f.access, rev: f.rev })),
      outings: S2.outings.filter((o) => trips.includes(o.id)),
      trash: S2.trash.filter((t) => trips.includes(t.outingId)),
      claims: S2.claims.filter((c) => trips.includes(c.outingId)),
      organizers: []
    };
  }
  limitForEditor(S2, ch, org) {
    const trips = org.trips || [], out = { outings: {}, friends: {}, trash: {} }, blocked = [];
    for (const id in ch.outings || {}) {
      const c = ch.outings[id], cur = S2.outings.find((o) => o.id === id);
      if (!cur || !trips.includes(id) || !c.data || cur.locked) {
        blocked.push(id);
        continue;
      }
      c.data.shared = cur.shared;
      c.data.access = cur.access;
      c.data.locked = cur.locked;
      out.outings[id] = c;
    }
    for (const id in ch.friends || {}) {
      const c = ch.friends[id];
      if (c.data && !S2.friends.some((f) => f.id === id)) {
        c.data.token = "";
        c.data.access = "own";
        out.friends[id] = c;
      }
    }
    for (const id in ch.trash || {}) {
      const v = ch.trash[id], cur = S2.trash.find((t) => t.id === id), oid = v ? v.outingId : cur && cur.outingId;
      if (oid && trips.includes(oid)) out.trash[id] = v;
    }
    return { ch: out, blocked };
  }
  applyChanges(list, map, conflicts) {
    for (const id in map) {
      const ch = map[id], i = list.findIndex((x) => x.id === id), curRev = i >= 0 ? list[i].rev || 0 : 0;
      if (i < 0 && ch.base > 0 && ch.data) {
        conflicts.push(id);
        continue;
      }
      if (i >= 0 && curRev !== ch.base) {
        conflicts.push(id);
        continue;
      }
      if (!ch.data) {
        if (i >= 0) list.splice(i, 1);
        continue;
      }
      ch.data.rev = curRev + 1;
      if (i >= 0) list[i] = ch.data;
      else list.push(ch.data);
    }
  }
  summarize(before, ch) {
    const out = [], bo = /* @__PURE__ */ __name((id) => before.outings.find((o) => o.id === id), "bo");
    for (const id in ch.outings || {}) {
      const b = bo(id), d = ch.outings[id].data;
      if (!d) {
        out.push("Deleted trip " + (b ? b.name : ""));
        continue;
      }
      if (!b) {
        out.push("Added " + (d.kind === "iou" ? "IOU " : "trip ") + d.name);
        continue;
      }
      const p = [];
      if (b.name !== d.name) p.push("renamed from " + b.name);
      for (const k of ["people", "expenses", "covers", "payments"]) {
        const n1 = (b[k] || []).length, n2 = (d[k] || []).length;
        if (n1 !== n2) p.push(k + " " + n1 + " to " + n2);
      }
      if (JSON.stringify(b.expenses) !== JSON.stringify(d.expenses) && !p.some((x) => x.startsWith("expenses"))) p.push("expenses edited");
      if (!!b.locked !== !!d.locked) p.push(d.locked ? "locked" : "unlocked");
      if (!!b.shared !== !!d.shared) p.push(d.shared ? "shared" : "made private");
      out.push("Edited " + (d.kind === "iou" ? "IOU " : "trip ") + d.name + (p.length ? " (" + p.join(", ") + ")" : ""));
    }
    for (const id in ch.friends || {}) {
      const b = before.friends.find((f) => f.id === id), d = ch.friends[id].data;
      out.push(!d ? "Removed friend " + (b ? b.name : "") : !b ? "Added friend " + d.name : "Edited friend " + d.name);
    }
    for (const id in ch.organizers || {}) {
      const b = before.organizers.find((f) => f.id === id), d = ch.organizers[id].data;
      out.push(!d ? "Removed co-organizer " + (b ? b.name : "") : !b ? "Added co-organizer " + d.name : "Changed co-organizer " + d.name);
    }
    return out;
  }
  /* ---------- live exchange rates ---------- */
  async rates(from, to) {
    const code = /* @__PURE__ */ __name((c) => {
      c = String(c || "").toUpperCase().replace(/[^A-Z]/g, "");
      if (c.length !== 3) throw new Error("Use 3-letter currency codes, like PHP or USD.");
      return c;
    }, "code");
    to = code(to);
    from = [].concat(from || []).map(code);
    let tab = JSON.parse(this.get("fx:" + to) || "null");
    if (!tab || Date.now() - tab.t > 30 * 60 * 1e3) {
      try {
        const j = await (await fetch("https://open.er-api.com/v6/latest/" + to)).json();
        if (j && j.result === "success" && j.rates) {
          tab = { t: Date.now(), rates: j.rates };
          this.put("fx:" + to, JSON.stringify(tab));
        }
      } catch (e) {
      }
    }
    const out = {}, miss = [];
    for (const f of from) {
      if (f === to) out[f] = 1;
      else if (tab && tab.rates[f] > 0) out[f] = Math.round(1e6 / tab.rates[f]) / 1e6;
      else miss.push(f);
    }
    if (miss.length) throw new Error("Could not get a live rate for " + miss.join(", ") + " to " + to + ". Type the rate in yourself.");
    return out;
  }
  /* ---------- API ---------- */
  async api(req) {
    try {
      return JSON.stringify(await this.handle(req || {}));
    } catch (e) {
      return JSON.stringify({ error: String(e && e.message || e) });
    }
  }
  async handle(req) {
    let S2 = this.load();
    if (!S2) {
      if (req.admin && await this.importFromGas(req.admin)) S2 = this.load();
      else return await this.gas(req);
    }
    const role = this.role(req, S2);
    if (req.action === "load") {
      if (role.kind === "viewer") return { mode: "viewer", view: this.view(S2, req.token) };
      return { mode: "owner", role: role.kind, state: this.forRole(S2, role), url: "" };
    }
    const friend = req.token ? S2.friends.find((f) => f.token && f.token === req.token) : null;
    if (req.action === "payinfo") {
      if (!friend && role.kind === "viewer") throw new Error("Not allowed.");
      return { text: this.get("pay:text") || "", image: this.get("pay:qr") || "" };
    }
    if (req.action === "claim") {
      const o = S2.outings.find((x) => x.id === req.outingId);
      if (!friend || !o || !o.shared || !o.people.includes(friend.id)) throw new Error("This payment could not be recorded.");
      const amount = r22(req.amount);
      if (!(amount > 0)) throw new Error("Enter the amount you paid.");
      const c = { id: uid(), outingId: o.id, from: friend.id, to: String(req.to || "me"), amount, method: String(req.method || "").slice(0, 30), note: String(req.note || "").slice(0, 200), at: now(), status: "pending", proof: false };
      if (isImg(req.image)) {
        this.put("proof:" + c.id, req.image);
        c.proof = true;
      }
      S2.claims.push(c);
      this.save(S2);
      this.log(friend.name + " (friend)", ["Said they paid " + amount + " for " + o.name]);
      return { ok: true, view: this.view(S2, req.token) };
    }
    if (role.kind === "viewer") throw new Error("Only the owner or a co-organizer can make changes.");
    const allowed = /* @__PURE__ */ __name((id) => role.kind === "owner" || (role.org.trips || []).includes(id), "allowed");
    if (req.action === "save") {
      const before = clone(S2), conflicts = [];
      let ch = JSON.parse(req.changes || "{}");
      if (role.kind === "editor") {
        const lim = this.limitForEditor(S2, ch, role.org);
        ch = lim.ch;
        conflicts.push(...lim.blocked);
      }
      this.applyChanges(S2.outings, ch.outings || {}, conflicts);
      this.applyChanges(S2.friends, ch.friends || {}, conflicts);
      if (role.kind === "owner") this.applyChanges(S2.organizers, ch.organizers || {}, conflicts);
      for (const id in ch.trash || {}) {
        const i = S2.trash.findIndex((t) => t.id === id), v = ch.trash[id];
        if (v === null) {
          if (i >= 0) S2.trash.splice(i, 1);
        } else if (i >= 0) S2.trash[i] = v;
        else S2.trash.push(v);
      }
      S2.trash.sort((a, b) => (b.at || 0) - (a.at || 0));
      S2.trash = S2.trash.slice(0, MAX_TRASH);
      if (role.kind === "owner" && ch.settings) {
        S2.publicLevel = ch.settings.publicLevel || "none";
        S2.ownerName = ch.settings.ownerName || "Charlie";
      }
      this.backup();
      this.save(S2);
      this.log(role.who, this.summarize(before, ch));
      return { state: this.forRole(S2, role), conflicts };
    }
    if (req.action === "views") return { ok: true };
    if (req.action === "rate") return { rates: await this.rates(req.from, req.to), at: now() };
    if (req.action === "resolve") {
      const c = S2.claims.find((x) => x.id === req.id);
      if (!c || !allowed(c.outingId)) throw new Error("Payment claim not found.");
      const o = S2.outings.find((x) => x.id === c.outingId);
      if (req.ok && c.status !== "confirmed") {
        if (!o) throw new Error("That trip no longer exists.");
        o.payments.push({ id: "p" + c.id, personId: c.from, to: c.to, amount: c.amount, date: String(c.at).slice(0, 10), claimId: c.id });
        o.rev = (o.rev || 0) + 1;
        c.status = "confirmed";
      } else if (!req.ok) c.status = "rejected";
      c.resolvedAt = now();
      c.resolvedBy = role.who;
      this.save(S2);
      this.log(role.who, [(req.ok ? "Confirmed" : "Rejected") + " a payment of " + c.amount + (o ? " for " + o.name : "")]);
      return { state: this.forRole(S2, role) };
    }
    if (req.action === "proof") {
      const c = S2.claims.find((x) => x.id === req.id);
      if (!c || !allowed(c.outingId)) throw new Error("Not found.");
      return { image: this.get("proof:" + c.id) || "" };
    }
    if (role.kind !== "owner") throw new Error("Only the owner can do that.");
    if (req.action === "setPayinfo") {
      const text = String(req.text || "").slice(0, 500);
      this.put("pay:text", text);
      if (req.image === "") this.del("pay:qr");
      else if (isImg(req.image)) this.put("pay:qr", req.image);
      const has = !!(text || this.get("pay:qr"));
      this.put("pay:has", has ? "1" : "0");
      return { ok: true, hasPay: has };
    }
    if (req.action === "history") {
      const rows = this.sql.exec("SELECT at, who, what FROM log ORDER BY id DESC LIMIT 150").toArray();
      return { rows: rows.map((r) => [r.at, r.who, r.what]) };
    }
    if (req.action === "backups") return { backups: this.keys("backup:").map((k) => "Backup " + k.slice(7)) };
    if (req.action === "restore") {
      const name = String(req.name || ""), k = "backup:" + name.replace(/^Backup /, ""), data = name.startsWith("Backup ") && this.get(k);
      if (!data) throw new Error("Backup not found.");
      this.put("backup:before restore " + now().replace(":", "-"), this.get("state"));
      this.put("state", data);
      this.log("Owner", ["Restored " + name]);
      return { state: this.load() };
    }
    throw new Error("Unknown action");
  }
};

// ../../../../tmp/wr/node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;

// ../../../../tmp/wr/node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError(e);
    const body = JSON.stringify(error);
    const headers = {
      "Content-Type": "application/json",
      "MF-Experimental-Error-Stack": "true"
    };
    const encoded = encodeURIComponent(body);
    if (encoded.length <= 8192) {
      headers["MF-Experimental-Error-Stack-Payload"] = encoded;
    }
    return new Response(body, { status: 500, headers });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;

// .wrangler/tmp/bundle-Ls7lQO/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = src_default;

// ../../../../tmp/wr/node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");

// .wrangler/tmp/bundle-Ls7lQO/middleware-loader.entry.ts
var __Facade_ScheduledController__ = class ___Facade_ScheduledController__ {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  scheduledTime;
  cron;
  static {
    __name(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name((request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;
export {
  Tracker,
  __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default as default
};
//# sourceMappingURL=index.js.map
