'use strict';
// Print-only projections. Never mutate monthly snapshots, barn records or storage.
function inventoryPrintControls(){
  return `<div class="inventory-print-controls"><h3>帳票を印刷</h3><button type="button" class="btn" data-inventory="print" data-print="check">①② 確認用を印刷</button><small>実数の確認用。①確認・修正と②体重別集計を印刷します（A4縦）。</small><button type="button" class="btn secondary" data-inventory="print" data-print="3">③ 提出用を印刷</button><small>①②を見ながら計画を調整した後、出荷計画報告書を印刷します（A4横）。</small><details><summary>①・②を個別に印刷</summary><div class="inventory-print-options">${[[1,'①だけ印刷'],[2,'②だけ印刷']].map(([n,label])=>`<button type="button" class="btn secondary" data-inventory="print" data-print="${n}">${label}</button>`).join('')}</div></details><small>画面の未保存の入力も反映します。印刷操作では保存しません。</small></div>`;
}
function inventoryPrintValue(n){return n===null||n===undefined||n===''?'—':esc(String(n));}
function inventoryPrintSum(values){const known=values.filter(n=>n!==null&&n!==undefined);return (known.length?known.reduce((a,b)=>a+b,0):'—')+(known.length<values.length?' ※':'');}
function inventoryPrintHead(rows){return inventoryHeadcountText(rows).replaceAll('室','行');}
function inventoryPrintMeta(r,part){return `<div class="report-meta"><span>対象月：${inventoryMonthLabel(r.month)}</span><span>確認日：${esc(r.date.replaceAll('-','/'))}</span><span>田中畜産</span></div><div class="report-subtitle">${part}</div>`;}
function inventoryPrintWeight(row){if(row.count===0)return '—';return row.area==='yard'?inventoryPrintValue(inventoryYardWeight(row)):row.category?inventoryLabel(row.category):'—';}
function inventoryPrintBirth(row){return row.area==='yard'?(F.yardBirthMonth(row)?F.yardBirthMonth(row)+'月':'—'):(row.birthDate?esc(row.birthDate.slice(5).split('-').map(Number).join('/')):'—');}
function inventoryPrintRow(row){return `<td class="headcount">${row?inventoryPrintValue(row.count):'—'}</td><td>${row?inventoryPrintBirth(row):'—'}</td><td>${row?esc(row.sowId||'—'): '—'}${row&&I.rowKind(row)!=='肉豚'?`<small>${esc(I.rowKind(row))}</small>`:''}</td><td class="weight">${row?inventoryPrintWeight(row):'—'}</td>`;}
function inventoryPrintFarrowingBreeding(r){
  const ids=new Set(r.rows.filter(row=>row.area==='farrowing'&&['family','waiting'].includes(row.state)).map(row=>row.sowId).filter(Boolean)),snap=r.sowSnapshot;
  return {sowCount:snap?.ids?snap.ids.filter(id=>ids.has(id)&&!snap.cullIds?.includes(id)).length:null,cullCount:snap?.cullIds?snap.cullIds.filter(id=>ids.has(id)&&(snap.ids?.includes(id)||snap.giltIds?.includes(id))).length:null};
}
function inventoryPrintFarmTotals(r,byKind=false){
  const s=I.farmSummary(r),head=`<div class="grand-total">${s.sowCount!==null&&s.boarCount!==null?'全豚舎の頭数':'確認対象 合計'} ${s.farmTotal}頭</div>`;
  if(byKind){
    const farrowing=inventoryPrintFarrowingBreeding(r),yard=I.yardBreedingSummary(r),text=n=>n===null?'未保存':n+'頭';
    const yardOther=yard.sowCount===null||yard.cullCount===null?null:s.areaTotals.yard-yard.sowCount-yard.giltCount-yard.cullCount;
    return head+`<div class="count-summary count-summary-by-kind"><span class="area-breakdown">分娩舎：子豚 ${inventoryPrintHead(r.rows.filter(row=>row.area==='farrowing'))} ／ 母豚 ${text(farrowing.sowCount)} ／ 廃豚予定 ${text(farrowing.cullCount)}</span><span>育成舎 ${s.areaTotals.nursery}頭</span><span>肉豚舎 ${s.areaTotals.finishing}頭</span><span class="area-breakdown">運動場：肉豚 ${text(yardOther!==null&&yardOther>=0?yardOther:null)} ／ 母豚 ${text(yard.sowCount)} ／ 育成母豚 ${text(yard.giltCount)} ／ 廃豚予定 ${text(yard.cullCount)}</span><span>種豚 ${text(s.boarCount)}</span></div>`;
  }
  return head+`<div class="count-summary">${[['farrowing','分娩舎'],['nursery','育成舎'],['finishing','肉豚舎'],['yard','運動場']].map(([area,label])=>`<span>${label} ${s.areaTotals[area]}頭</span>`).join('')}<span>種豚 ${s.boarCount===null?'未保存':s.boarCount+'頭'}</span><span>母豚 ${s.sowCount===null?'未保存':s.sowCount+'頭'}</span><span>育成母豚 ${s.giltCount}頭</span><span>廃豚予定 ${s.cullCount===null?'未保存':s.cullCount+'頭'}</span></div>`;
}
function inventoryPrintCount(r){
  const yardBreeding=I.yardBreedingSummary(r),finishing=r.rows.filter(x=>x.area==='finishing'),sideRows=side=>FINISHING_DISPLAY_COLUMNS[side].map(n=>finishing.find(row=>row.roomKey==='f'+n||row.key==='finishing:f'+n));
  const left=sideRows('left'),right=sideRows('right');
  const {sowCount:farrowingSows,cullCount:farrowingCulls}=inventoryPrintFarrowingBreeding(r);
  const page1=`<section class="sheet portrait count-rooms"><h1>頭数調べ</h1>${inventoryPrintMeta(r,'肉豚舎　左右各12室')}<table class="room-report"><colgroup><col class="count-col"><col class="birth-col"><col class="sow-col"><col class="weight-col"><col class="corridor-col"><col class="count-col"><col class="birth-col"><col class="sow-col"><col class="weight-col"></colgroup><thead><tr><th colspan="4">左側</th><th rowspan="2">部屋番号</th><th colspan="4">右側</th></tr><tr><th>頭数</th><th>誕生日</th><th>母豚番号</th><th>体重</th><th>頭数</th><th>誕生日</th><th>母豚番号</th><th>体重</th></tr></thead><tbody>${left.map((row,i)=>`<tr>${inventoryPrintRow(row)}<th class="corridor">${'①②③④⑤⑥⑦⑧⑨⑩⑪⑫'[i]}</th>${inventoryPrintRow(right[i])}</tr>`).join('')}</tbody><tfoot><tr><th>小計</th><td colspan="3">${inventoryPrintHead(left.filter(Boolean))}</td><th></th><th>小計</th><td colspan="3">${inventoryPrintHead(right.filter(Boolean))}</td></tr></tfoot></table><div class="report-total">肉豚舎 合計 ${inventoryPrintHead(finishing)}</div><p class="report-note">運動場は別紙・別枠です。体重の数字はkg。空欄・未確認は「—」で表示します。</p><footer>頭数調べ　1 / 2</footer></section>`;
  const group=(area,label)=>{
    const rows=r.rows.filter(x=>x.area===area&&(x.count!==0)).slice().sort((a,b)=>{const x=a.birthDate||'',y=b.birthDate||'';return x&&y?x.localeCompare(y):x?-1:y?1:0;});
    return `<section class="notebook-group"><h2>${label}</h2>${area==='yard'?`<p class="report-note">${[['種豚',yardBreeding.boarCount],['母豚',yardBreeding.sowCount],['育成母豚',yardBreeding.giltCount],['廃豚予定',yardBreeding.cullCount]].map(([name,n])=>name+' '+(n===null?'未保存':n+'頭')).join(' ／ ')}</p>`:area==='farrowing'?`<p class="report-note">${[['母豚',farrowingSows],['廃豚予定',farrowingCulls]].map(([name,n])=>name+' '+(n===null?'未保存':n+'頭')).join(' ／ ')}</p>`:''}<table class="notebook-report"><thead><tr><th>${area==='yard'?'誕生月':'誕生日'}</th><th>頭数</th><th>体重・状態</th><th>母豚番号・区分</th></tr></thead><tbody>${rows.map(row=>`<tr><td>${inventoryPrintBirth(row)}</td><td class="headcount">${inventoryPrintValue(row.count)}</td><td>${inventoryPrintWeight(row)}</td><td>${esc(row.sowId||'—')}${I.rowKind(row)!=='肉豚'?`<small>${esc(I.rowKind(row))}</small>`:''}</td></tr>`).join('')||'<tr><td colspan="4">空き</td></tr>'}</tbody><tfoot><tr><th>小計</th><td colspan="3">${inventoryPrintHead(rows)}</td></tr></tfoot></table></section>`;
  };
  const page2=`<section class="sheet portrait count-notebook"><h1>頭数調べ</h1>${inventoryPrintMeta(r,'分娩舎・運動場・育成舎')}<div class="notebook-columns">${group('farrowing','分娩舎')}${group('yard','運動場')}${group('nursery','育成舎')}</div>${inventoryPrintFarmTotals(r,true)}<p class="report-note">体重の数字はkg。日付は月/日。0頭の空き枠は省略。分娩舎・育成舎は誕生日が古い順（未入力は最後）。候補・育成母豚を含みます。母豚は分娩舎・運動場に含め、重複させません。種豚は保存時に在籍の個体のみを含みます。各区分を明記しています。</p><footer>頭数調べ　2 / 2</footer></section>`;
  return page1+page2;
}
function inventoryPrintAggregate(r){
  const groups=[['finishing','肉豚舎'],['yard','運動場'],['farrowing','分娩舎'],['nursery','育成舎']],stats=groups.map(([area])=>I.aggregate(r.rows.filter(row=>row.area===area))),s=I.aggregate(r.rows);
  return `<section class="sheet portrait aggregate-sheet"><h1>体重別　頭数集計表</h1>${inventoryPrintMeta(r,'② 体重別集計')}<table class="aggregate-report"><thead><tr><th>体重・区分</th>${groups.map(([,label])=>`<th>${label}</th>`).join('')}<th>合計</th><th class="handwrite" aria-label="手書き用空欄"></th></tr></thead><tbody>${I.STOCK.map(k=>`<tr><th>${inventoryLabel(k)}</th>${stats.map(x=>`<td>${x.totals[k]??0}</td>`).join('')}<td class="headcount">${s.totals[k]??0}</td><td class="handwrite"></td></tr>`).join('')}</tbody><tfoot><tr><th>合計</th>${stats.map(x=>`<td>${x.total}</td>`).join('')}<td class="headcount">${s.total}</td><td class="handwrite"></td></tr></tfoot></table><div class="grand-total">肉豚の体重別集計 ${s.total}頭</div>${inventoryPrintFarmTotals(r,true)}<p class="report-note">①の確認・修正内容から集計。110kg・10kgは通常集計の対象外のため0で表示し、③の計画値は加えません。候補 ${s.candidates}頭は肉豚集計に含み、正式な育成母豚 ${s.gilts}頭は別枠。${s.unclassified?'体重区分未確認 '+s.unclassified+'頭は集計対象外。':''}${s.unknown?'頭数未入力 '+s.unknown+'行あり。':''}</p><footer>② 体重別集計</footer></section>`;
}
function inventoryPrintPlan(r){
  const year=r.monthly[0].month.slice(0,4);
  const yearLabel=year===r.month.slice(0,4)?'今年':year+'年<br>';
  const actual=I.actualStock(r),plan=I.plannedStock(r),prior=r.previousYearActual||I.yearActual(db,year),totals=inventoryStockTotals(r);
  const subtotal=key=>inventoryStockTotalText(totals[key]);
  return `<section class="sheet landscape plan-sheet"><h1>${inventoryMonthLabel(r.month)}　出荷計画報告書</h1>${inventoryPrintMeta(r,'③ 出荷計画')}${inventoryPrintFarmTotals(r)}<div class="paper-plan"><section class="stock-block"><h2>棚　卸</h2><table><thead><tr><th>体重</th><th>前月</th><th>当月実数</th><th>当月計画</th></tr></thead><tbody>${INVENTORY_PLAN_STOCK.map(k=>`<tr><th>${inventoryLabel(k)}</th><td>${inventoryPrintValue(r.previousStock[k])}</td><td>${actual[k]}</td><td>${inventoryPrintValue(plan[k])}</td></tr>`).join('')}</tbody><tfoot><tr><th>合計</th><td>${subtotal('previous')}</td><td>${subtotal('actual')}</td><td>${subtotal('plan')}</td></tr></tfoot></table></section><section class="monthly-block"><h2>${year}年 月別出荷計画</h2><table><thead><tr><th>月</th><th>前年実績</th><th>${yearLabel}計画</th><th>${yearLabel}実績</th></tr></thead><tbody>${r.monthly.map((x,i)=>`<tr><th>${i+1}月</th><td>${inventoryPrintValue(prior[i])}</td><td>${inventoryPrintValue(x.planned)}</td><td>${inventoryPrintValue(x.actual)}</td></tr>`).join('')}</tbody><tfoot><tr><th>合計</th><td>${inventoryPrintSum(prior)}</td><td>${inventoryPrintSum(r.monthly.map(x=>x.planned))}</td><td>${inventoryPrintSum(r.monthly.map(x=>x.actual))}</td></tr></tfoot></table><div class="monthly-forecast">${inventoryMonthlyTotalSummary(r)}</div></section><section class="weekly-block"><h2>${inventoryMonthLabel(inventoryOffsetMonth(r.month,1))} 週別出荷計画</h2><table class="weekly-report"><thead><tr><th>週別</th><th>頭数</th></tr></thead><tbody>${r.weekly.map((n,i)=>`<tr><th>第${i+1}週</th><td>${inventoryPrintValue(n)}</td></tr>`).join('')}</tbody><tfoot><tr><th>合計</th><td>${I.weeklyTotal(r)}頭</td></tr></tfoot></table></section><section class="remarks-block"><h2>備　考</h2><div class="paper-remarks">${esc(r.remarks||'')}</div></section></div><p class="report-note">単位：頭（体重はkg）。「—」は未入力、※は未入力を含む既知分の合計。棚卸の110kgは計画上の振り分け先です。年間見込は過去月の入力済み実績を優先し、未入力・当月以降は計画を使用します。</p><footer>③ 出荷計画報告書</footer></section>`;
}
function inventoryPrintDocument(report,mode='check'){
  const r=I.clone(report),parts=mode==='all'?[1,2,3]:mode==='check'?[1,2]:[Number(mode)];
  if(!parts.every(x=>[1,2,3].includes(x)))throw Error('印刷する帳票を選んでください。');
  const title=parts.length===1&&parts[0]===3?'出荷計画報告書':parts.includes(3)?'頭数調べ・出荷計画':'頭数調べ（'+parts.map(n=>n===1?'①':'②').join('')+'確認用）',paper=parts.includes(3)?parts.length===1?'③ A4横。':'①② A4縦・③ A4横。':parts.map(n=>n===1?'①':'②').join('')+' A4縦。';
  const body=parts.map(x=>x===1?inventoryPrintCount(r):x===2?inventoryPrintAggregate(r):inventoryPrintPlan(r)).join('');
  return `<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${inventoryMonthLabel(r.month)} ${title}｜田中畜産</title><style>${inventoryPrintStyles()}</style><script>window.addEventListener('load',function(){Promise.resolve(document.fonts?document.fonts.ready:null).then(function(){setTimeout(function(){window.focus();window.print();},150);});});<\/script></head><body><div class="print-toolbar"><button type="button" onclick="window.print()">印刷する / PDFに保存</button><button type="button" onclick="window.close()">閉じる</button><span>${paper}用紙サイズA4、倍率100%、ヘッダーとフッターはオフを推奨します。</span></div>${body}</body></html>`;
}
function inventoryPrintStyles(){return `
@page{size:A4 portrait;margin:12mm}
@page portrait{size:A4 portrait;margin:12mm}
@page landscape{size:A4 landscape;margin:12mm}
*{box-sizing:border-box}html{color:#111;background:#e5e5e5;line-height:1.3;font-family:"Noto Sans CJK JP","Yu Gothic",Meiryo,sans-serif;font-size:10pt}body{margin:0}.sheet{background:white;margin:8mm auto;padding:0;width:186mm}.portrait{page:portrait}.landscape{page:landscape;width:273mm}h1{line-height:1.25;margin:0 0 4mm;text-align:center;font-family:"Noto Serif CJK JP","Yu Mincho",serif;font-size:20pt;letter-spacing:.06em}h2{line-height:1.3;margin:3mm 0 0;font-size:12pt;font-weight:700}small{display:block;font-size:8pt;font-weight:400}.report-meta{display:flex;justify-content:space-between;border-bottom:.4mm solid #111;padding-bottom:2mm;font-size:10pt}.report-subtitle{font-size:11pt;font-weight:700;margin:3mm 0}table{border-collapse:collapse;width:100%;table-layout:fixed;border:.4mm solid #111}th,td{border:.25mm solid #333;text-align:center;padding:1.2mm .7mm;overflow-wrap:anywhere;vertical-align:middle}th{font-weight:600}thead th{font-size:9pt}tfoot th,tfoot td{border-top:.5mm double #111;font-weight:700}.headcount{font-weight:700;font-size:14pt}.weight{font-size:12pt}.report-total{text-align:right;margin:4mm 0;font-size:15pt;font-weight:700}.grand-total{border:.5mm solid #111;padding:3mm;text-align:right;font-size:17pt;font-weight:700;margin-top:4mm}.report-note{font-size:8pt;line-height:1.7;margin:3mm 0}.count-col{width:8%}.birth-col{width:17%}.sow-col{width:13%}.weight-col{width:9%}.corridor-col{width:6%}.room-report tbody tr{height:14mm}.room-report td{font-size:10pt}.room-report td.headcount{font-size:17pt}.room-report .corridor{font-size:17pt;border-left:.5mm solid;border-right:.5mm solid}.room-report tfoot tr{height:12mm}.notebook-columns{display:grid;grid-template-columns:1.15fr 1fr;gap:7mm}.notebook-group{break-inside:avoid}.notebook-report{margin:2mm 0 5mm;border-left:0;border-right:0}.notebook-report th,.notebook-report td{border-left:0;border-right:0}.notebook-report tbody tr{height:8mm}.notebook-report td{font-size:10pt}.notebook-report th:nth-child(3){width:31%}.notebook-report th:nth-child(4){width:26%}.count-summary{display:flex;flex-wrap:wrap;gap:3mm 6mm;border-top:.4mm solid;padding-top:3mm;margin-top:4mm}.aggregate-report tbody tr{height:13mm}.aggregate-report tfoot tr{height:14mm}.aggregate-report td{font-size:15pt}.aggregate-report tbody th{font-size:13pt}.aggregate-report thead tr{height:9mm}.aggregate-report td.headcount{border-left:.5mm solid}.aggregate-report .handwrite{background:white}.paper-plan{display:grid;grid-template-columns:1.1fr .75fr 1.15fr;border:.5mm solid #111}.paper-plan>section{min-width:0;display:flex;flex-direction:column}.paper-plan>section+section{border-left:.4mm solid}.paper-plan h2{margin:0;padding:3mm 1mm;text-align:center;border-bottom:.3mm solid;letter-spacing:.12em}.paper-plan table{border:0}.paper-plan th:first-child,.paper-plan td:first-child{border-left:0}.paper-plan th:last-child,.paper-plan td:last-child{border-right:0}.paper-plan tbody tr{height:7mm}.paper-plan thead tr{height:10mm}.paper-plan tfoot tr{height:12mm}.paper-plan th,.paper-plan td{font-size:11pt;line-height:1.3;padding:1mm .7mm}.paper-plan thead th{font-size:9pt}.weekly-report tbody tr{height:12mm}.paper-plan .paper-remarks{padding:3mm;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.8;min-height:35mm;font-size:10pt}.paper-plan .remarks-heading{border-top:.3mm solid}.monthly-forecast{padding:2mm;font-size:8pt;line-height:1.6}.monthly-forecast>*{margin:0}.monthly-forecast .inventory-monthly-total-values{display:block}.monthly-forecast strong{font-size:9pt}.plan-sheet .report-subtitle{display:none}.plan-sheet .report-meta{margin-bottom:4mm}.plan-sheet h1{font-size:23pt}.print-toolbar{position:sticky;top:0;padding:12px;background:#fff;box-shadow:0 1px 5px #999;display:flex;gap:12px;align-items:center;font-size:12px;z-index:2}.print-toolbar button{padding:12px;border:1px solid #555;border-radius:6px;background:#fff;cursor:pointer}footer{text-align:right;font-size:8pt;margin-top:4mm;color:#333}thead{display:table-header-group}tfoot{display:table-row-group}tr{break-inside:avoid;page-break-inside:avoid}
/* Notebook order and compact month/day notation; print projection only. */
.room-report .count-col{width:9%}.room-report .birth-col{width:13%}.room-report .sow-col{width:12%}.room-report .weight-col{width:11%}.room-report .corridor-col{width:10%}.room-report .corridor{font-size:11pt;font-weight:400;white-space:nowrap;background:#eee;border-left:.6mm double #111;border-right:.6mm double #111}
.notebook-columns{display:block}.notebook-group{margin:0 0 3mm;break-inside:auto}.notebook-group h2{margin:2mm 0 1mm}.notebook-report{margin:0 0 2mm}.notebook-report th,.notebook-report td{border-left:.25mm solid #333;border-right:.25mm solid #333;padding:.65mm 1mm}.notebook-report tbody tr{height:4.5mm}.notebook-report td.headcount{font-size:12pt}.notebook-report th:nth-child(1){width:20%}.notebook-report th:nth-child(2){width:16%}.notebook-report th:nth-child(3){width:26%}.notebook-report th:nth-child(4){width:38%}.count-notebook .grand-total{margin-top:2mm;padding:1.5mm}.count-notebook .count-summary{margin-top:2mm;padding-top:2mm}.count-notebook .report-note{line-height:1.35}.count-summary-by-kind{gap:1.5mm 6mm;font-size:9pt}.count-summary-by-kind .area-breakdown{flex-basis:100%}
.aggregate-report thead tr{height:15mm}.aggregate-report tbody tr{height:12mm}
.paper-plan{grid-template-columns:1.1fr 1.15fr .7fr .8fr}.paper-plan .paper-remarks{min-height:0}.paper-plan th,.paper-plan td{font-size:10pt}.paper-plan thead th{font-size:8pt}.paper-plan .weekly-report tbody tr{height:19mm}.paper-plan .remarks-block h2{border-top:0}
@media screen{.sheet{padding:8mm;box-sizing:content-box;box-shadow:0 2px 10px #aaa}.portrait{min-height:270mm}.landscape{min-height:183mm}.print-toolbar{flex-wrap:wrap}}
/* Break only between sheets. Keep each sheet's margins inside its own named
   page flow; do not reserve a page-height box or force a break after the last. */
@media print{
 html,body{background:white;margin:0;padding:0;height:auto;min-height:0}
 .print-toolbar,footer,script{display:none!important}
 .sheet{display:flow-root;margin:0;padding:0;box-shadow:none;width:auto;height:auto;min-height:0;max-height:none;overflow:visible;break-before:auto;break-after:auto;page-break-before:auto;page-break-after:auto}
 .sheet:empty{display:none!important}
 .sheet>.report-note:last-of-type{margin-bottom:0}
 .sheet:last-child{break-after:auto;page-break-after:auto;margin-bottom:0;padding-bottom:0}
 /* The plan's header spacing previously pushed its final note onto page five.
    Preserve all table dimensions and type sizes; reclaim only vertical gaps. */
 .plan-sheet h1{margin-bottom:0}
 .plan-sheet .report-meta{margin-bottom:0;padding-bottom:0}
 .plan-sheet>.grand-total{margin-top:0;padding-top:1mm;padding-bottom:1mm}
 .plan-sheet>.count-summary{margin-top:1mm;padding-top:1mm}
 .plan-sheet>.report-note{margin-top:1mm;margin-bottom:0}
 .sheet{line-height:1.3}.sheet h1{line-height:1.25}.sheet h2,.sheet th,.sheet td{line-height:1.3}
 .sheet.portrait{width:185mm}.sheet.landscape{width:272mm}
 /* Leave room for the added breeding counts and footer breakdown. Use normal
    block flow here so Android does not carry a flex gap onto a spare page. */
 .count-notebook h1{margin-bottom:2mm}
 .count-notebook>.report-subtitle{margin:2mm 0}
 .count-notebook .notebook-group{margin-bottom:1.5mm}
 .count-notebook .notebook-group h2{margin:1.5mm 0 .8mm}
 .count-notebook .notebook-group>.report-note{margin:.8mm 0}
 .count-summary-by-kind{display:block;line-height:1.35}
 .count-summary-by-kind>span{display:inline-block;margin-right:4mm}
 .count-summary-by-kind>.area-breakdown{display:block;margin-right:0}
 .count-notebook>.report-note:last-of-type{margin-top:1.5mm}
 .sheet.portrait + .sheet.portrait{break-before:page}
 .room-report tbody tr{height:12mm}.room-report tfoot tr{height:10mm}
 /* Keep the matching detailed footer on the aggregate sheet within A4. */
 .aggregate-sheet h1{margin-bottom:2mm}
 .aggregate-sheet>.report-subtitle{margin:2mm 0}
 .aggregate-sheet>.grand-total{margin-top:2mm;padding:1.5mm}
 .aggregate-sheet>.count-summary{margin-top:2mm;padding-top:2mm}
 .aggregate-sheet>.report-note:last-of-type{margin-top:1.5mm}
 .aggregate-report tbody tr{height:11mm}.aggregate-report tfoot tr{height:12mm}
 h1,h2{break-after:avoid}a{color:inherit;text-decoration:none}
}
`;}
function inventoryPrint(mode){
  const c=inventoryContext();if(c.hasSnapshot===false)throw Error('この月の頭数調べを作成してから印刷してください。');
  // Read current inputs into a detached copy, including unconfirmed drafts.
  const report=inventoryCanEdit(c)?inventoryRead():I.clone(c.report);I.syncPlan(report);
  const html=inventoryPrintDocument(report,mode),preview=window.open('','_blank');
  if(!preview)throw Error('印刷画面を開けませんでした。ブラウザのポップアップを許可して、もう一度お試しください。');
  preview.opener=null;preview.document.open();preview.document.write(html);preview.document.close();
}
