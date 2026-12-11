// Generated from apps-script/Logic.html (the same money logic the app uses). Do not edit by hand.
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
export { setS, buildViews, calc };
