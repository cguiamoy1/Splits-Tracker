window.DEMO_SERVER=(()=>{
const L=(function(){// Generated from apps-script/Logic.html (the same money logic the app uses). Do not edit by hand.
// Shared money logic: used by the page and by the server (Code.gs) to build friends' pages.
const ME='me';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nid=()=>Math.random().toString(36).slice(2,10);
const r2=x=>Math.round((+x||0)*100)/100;
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const fmt=(n,c)=>{try{return new Intl.NumberFormat(undefined,{style:'currency',currency:c||'CAD'}).format(n||0)}catch(e){return (c||'')+' '+(+n||0).toFixed(2)}};
const fdate=s=>{if(!s)return'No date';const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})};
const ACCESS={none:'Can\'t see it',own:'Just their own share',all:'Everyone\'s shares'};
const effAcc=(o,f)=>(o.access&&o.access[f.id])||f.access||'own';
let S={friends:[],outings:[],trash:[],claims:[],organizers:[],publicLevel:'none'};
const J=x=>JSON.stringify(x,(k,v)=>k[0]==='_'?undefined:v);
const byId=a=>Object.fromEntries((a||[]).map(x=>[x.id,x]));
const clone=x=>JSON.parse(J(x));

const fr=id=>S.friends.find(f=>f.id===id);
let ME_LABEL='You';
const nm=id=>id===ME?ME_LABEL:(fr(id)?.name||'Removed friend');
const sharers=(e,people)=>e.included?people.filter(p=>e.included.includes(p)):people.filter(p=>!(e.excluded||[]).includes(p));
const stopName=(o,id)=>((o.stops||[]).find(s=>s.id===id)||{}).name||'';
const stopGroups=o=>{const g=(o.stops||[]).map(s=>({id:s.id,name:s.name}));if(o.expenses.some(e=>!e.stop||!stopName(o,e.stop)))g.push({id:'',name:(o.stops||[]).length?'Others':'Expenses'});return g};
const inGroup=(o,e,id)=>id?e.stop===id:(!e.stop||!stopName(o,e.stop));
function calcStop(o,sid){
  const fil=o.expenses.filter(e=>inGroup(o,e,sid)),cl=o.covers.map(cv=>({...cv}));
  const base=calc({...o,covers:[],payments:[]}).rows,sb=calc({...o,expenses:fil,covers:[],payments:[]}).rows;
  const covers=cl.filter(cv=>cv.expenseId?fil.some(e=>e.id===cv.expenseId):true).map(cv=>{if(cv.expenseId||cv.mode!=='custom')return cv;const t=base[cv.personId]?.owed||0,r=t?(sb[cv.personId]?.owed||0)/t:0,am={};for(const k in cv.amounts||{})am[k]=(+cv.amounts[k]||0)*r;return {...cv,amounts:am}});
  return calc({...o,expenses:fil,covers,payments:[]});
}

const payer=(e,people)=>people.includes(e.paidBy)?e.paidBy:ME;
// Phase 3: each expense can be in its own currency (with a rate into the trip currency),
// and split equally, by shares, or by item (fees then split equally among everyone who had an item).
const ecur=(e,o)=>String(e.cur||'').toUpperCase()||o.currency;
// Pay-back currency: what people settle this expense in. Default is the expense's own currency
// (no conversion). e.payCur picks another one (e.g. your main currency) at a rate you type in.
// Older expenses that had a rate into the split's currency keep settling in the split's currency.
const settleCur=(e,o)=>{const ec=ecur(e,o),pc=String(e.payCur||'').toUpperCase();if(pc)return pc;if(ec!==o.currency&&+e.rate>0)return o.currency;return ec};
const conv=(e,o)=>ecur(e,o)===settleCur(e,o)?1:(+e.rate||0);
const needsRate=(e,o)=>ecur(e,o)!==settleCur(e,o)&&!(+e.rate>0);
const payCurOf=(x,o)=>String(x.cur||'').toUpperCase()||o.currency;
// A split can owe in more than one currency. Each currency is worked out on its own ("layer"), never mixed.
function layers(o){
  const ks=[...new Set([...o.expenses.map(e=>settleCur(e,o)),...o.payments.map(x=>payCurOf(x,o))])];
  if(!ks.length||(ks.length===1&&ks[0]===o.currency))return [o];
  return ks.map(K=>{const ex=o.expenses.filter(e=>settleCur(e,o)===K),ids=new Set(ex.map(e=>e.id));
    return {...o,currency:K,_layerOf:o.id,expenses:ex,payments:o.payments.filter(x=>payCurOf(x,o)===K),covers:o.covers.filter(cv=>cv.expenseId?ids.has(cv.expenseId):true)}});
}
const eTotal=e=>e.mode==='items'?r2((e.items||[]).reduce((a,i)=>a+(+i.amount||0),0)+(+e.fees||0)):(+e.amount||0);
const amt=(e,o)=>eTotal(e)*conv(e,o);
const wOf=(e,p)=>{const w=e.weights&&e.weights[p];return w===undefined||w===''||w===null?1:Math.max(0,+w||0)};
function split(e,people,o){
  const k=conv(e,o),out={},add=(p,v)=>{out[p]=(out[p]||0)+v};
  if(e.mode==='items'){
    const had=[],loose=[];
    for(const it of e.items||[]){const w=(it.who||[]).filter(p=>people.includes(p));if(!w.length){loose.push(+it.amount||0);continue}w.forEach(p=>{if(!had.includes(p))had.push(p);add(p,(+it.amount||0)/w.length)})}
    const grp=had.length?had:sharers(e,people),rest=loose.reduce((a,x)=>a+x,0)+(+e.fees||0);
    if(rest&&grp.length)grp.forEach(p=>add(p,rest/grp.length));
  }else{
    const sh=sharers(e,people),tot=+e.amount||0;
    if(e.mode==='shares'){const W=sh.reduce((a,p)=>a+wOf(e,p),0);sh.forEach(p=>add(p,W?tot*wOf(e,p)/W:tot/sh.length))}
    else sh.forEach(p=>add(p,tot/sh.length));
  }
  for(const p in out)out[p]*=k;
  return out;
}
const payTo=x=>x.to||ME;
function calc(o){
  const ls=o._layerOf?[o]:layers(o);
  if(ls.length===1&&ls[0]===o||o._layerOf)return calc1(o);
  const out={people:null,rows:{},per:{},s:{},issues:[],debts:[],byCur:{}};
  for(const L of ls){const c=calc1(L);out.people=out.people||c.people;Object.assign(out.per,c.per);Object.assign(out.s,c.s);out.issues.push(...c.issues);out.debts.push(...c.debts);out.byCur[L.currency]=c.rows;if(L.currency===o.currency||!Object.keys(out.rows).length)out.rows=c.rows}
  out.people=out.people||[ME,...o.people.filter(fr)];return out;
}
function calc1(o){
  const people=[ME,...o.people.filter(fr)], per={}, s={}, issues=[];
  for(const e of o.expenses){const sp=split(e,people,o);per[e.id]={};s[e.id]={};for(const p in sp){per[e.id][p]=sp[p];s[e.id][p]=sp[p]}if(needsRate(e,o))issues.push(e.id)}
  for(const c of o.covers){
    if(!people.includes(c.personId))continue;
    const cov=(c.coverers||[]).filter(p=>p!==c.personId&&people.includes(p));
    const tgt=c.expenseId?o.expenses.filter(e=>e.id===c.expenseId):o.expenses;
    const amt=tgt.reduce((a,e)=>a+(per[e.id][c.personId]||0),0);
    c._amt=amt;c._diff=0;c._by={}; if(!cov.length||!amt)continue;
    let given=0;
    for(const e of tgt){const a=per[e.id][c.personId]||0;if(!a)continue;const w=a/amt;let g=0;
      const pb=payer(e,people);for(const p of cov){const v=c.mode==='custom'?(+(c.amounts?.[p])||0)*w:a/cov.length;s[e.id][p]=(s[e.id][p]||0)+v;g+=v;const bp=(c._by[p]=c._by[p]||{});bp[pb]=(bp[pb]||0)+v}
      s[e.id][c.personId]-=g;given+=g}
    if(c.mode==='custom'){c._diff=r2(amt-given);if(Math.abs(c._diff)>=0.01)issues.push(c.id)}
  }
  const rows={},owe={};people.forEach(p=>rows[p]={owed:0,spent:0});
  for(const e of o.expenses){const pb=payer(e,people);rows[pb].spent+=amt(e,o);
    for(const p in s[e.id]){if(!people.includes(p))continue;const v=s[e.id][p];rows[p].owed+=v;if(p!==pb&&v)owe[p+'>'+pb]=(owe[p+'>'+pb]||0)+v}}
  people.forEach(p=>{rows[p].owed=r2(rows[p].owed);rows[p].spent=r2(rows[p].spent)});
  const sumPay=(a,b)=>o.payments.filter(x=>x.personId===a&&payTo(x)===b).reduce((t,x)=>t+(+x.amount||0),0);
  const debts=[];
  for(let i=0;i< people.length;i++)for(let j=i+1;j< people.length;j++){const a=people[i],b=people[j];
    const net=(owe[a+'>'+b]||0)-(owe[b+'>'+a]||0),pab=sumPay(a,b),pba=sumPay(b,a);
    if(Math.abs(net)<0.005&&!pab&&!pba)continue;
    if(Math.abs(net)<0.005){const bal=pba-pab;if(Math.abs(bal)>=0.005)debts.push({from:bal>0?a:b,to:bal>0?b:a,amount:r2(Math.abs(bal)),paid:0,left:r2(Math.abs(bal)),status:'Unpaid',refund:true});continue}
    const [from,to,amt,paid]=net>0?[a,b,net,pab-pba]:[b,a,-net,pba-pab],left=r2(amt-paid);
    if(left<-0.004){debts.push({from,to,amount:r2(amt),paid:r2(amt),left:0,status:'Paid'});debts.push({from:to,to:from,amount:r2(-left),paid:0,left:r2(-left),status:'Unpaid',refund:true})}
    else debts.push({from,to,amount:r2(amt),paid:r2(paid),left,status:left<=0.004?'Paid':paid>0?'Partial':'Unpaid'});
  }
  for(const d of debts)d.cur=o.currency;
  return {people,rows,per,s,issues,debts};
}
const owes=(d,name,me)=>`${d.from===me?'You owe':name(d.from)+' owes'} ${d.to===me?'you':name(d.to)}${d.refund?' (overpaid, refund due)':''}`;
function outstanding(dir){
  const t={};
  for(const o of S.outings)for(const d of calc(o).debts)if(d.left>0.004&&(dir==='out'?d.from===ME:d.to===ME))t[d.cur||o.currency]=(t[d.cur||o.currency]||0)+d.left;
  return Object.entries(t).sort((a,b)=>b[1]-a[1]);
}

/* ---------- views for friends ---------- */
function outingView(o,meId,full){
  const c=calc(o), ON=S.ownerName||'Charlie', vn=p=>p===meId?'You':(p===ME?ON:nm(p));
  const exps=o.expenses.map(e=>{const sp=c.per[e.id]||{},sh=Object.keys(sp).filter(p=>sp[p]>0.004),md=e.mode||'equal',ec=ecur(e,o),mine=!!meId&&(sh.includes(meId)||payer(e,c.people)===meId);
    const items=md==='items'?(e.items||[]).map(i=>({name:i.name,amount:+i.amount||0,who:(i.who||[]).filter(p=>c.people.includes(p))})).filter(i=>full||i.who.includes(meId)).map(i=>({name:i.name,amount:i.amount,who:i.who.map(vn)})):null;
    return {name:e.name,stop:stopName(o,e.stop),payer:vn(payer(e,c.people)),amount:r2(amt(e,o)),each:md==='equal'&&sh.length?r2(amt(e,o)/sh.length):null,yours:meId&&sp[meId]?r2(sp[meId]):null,mode:md,n:sh.length,who:sh.map(p=>md==='shares'?vn(p)+' \u00d7'+wOf(e,p):vn(p)),
      orig:ec!==o.currency?{cur:ec,amount:eTotal(e),rate:+e.rate||0}:null,items,fees:md==='items'?+e.fees||0:0,mine}}).filter(x=>full||x.mine);
  const covers=o.covers.filter(cv=>c.people.includes(cv.personId)&&cv._amt&&(cv.coverers||[]).some(p=>p!==cv.personId&&c.people.includes(p))&&(full||cv.personId===meId||(cv.coverers||[]).includes(meId))).map(cv=>{const ex=o.expenses.find(e=>e.id===cv.expenseId),cov=cv.coverers.filter(p=>p!==cv.personId&&c.people.includes(p));
    return `${cv.personId===meId?'Your':vn(cv.personId)+'\'s'} share${ex?' of '+ex.name:''} (${fmt(cv._amt,o.currency)}) is covered by ${cov.map(p=>p===meId?'you':vn(p)).join(', ')}${cv.mode==='custom'?'':' equally'}.`});
  const pays=meId?o.payments.filter(x=>x.personId===meId||payTo(x)===meId).map(x=>{const cl=x.claimId&&(S.claims||[]).find(c=>c.id===x.claimId);return {amount:+x.amount||0,date:x.date||'',from:vn(x.personId),to:vn(payTo(x)),mine:x.personId===meId,orig:cl&&cl.origAmount!==undefined?cl.origAmount:null,kind:x.kind==='deduction'?'deduction':'',note:String(x.note||'').slice(0,200),batch:x.batch||(cl&&cl.group)||''}}):[];
  const claims=(S.claims||[]).filter(x=>x.outingId===o.id&&meId&&x.from===meId&&x.status!=='confirmed').map(x=>({to:vn(x.to),toId:x.to,amount:x.amount,method:x.method||'',status:x.status,at:x.at}));
  const covFor=[],covBy=[];if(meId)for(const cv of o.covers){if(!c.people.includes(cv.personId))continue;for(const p in cv._by||{})for(const pb in cv._by[p]){const v=r2(cv._by[p][pb]);if(v<0.005||pb===meId&&cv.personId!==meId&&p===meId)continue;
    if(cv.personId===meId&&pb!==meId)covFor.push({by:vn(p),payer:vn(pb),amount:v});else if(p===meId&&pb!==meId)covBy.push({who:vn(cv.personId),payer:vn(pb),amount:v})}}
  const iou=o.kind==='iou',fv=iou?vn(o.people[0]):'',pln=!o.fee&&!!meId&&(S.plans||[]).find(p=>p.friend===meId&&(p.outingIds||[]).includes(o.id)),oname=o.fee?'Payment plan fee':pln?(String(pln.name||'').trim()||o.note||o.name||'Payment plan'):iou?(o.dir==='borrowed'?ON+' borrowed from '+(fv==='You'?'you':fv):fv+' borrowed from '+ON)+(o.note?' \u00b7 '+o.note:''):o.name;
  return {id:o.id,name:oname,kind:iou?'iou':'',fee:!!o.fee,plan:!!o.fee||(!!meId&&(S.plans||[]).some(p=>p.friend===meId&&(p.outingIds||[]).includes(o.id)&&o.people.length===1&&o.people[0]===meId)),note:o.note||'',date:o.date,cur:o.currency,total:r2(o.expenses.reduce((a,e)=>a+amt(e,o),0)),people:c.people.length,full:!!full,claims,pays,covFor,covBy,
    debts:c.debts.filter(d=>(full||d.from===meId||d.to===meId)&&!(meId&&d.refund&&d.to===meId&&d.from===ME)).map(d=>({label:owes(d,vn,meId),cur:d.cur,amount:d.amount,paid:d.paid,left:d.left,status:d.status,you:!!meId&&(d.from===meId||d.to===meId),fromMe:!!meId&&d.from===meId&&!d.refund,toId:d.to,iOwe:!!meId&&d.from===meId,owedMe:!!meId&&d.to===meId,other:meId?vn(d.from===meId?d.to:d.from):''})),
    expenses:exps,covers};
}
/* ---------- payment plans ----------
   A plan spreads what a friend owes you (one trip, or their whole balance in one currency) over months.
   p = {id, friend, scope:'trip'|'all', outingIds, cur, base:[payment ids that existed when it started], amounts:[...], start:'YYYY-MM' (weekly: freq:'week', start:'YYYY-MM-DD' = first due date), day, fee, feeKind:'flat'|'pct', feePct, feeOuting}
   Payments made after it starts count toward it; extra carries into the next month, a shortfall rolls forward. */
function planDue(p,i){if(p.freq==='week'){const [wy,wm,wd]=String(p.start||'').split('-').map(Number);if(!wy||!wm||!wd)return '';return new Date(Date.UTC(wy,wm-1,wd+7*i)).toISOString().slice(0,10)}const [y,m]=String(p.start||'').split('-').map(Number);if(!y||!m)return '';const mm=m-1+i,yy=y+Math.floor(mm/12),mo=((mm%12)+12)%12,dim=new Date(yy,mo+1,0).getDate();return yy+'-'+String(mo+1).padStart(2,'0')+'-'+String(Math.min(+p.day||1,dim)).padStart(2,'0')}
function planInfo(p,td){
  td=td||today();const outs=(p.outingIds||[]).map(id=>S.outings.find(o=>o.id===id)).filter(Boolean),base=new Set(p.base||[]);
  const paidRaw=outs.reduce((t,o)=>t+o.payments.filter(x=>x.personId===p.friend&&payTo(x)===ME&&!base.has(x.id)&&(!p.cur||payCurOf(x,o)===p.cur)).reduce((a,x)=>a+(+x.amount||0),0),0);
  const left=r2(outs.reduce((t,o)=>t+calc(o).debts.filter(d=>d.from===p.friend&&d.to===ME&&!d.refund&&(!p.cur||d.cur===p.cur)).reduce((a,d)=>a+Math.max(0,d.left),0),0));
  // A plan fee kept separate is its own line, due with the first payment; payments cover it first.
  const sched=(p.amounts||[]).map((a,i)=>({i,due:planDue(p,i),amount:Number(a)}));if(p.feeSep&&+p.fee>0)sched.unshift({i:-1,fee:true,due:planDue(p,0),amount:+p.fee});
  const amts=(p.amounts||[]).map(Number),total=r2(sched.reduce((a,r)=>a+r.amount,0)),done=amts.length>0&&(left<=0.004||paidRaw>=total-0.004),paid=done?total:r2(Math.min(paidRaw,total));
  let cum=0,nextSet=false;const rows=sched.map(r=>{const a=r.amount,before=cum;cum=r2(cum+a);const got=r2(Math.max(0,Math.min(a,paid-before)));let st=got>=a-0.004?'paid':r.due&&r.due<td?'overdue':nextSet?'upcoming':'due';if(st==='due')nextSet=true;return {i:r.i,fee:!!r.fee,due:r.due,amount:a,paid:got,status:st}});
  const overdue=r2(rows.filter(r=>r.status==='overdue').reduce((t,r)=>t+r.amount-r.paid,0)),next=rows.find(r=>r.status==='due'||r.status==='overdue')||null;
  const main=outs.find(o=>!o.fee)||{},label=String(p.name||'').trim()||(p.scope==='trip'?(main.kind==='iou'?(main.note||'IOU'):(main.name||'Trip')):'Whole balance');
  // Payments made toward the plan (one line per batch), newest first, for the friend's view.
  const pm={};for(const o of outs)for(const x of o.payments)if(x.personId===p.friend&&payTo(x)===ME&&!base.has(x.id)){const k=x.batch||x.id;pm[k]=pm[k]||{date:x.date||'',amount:0};pm[k].amount=r2(pm[k].amount+(+x.amount||0))}
  const pays=Object.values(pm).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  return {id:p.id,label,cur:p.cur,fee:+p.fee||0,freq:p.freq==='week'?'week':'month',wday:p.freq==='week'?new Date(String(p.start)+'T12:00:00').getDay():null,feeKind:p.feeKind==='pct'?'pct':'flat',feePct:+p.feePct||0,months:amts.length,pays,outingIds:(p.outingIds||[]).slice(),feeOuting:p.feeOuting||'',day:+p.day||1,start:p.start,rows,paid,total,overdue,next,done,left,drift:r2(paidRaw+left-total)};
}
function buildViews(){
  const shared=S.outings.filter(o=>o.shared).sort((a,b)=>(b.date||'').localeCompare(a.date||''));
  const views={},ON=S.ownerName||'Charlie';
  for(const f of S.friends){
    if(!f.token)continue;
    const mine=shared.filter(o=>o.people.includes(f.id)&&effAcc(o,f)!=='none');
    if(!mine.length)continue;
    const outs=mine.map(o=>outingView(o,f.id,effAcc(o,f)==='all'));
    const owe={},owed={};for(const o of mine)for(const d of calc(o).debts){if(d.left<=0.004)continue;if(d.from===f.id)owe[d.cur||o.currency]=(owe[d.cur||o.currency]||0)+d.left;if(d.to===f.id)owed[d.cur||o.currency]=(owed[d.cur||o.currency]||0)+d.left}
    const plans=(S.plans||[]).filter(p=>p.friend===f.id).map(p=>planInfo(p)),rq=(S.planReqs||[]).filter(r=>r.from===f.id).sort((a,b)=>String(b.at).localeCompare(String(a.at)))[0];
    views[f.token]={title:'Hi '+f.name,owner:ON,pay:!!S.hasPay,access:'own',outings:outs,totals:{owe:Object.entries(owe),owed:Object.entries(owed)},plans,credit:(()=>{const cr={...(f.credit||{})};for(const o of mine)for(const d of calc(o).debts)if(d.refund&&d.from===ME&&d.to===f.id&&d.left>0.004)cr[o.currency]=r2((+cr[o.currency]||0)+d.left);return Object.entries(cr).filter(([c,x])=>+x>0.004)})(),canAskPlan:!!f.allowPlan,dueDay:+f.dueDay||+S.dueDay||0,planReq:rq?{status:rq.status,at:rq.at,scope:rq.scope}:null};
  }
  const pub=S.publicLevel==='totals'?{title:'Shared outings',owner:ON,pay:false,access:'public',outings:shared.map(o=>outingView(o,null,true)),totals:{owe:[],owed:[]}}:{title:'',access:'none',outings:[],totals:{owe:[],owed:[]}};
  return {views,pub};
}
function setS(x){S=x}


return {setS,buildViews,calc}})();
class DurableObject{constructor(c,e){this.ctx=c;this.env=e}}
// Splits Tracker data server.
// One Durable Object ("main") holds everything: the tracker state as JSON, payment
// screenshots, the payment QR, the change history and daily backups.
// The phone app (GitHub Pages) calls POST /api with the same actions the Apps Script used.



// The old Apps Script server, used once to copy the data over (and as a pass-through until then).
const GAS = 'https://script.google.com/macros/s/AKfycbwjMBqCTAtLjWUUSfLYJNEyB77OpB7l3Olbfw6jm7tBQC_hpBIxxb3eWs5wn4vYdRQ/exec';
const ORIGINS = ['https://cguiamoy1.github.io', 'http://localhost:8765'];
const SESS_MS = 12 * 3600 * 1000, PIN_TRIES = 5, PIN_LOCK_MS = 15 * 60 * 1000;
const KEEP_BACKUPS = 14, MAX_TRASH = 100, KEEP_DAYS = 15, MAX_IMG = 400000, TZ = 'Asia/Manila';

const cors = req => {
  const o = req.headers.get('Origin') || '';
  return { 'Access-Control-Allow-Origin': ORIGINS.includes(o) ? o : ORIGINS[0], 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400', Vary: 'Origin' };
};

const _workerEntry={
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

class Tracker extends DurableObject {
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

// Demo data for "Test with demo data" (made-up people and amounts; the real tracker is never touched).
// History (payments) is the same as before; the new splits and plans add no payments.
const P=(id,pid,amt,date,extra={})=>Object.assign({id,personId:pid,to:'me',amount:amt,date},extra);
const ex=(id,name,amount,paidBy,included,extra={})=>Object.assign({id,name,amount,paidBy,included,excluded:[],stop:''},extra);
const out=(o)=>Object.assign({shared:true,access:{},stops:[],covers:[],payments:[],rev:1,currency:'PHP'},o);
function seed(){
  const friends=[
    {id:'ana',name:'Ana',token:'TANA00000001',access:'own',rev:1,dueDay:15},
    {id:'ben',name:'Ben',token:'TBEN00000001',access:'all',rev:1},
    {id:'cara',name:'Cara',token:'TCARA0000001',access:'own',rev:1,allowPlan:true},
    {id:'dan',name:'Dan',token:'TDAN00000001',access:'own',rev:1,allowPlan:true},
    {id:'eve',name:'Eve',token:'TEVE00000001',access:'own',rev:1},
    {id:'finn',name:'Finn',token:'TFINN0000001',access:'own',rev:1},
    {id:'gia',name:'Gia',token:'TGIA00000001',access:'own',rev:1},
    {id:'hana',name:'Hana',token:'THANA0000001',access:'own',rev:1,dueDay:30,allowPlan:true},
    {id:'ivan',name:'Ivan',token:'TIVAN0000001',access:'all',rev:1},
    {id:'jo',name:'Jo',token:'TJO000000001',access:'own',rev:1,allowPlan:true},
    {id:'kai',name:'Kai',token:'TKAI00000001',access:'own',rev:1,dueDay:5},
    {id:'lia',name:'Lia',token:'TLIA00000001',access:'own',rev:1},
    {id:'miko',name:'Miko',token:'TMIKO0000001',access:'own',rev:1,allowPlan:true},
  ];
  const outings=[
    // ---- the original demo splits (their payments are the History tab, kept as is)
    out({id:'t1',name:'Baguio trip',date:'2026-10-10',people:['ana','ben','cara','eve'],stops:[{id:'s1',name:'Day 1'},{id:'s2',name:'Day 2'}],
      expenses:[ex('e1','Hotel',8000,'me',null,{stop:'s1'}),ex('e2','Dinner',2000,'eve',null,{stop:'s2'})],
      payments:[P('p1','ana',1000,'2026-10-20'),P('p2','ben',2500,'2026-10-15')]}),
    out({id:'t2',name:'Tagaytay day trip',date:'2026-11-20',people:['ana','ben','dan','gia'],
      expenses:[ex('e3','Gas',1200,'me',null),ex('e4','Lunch',1800,'ben',null)]}),
    out({id:'t3',name:'Japan',date:'2026-09-01',currency:'JPY',people:['cara','gia'],access:{gia:'none'},
      expenses:[ex('e5','Ryokan',30000,'me',null)]}),
    out({id:'t4',name:'Beach day',date:'2026-07-01',people:['finn'],expenses:[ex('e6','Cottage',1000,'me',['finn'])],payments:[P('p3','finn',1200,'2026-07-05')]}),
    out({id:'t5',name:'Movie night',date:'2026-11-28',people:['eve'],expenses:[ex('e10','Tickets',600,'eve',['me','eve'])]}),
    out({id:'lap',kind:'iou',dir:'lent',note:'Laptop',name:'Cara borrowed from you · Laptop',date:'2026-08-01',people:['cara'],access:{cara:'own'},
      expenses:[ex('e7','Laptop',12000,'me',['cara'])],payments:[P('p4','cara',3000,'2026-10-25')]}),
    out({id:'fee1',kind:'iou',dir:'lent',fee:true,note:'Payment plan fee',name:'Payment plan fee',date:'2026-09-30',people:['cara'],access:{cara:'own'},
      expenses:[ex('e8','Payment plan fee',300,'me',['cara'])]}),
    out({id:'con',kind:'iou',dir:'lent',note:'Concert ticket',name:'Dan borrowed from you · Concert ticket',date:'2026-11-05',people:['dan'],access:{dan:'own'},
      expenses:[ex('e9','Concert ticket',5000,'me',['dan'])],payments:[P('p5','dan',2000,'2026-11-10')]}),
    out({id:'t6',org:'ana',name:"Ana's birthday dinner",date:'2026-12-05',people:['ana','ben','cara','dan'],
      expenses:[ex('e11','Dinner',6000,'ana',null),ex('e12','Cake',1200,'ana',null)]}),
    out({id:'t7',org:'ben',name:'Siargao trip',date:'2026-11-14',people:['ben','cara','finn'],stops:[{id:'s3',name:'Day 1'},{id:'s4',name:'Day 2'}],
      expenses:[ex('e13','Resort',16000,'ben',null,{stop:'s3'}),ex('e14','Island hopping',4000,'cara',null,{stop:'s4'}),ex('e15','Boat transfer',2400,'ben',null,{stop:'s3'})],
      payments:[P('p6','me',2000,'2026-11-25',{to:'ben'})]}),
    out({id:'t8',org:'gia',name:"Gia's housewarming",date:'2026-10-25',people:['gia','eve'],
      expenses:[ex('e16','Groceries',3000,'gia',null)],payments:[P('p7','me',1000,'2026-10-28',{to:'gia'})]}),
    // ---- new splits you organized
    out({id:'n1',name:'Seoul food crawl',date:'2026-12-02',currency:'KRW',people:['hana','ivan','jo'],
      expenses:[ex('n1a','Korean BBQ',240000,'me',null),ex('n1b','Street food',60000,'hana',null),ex('n1c','Cafe',48000,'me',['me','jo'])]}),
    out({id:'n2',name:'Bangkok weekend',date:'2026-11-07',currency:'THB',people:['kai','lia','miko','ana'],stops:[{id:'s5',name:'Saturday'},{id:'s6',name:'Sunday'}],
      expenses:[ex('n2a','Hotel',9600,'me',null,{stop:'s5'}),ex('n2b','Night market',2400,'kai',null,{stop:'s5'}),ex('n2c','Flights',14000,'me',['kai','lia','miko','ana'],{cur:'PHP',stop:'s6'})]}),
    out({id:'n3',name:'Office secret Santa',date:'2026-12-09',people:['ana','ben','cara','dan','eve','finn','gia','hana'],
      expenses:[ex('n3a','Venue',8000,'me',null),ex('n3b','Food trays',6400,'me',null)]}),
    out({id:'n4',name:'Singapore layover',date:'2026-10-30',currency:'SGD',people:['ivan','miko'],
      expenses:[ex('n4a','Dinner at the hawker centre',90,'me',null),ex('n4b','Airport hotel',260,'me',['ivan','miko']),ex('n4c','Taxi',36,'ivan',null)]}),
    out({id:'n5',name:'Boracay',date:'2026-08-15',people:['cara','dan','jo','kai','lia'],stops:[{id:'s7',name:'Stay'},{id:'s8',name:'Activities'}],
      expenses:[ex('n5a','Villa',30000,'me',null,{stop:'s7'}),ex('n5b','Parasailing',7500,'dan',['dan','jo','kai'],{stop:'s8'}),ex('n5c','Helmet diving',220,'me',['me','cara','lia'],{cur:'USD',stop:'s8'})],
      payments:[]}),
    out({id:'n6',name:'Tokyo Disney',date:'2026-06-20',currency:'JPY',people:['hana','gia','miko'],
      expenses:[ex('n6a','Park tickets',37600,'me',null),ex('n6b','Lunch',9200,'gia',null),ex('n6c','Train',4000,'me',null)]}),
    out({id:'n7',name:'Hiking in Batad',date:'2026-12-06',people:['eve','finn','ivan'],
      expenses:[ex('n7a','Van',6000,'me',null),ex('n7b','Guide',2000,'finn',null),ex('n7c','Homestay',3600,'me',null)]}),
    out({id:'n8',name:'Concert in Manila',date:'2026-11-29',currency:'USD',people:['jo','lia'],
      expenses:[ex('n8a','Tickets',300,'me',null),ex('n8b','Merch',45,'me',['jo'])]}),
    // ---- new splits organized by friends
    out({id:'n9',org:'hana',name:"Hana's graduation lunch",date:'2026-12-01',people:['hana','ana','kai'],
      expenses:[ex('n9a','Lunch',5200,'hana',null),ex('n9b','Flowers',800,'ana',null)]}),
    out({id:'n10',org:'ivan',name:'Ski trip to Hokkaido',date:'2026-02-14',currency:'JPY',people:['ivan','ben','miko'],stops:[{id:'s9',name:'Gear'},{id:'s10',name:'Stay'}],
      expenses:[ex('n10a','Lift passes',48000,'ivan',null,{stop:'s9'}),ex('n10b','Lodge',90000,'ivan',null,{stop:'s10'}),ex('n10c','Ramen',6000,'me',null,{stop:'s10'})]}),
    out({id:'n11',org:'kai',name:'Badminton court rental',date:'2026-12-08',people:['kai','dan','jo','lia'],
      expenses:[ex('n11a','Court',1500,'kai',null),ex('n11b','Shuttlecocks',500,'dan',null)]}),
    // ---- money lent, each on a payment plan (these sit on the Plans tab, not in the Splits list)
    out({id:'l1',kind:'iou',dir:'lent',note:'Phone',name:'Hana borrowed from you · Phone',date:'2026-09-01',people:['hana'],access:{hana:'own'},expenses:[ex('l1a','Phone',24000,'me',['hana'])]}),
    out({id:'l2',kind:'iou',dir:'lent',note:'Rent',name:'Jo borrowed from you · Rent',date:'2026-11-20',people:['jo'],access:{jo:'own'},expenses:[ex('l2a','Rent',9000,'me',['jo'])]}),
    out({id:'l3',kind:'iou',dir:'lent',note:'Tuition',name:'Miko borrowed from you · Tuition',date:'2026-10-01',people:['miko'],access:{miko:'own'},expenses:[ex('l3a','Tuition',36000,'me',['miko'])]}),
    out({id:'l4',kind:'iou',dir:'lent',note:'Car repair',name:'Dan borrowed from you · Car repair',date:'2026-11-12',people:['dan'],access:{dan:'own'},expenses:[ex('l4a','Car repair',15000,'me',['dan'])]}),
    out({id:'l5',kind:'iou',dir:'lent',note:'Camera',name:'Lia borrowed from you · Camera',date:'2026-12-03',currency:'USD',people:['lia'],access:{lia:'own'},expenses:[ex('l5a','Camera',640,'me',['lia'])]}),
  ];
  const feeOut=(id,pid,fid,amt,date,cur,pct)=>out({id,kind:'iou',dir:'lent',fee:pid,note:pct?'Payment plan interest':'Payment plan fee',name:pct?'Payment plan interest':'Payment plan fee',date,currency:cur||'PHP',people:[fid],access:{[fid]:'own'},expenses:[ex(id+'x',pct?'Payment plan interest':'Payment plan fee',amt,'me',[fid])]});
  outings.push(feeOut('f2','pl2','hana',500,'2026-09-01'),feeOut('f4','pl4','miko',1800,'2026-10-01','PHP',true),feeOut('f6','pl6','lia',32,'2026-12-03','USD',true),feeOut('f9','pl9','kai',250,'2026-11-10'));
  const split=(t,n)=>{const each=Math.floor(t/n*100)/100,a=Array(n).fill(each);a[n-1]=Math.round((t-each*(n-1))*100)/100;return a};
  const plans=[
    {id:'pl1',friend:'cara',scope:'trip',outingIds:['lap','fee1'],cur:'PHP',base:[],amounts:[3000,3000,3000,3000],start:'2026-10',day:25,fee:300,feeOuting:'fee1',feeSep:true,name:'Laptop',created:'2026-09-30'},
    {id:'pl2',friend:'hana',scope:'trip',outingIds:['l1','f2'],cur:'PHP',base:[],amounts:split(24000,6),start:'2026-10',day:30,fee:500,feeOuting:'f2',feeSep:true,name:'Phone',created:'2026-09-01'},
    {id:'pl3',friend:'jo',scope:'trip',outingIds:['l2'],cur:'PHP',base:[],amounts:split(9000,6),freq:'week',start:'2026-12-04',fee:0,feeOuting:'',name:'Rent',created:'2026-11-20'},
    {id:'pl4',friend:'miko',scope:'trip',outingIds:['l3','f4'],cur:'PHP',base:[],amounts:split(36000,12),start:'2026-11',day:1,fee:1800,feeKind:'pct',feePct:5,feeOuting:'f4',feeSep:true,name:'Tuition',created:'2026-10-01'},
    {id:'pl5',friend:'dan',scope:'trip',outingIds:['l4'],cur:'PHP',base:[],amounts:split(15000,3),start:'2027-01',day:15,fee:0,feeOuting:'',name:'Car repair',created:'2026-11-12'},
    {id:'pl6',friend:'lia',scope:'trip',outingIds:['l5','f6'],cur:'USD',base:[],amounts:split(640,8),freq:'week',start:'2026-12-18',fee:32,feeKind:'pct',feePct:5,feeOuting:'f6',feeSep:true,name:'Camera',created:'2026-12-03'},
    {id:'pl7',friend:'ivan',scope:'trip',outingIds:['n4'],cur:'SGD',base:[],amounts:split(153.33,2),start:'2026-11',day:20,fee:0,feeOuting:'',name:'Singapore layover',created:'2026-11-01'},
    {id:'pl8',friend:'gia',scope:'trip',outingIds:['n6'],cur:'JPY',base:[],amounts:split(13867,4),start:'2026-08',day:10,fee:0,feeOuting:'',name:'Tokyo Disney',created:'2026-07-01'},
    {id:'pl9',friend:'kai',scope:'trip',outingIds:['n2','f9'],cur:'THB',base:[],amounts:split(2400,3),start:'2026-12',day:5,fee:250,feeOuting:'f9',feeSep:true,name:'Bangkok weekend',created:'2026-11-10'},
    {id:'pl10',friend:'jo',scope:'trip',outingIds:['n5'],cur:'PHP',base:[],amounts:split(8500,10),freq:'week',start:'2026-09-04',fee:0,feeOuting:'',name:'Boracay',created:'2026-08-20'},
  ];
  // each plan spreads exactly what the friend owes on its outings (in the plan's currency)
  L.setS({friends,outings,plans:[],organizers:[]});
  for(const p of plans){const os=p.outingIds.filter(id=>id!==p.feeOuting).map(id=>outings.find(o=>o.id===id));
    const bal=Math.round(os.reduce((t,o)=>t+L.calc(o).debts.filter(d=>d.from===p.friend&&d.to==='me'&&!d.refund&&(d.cur||o.currency)===p.cur).reduce((a,d)=>a+Math.max(0,d.left),0),0)*100)/100;
    if(p.id!=='pl1'&&bal>0)p.amounts=split(bal,p.amounts.length);
    if(p.feeKind==='pct'){p.fee=Math.round(bal*p.feePct)/100;const fo=outings.find(o=>o.id===p.feeOuting);fo.expenses[0].amount=p.fee}}
  return {ownerName:'Charlie',publicLevel:'none',friends,outings,plans,planReqs:[],claims:[],trash:[],
    organizers:[{id:'o1',name:'Olive',token:'EOLIVE000001',trips:['t2','n3'],rev:1},{id:'o2',name:'Cara',token:'ECARA0000001',trips:['t7','n5'],rev:1},{id:'o3',name:'Hana',token:'EHANA0000001',trips:['n1','n6'],rev:1},{id:'o4',name:'Ivan',token:'EIVAN0000001',trips:['n4','n7','n8'],rev:1}]};
}

const KEY='kkbDemoKV5';let kv=new Map();
try{const raw=localStorage.getItem(KEY);if(raw)kv=new Map(JSON.parse(raw))}catch(e){}
const fresh=()=>{kv=new Map();kv.set('admin','ADMINTEST0001');kv.set('state',JSON.stringify(seed()))};
if(!kv.has('state'))fresh();
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify([...kv]))}catch(e){}};
const sql={exec(q,...a){const r=[];if(q.startsWith('SELECT v FROM kv')){if(kv.has(a[0]))r.push({v:kv.get(a[0])})}else if(q.startsWith('INSERT INTO kv')){kv.set(a[0],a[1]);save()}else if(q.startsWith('DELETE FROM kv')){kv.delete(a[0]);save()}return {toArray:()=>r}}};
const T=new Tracker({storage:{sql}},{});
return {call:async r=>JSON.parse(await T.api(r)),reset(){fresh();save();try{Object.keys(localStorage).filter(k=>k.startsWith('galaDemoCache_')||k.startsWith('galaDemoPending_')).forEach(k=>localStorage.removeItem(k))}catch(e){}location.reload()}};
})();