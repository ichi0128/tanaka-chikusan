'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
function setup(){const c=vm.createContext({});for(const f of ['model.js','finishing-model.js','schedules.js','inventory-model.js','sow-parity.js','annual-results.js','cloud-store.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),c);return {c,M:c.TanakaModel,P:c.TanakaSowParity};}
function fixture(M){
 const d=M.migrate(null),s=d.sows.find(s=>s.id==='47');d.logs=[];
 d.baseline.forEach(r=>Object.assign(r,{state:'empty',sowId:'',count:null}));Object.assign(d.baseline.find(r=>r.key==='r7'),{state:'waiting',sowId:'47'});
 s.cardBaseline={parity:6,mating:'7/8',due:'10/30',boar:'B2・B1',wean:'6/20',result:'7→5'};
 const prior={key:'prior-five',parity:5,source:'過去の分娩ノート',revisions:[],card:{parity:5,mating:'2026-01-20',birthDateActual:'2026-05-17',birthCount:7,weanDateActual:'2026-06-20',weanCount:5}};
 const pending={key:'baseline',parity:6,source:'元カード',revisions:[],card:{...M.clone(s.cardBaseline),birthDateActual:'',weanDateActual:''}};
 s.parityCards={version:1,history:[prior,pending],current:{key:'split-current',parity:7,source:'新しい産次',revisions:[],capturedKeys:[],card:{parity:7,mating:'7/8',due:'10/30',boar:'B2・B1',birthDateActual:'',weanDateActual:''}}};
 d.logs.push({key:'actual-birth',id:'47',type:'分娩',date:'2026-11-02',roomKey:'r7',count:6,stillborn:0});return d;
}
test('explicit legacy split repair preserves actual history, logs, counts, annual results and all original cards',()=>{
 const {c,M,P}=setup(),d=fixture(M),raw=JSON.stringify(d),before=M.clone({history:d.sows.find(s=>s.id==='47').parityCards.history,current:d.sows.find(s=>s.id==='47').parityCards.current}),barns=JSON.stringify(M.replay(d).rooms),annual=JSON.stringify(c.TanakaAnnual.births(d));
 const candidate=P.splitParity(d,'47');a.equal(candidate.from,7);a.equal(candidate.to,6);a.equal(JSON.stringify(d),raw);
 const expected=JSON.stringify(P.pages(d,'47'));P.repairSplitParity(d,'47',expected);M.validate(d);
 const pages=P.historyRows(d,'47'),s=d.sows.find(s=>s.id==='47');a.deepEqual(Array.from(pages,p=>p.parity),[5,6]);a.equal(pages[1].card.birthDateActual,'2026-11-02');a.equal(pages[1].card.birthCount,6);a.equal(pages[1].card.mating,'7/8');
 a.equal(JSON.stringify(s.parityCards.repairs[0].before),JSON.stringify(before));a.equal(JSON.stringify(s.parityCards.history[0]),JSON.stringify(before.history[0]));
 a.equal(JSON.stringify(d.logs),JSON.stringify(JSON.parse(raw).logs));a.equal(JSON.stringify(M.replay(d).rooms),barns);a.equal(JSON.stringify(c.TanakaAnnual.births(d)),annual);
 a.equal(P.splitParity(d,'47'),null);a.throws(()=>P.repairSplitParity(d,'47',expected),/更新/);
 const restored=M.migrate(JSON.parse(JSON.stringify(d))),cloud=new c.TanakaCloud.CloudStore({model:M});cloud.validate(restored);a.equal(P.pages(restored,'47')[0].parity,6);a.equal(JSON.stringify(restored.sows.find(s=>s.id==='47').parityCards.repairs),JSON.stringify(s.parityCards.repairs));
});
test('repair rejects stale views, two actual births and unrelated mating cycles',()=>{
 const {M,P}=setup();
 for(const change of [d=>d.sows.find(s=>s.id==='47').parityCards.history[1].card.birthDateActual='2026-06-01',d=>d.sows.find(s=>s.id==='47').parityCards.history[1].card.mating='7/9',d=>d.sows.find(s=>s.id==='47').parityCards.history[1].card.due='10/31',d=>d.sows.find(s=>s.id==='47').parityCards.history[1].card.weanDateActual='2026-07-01',d=>d.sows.find(s=>s.id==='47').parityCards.history.shift()]){
  const d=fixture(M);change(d);const raw=JSON.stringify(d);a.equal(P.splitParity(d,'47'),null);a.throws(()=>P.repairSplitParity(d,'47',JSON.stringify(P.pages(d,'47'))),/安全/);a.equal(JSON.stringify(d),raw);
 }
 const d=fixture(M),expected=JSON.stringify(P.pages(d,'47'));d.sows.find(s=>s.id==='47').parityCards.current.card.note='別端末の編集';a.throws(()=>P.repairSplitParity(d,'47',expected),/更新/);
});
test('actual birth fills an existing upcoming baseline parity without archiving a duplicate',()=>{
 const {M,P}=setup(),d=fixture(M),s=d.sows.find(s=>s.id==='47'),prior=M.clone(s.parityCards.history[0]),birth=d.logs.pop();delete s.parityCards;s.cardBaselineOriginal={...prior.card};
 a.equal(P.pages(d,'47')[0].parity,6);P.beforeRecord(d,'47',birth);d.logs.push(birth);M.validate(d);
 const rows=P.historyRows(d,'47');a.deepEqual(Array.from(rows,p=>p.parity),[5,6]);a.equal(rows[1].card.birthDateActual,'2026-11-02');a.equal(rows[1].card.birthCount,6);a.equal(rows[1].card.mating,'7/8');a.equal(P.splitParity(d,'47'),null);
});

test('a previously corrected parity number still allows the empty baseline row to be consolidated',()=>{
 const {M,P}=setup(),d=fixture(M),s=d.sows.find(s=>s.id==='47');s.parityCards.current.parity=6;s.parityCards.current.card.parity=6;
 const rawLogs=JSON.stringify(d.logs),candidate=P.splitParity(d,'47');a.equal(candidate.from,6);a.equal(candidate.to,6);
 P.repairSplitParity(d,'47',JSON.stringify(P.pages(d,'47')));M.validate(d);a.deepEqual(Array.from(P.historyRows(d,'47'),p=>p.parity),[5,6]);a.equal(P.pages(d,'47')[0].card.birthCount,6);a.equal(JSON.stringify(d.logs),rawLogs);a.equal(s.parityCards.repairs[0].before.history.length,2);
});

test('a weaned cull candidate retains its cull state, completed litter and next-cycle waiting state',()=>{
 const {c,M,P}=setup(),d=fixture(M),s=d.sows.find(s=>s.id==='47');s.cullCandidate=true;
 const wean={key:'split-wean',id:'47',type:'離乳',date:'2026-11-25',roomKey:'r7',count:4,birthDate:'2026-11-02'};P.beforeRecord(d,'47',wean);d.logs.push(wean);
 const oldStore=M.clone(s.parityCards),oldLogs=JSON.stringify(d.logs),oldRooms=JSON.stringify(M.replay(d).rooms),oldAnnual=JSON.stringify(c.TanakaAnnual.births(d)),candidate=P.splitParity(d,'47');
 a.ok(candidate.waitingKey);a.equal(candidate.from,7);a.equal(candidate.to,6);a.equal(candidate.weanDate,'2026-11-25');
 P.repairSplitParity(d,'47',JSON.stringify(P.pages(d,'47')));M.validate(d);
 const pages=P.pages(d,'47');a.equal(pages[0].awaitingMating,true);a.equal(pages[0].parity,7);a.equal(pages[0].card.mating,'');a.equal(pages[0].card.weanDateActual,'2026-11-25');a.equal(pages[0].card.weanCount,4);
 a.deepEqual(Array.from(P.historyRows(d,'47'),p=>p.parity),[5,6]);a.equal(pages[1].card.birthCount,6);a.equal(pages[1].card.weanCount,4);a.equal(pages[1].card.weanDateActual,'2026-11-25');a.equal(s.cullCandidate,true);
 a.equal(JSON.stringify(d.logs),oldLogs);a.equal(JSON.stringify(M.replay(d).rooms),oldRooms);a.equal(JSON.stringify(c.TanakaAnnual.births(d)),oldAnnual);a.equal(P.splitParity(d,'47'),null);
 a.equal(JSON.stringify(s.parityCards.repairs[0].before),JSON.stringify({history:oldStore.history,current:oldStore.current}));
 const restored=M.migrate(JSON.parse(JSON.stringify(d))),cloud=new c.TanakaCloud.CloudStore({model:M});cloud.validate(restored);a.equal(P.pages(restored,'47')[0].awaitingMating,true);a.equal(P.pages(restored,'47')[1].parity,6);a.equal(restored.sows.find(s=>s.id==='47').cullCandidate,true);
});
