'use strict';
(function(){
const COLORS={cortex:'#5ee08a'};
const PAL=['#5aa9ff','#f5c451','#ff7a8a','#b48cff','#4fd1c5','#ff9f43','#9aa0a6','#e879f9','#a3e635','#f472b6','#60a5fa','#fbbf24'];
const KIND_RU={cortex:'cortex',leader:'лидер',ours:'Nano',baseline:'база'};
const DIST_RU={uniform:'случайные (uniform)',nearly_sorted_5pct:'почти отсортированные',few_unique_16:'мало уникальных (16)',reverse:'обратный порядок'};
const KEY_SORT=['Cortex synth512','Cortex oddeven512','bitonic512 (ручной AVX-512)','Nano bitonic net16','Intel x86-simd-sort','Google vqsort','pdqsort','std::sort','Rust ipnsort','LSD radix 8 бит'];
const $=id=>document.getElementById(id);
const el=(t,a={},...ch)=>{const e=document.createElement(t);for(const k in a){if(k==='class')e.className=a[k];else if(k.startsWith('on'))e.addEventListener(k.slice(2),a[k]);else e.setAttribute(k,a[k]);}ch.flat().forEach(c=>e.append(c instanceof Node?c:document.createTextNode(String(c))));return e;};
const NS='http://www.w3.org/2000/svg';
const sv=(t,a={},txt)=>{const e=document.createElementNS(NS,t);for(const k in a)e.setAttribute(k,a[k]);if(txt!=null)e.textContent=txt;return e;};
const fmtN=n=>n>=1e6?(n/1e6)+'M':n>=1e3?(n/1e3)+'k':String(n);
const fmt=(v,d)=>v==null?'—':v===0?'0':(d!=null?v.toFixed(d):(Math.abs(v)>=100?v.toFixed(0):Math.abs(v)>=10?v.toFixed(1):Math.abs(v)>=1?v.toFixed(2):v.toFixed(3)));

let DATA=null;
const state={cat:'sort',metric:null,ds:null,filter:'key',threads:'1',size:0,sortCol:null,sortDir:1};
const CATS=[{id:'sort',label:'Сортировка'},{id:'sssp',label:'Кратчайший путь (SSSP)'},{id:'simdprod',label:'SIMD-библиотеки'},{id:'kernels',label:'SIMD-ядра vs gcc'}];
const METRICS={
 sort:[{id:'ns',label:'нс/элемент'},{id:'speedup',label:'Ускорение к лидеру'},{id:'mels',label:'Мэл/с'}],
 sssp:[{id:'ms',label:'мс'},{id:'mteps',label:'MTEPS'},{id:'speedup',label:'Ускорение к лидеру'}],
 simdprod:[{id:'tp',label:'Пропускная способность'},{id:'speedup',label:'Ускорение к лидеру'}],
 kernels:[{id:'speedup',label:'Ускорение к gcc'}]};

function colorFor(s,i){if(s.kind==='cortex')return /oddeven/.test(s.name)?'#2fb36a':COLORS.cortex;return PAL[i%PAL.length];}
function dsById(id){return DATA.datasets.find(d=>d.id===id);}

// ---------- view builders: return {title,sub,note,chart,table} ----------
function leaderAt(series,i,lower){let b=null;for(const s of series){if(s.kind!=='leader')continue;const v=s.values[i];if(v==null)continue;if(b==null||(lower?v<b:v>b))b=v;}return b;}
function speedupSeries(series,lower){return series.map(s=>({...s,values:s.values.map((v,i)=>{const L=leaderAt(series,i,lower);if(v==null||L==null)return null;return lower?L/v:v/L;})}));}

function viewSort(){
 const opts=DATA.datasets.filter(d=>d.category==='sort');
 if(!state.ds||!opts.find(o=>o.id===state.ds))state.ds='sort-stage51a-int32-uniform';
 const d=dsById(state.ds);
 let series=d.series.slice();
 if(state.filter==='key'&&!d.noKeyFilter)series=series.filter(s=>KEY_SORT.includes(s.name));
 let unit=(d.metric&&d.metric.unit)||'нс/эл',lower=true,logY=true;
 if(state.metric==='mels'){series=series.map(s=>({...s,values:s.values.map(v=>v==null?null:1000/v)}));unit=d.metric&&d.metric.id==='ns_per_array'?'М массивов/с':'Мэл/с';lower=false;}
 if(state.metric==='speedup'){series=speedupSeries(series,true);unit='× к лучшему лидеру';lower=false;}
 const xl=d.x.values.map(fmtN);
 const sel=[selectEl('Набор',opts.map(o=>({v:o.id,l:o.label?o.label:o.group==='stage51a'?'Stage 51A · int32 uniform (cortex)':'Справочный · '+o.type+' · '+DIST_RU[o.dist]})),state.ds,v=>{state.ds=v;render();}),
  selectEl('Серии',[{v:'key',l:'Ключевые'},{v:'all',l:'Все реализации'}],state.filter,v=>{state.filter=v;render();})];
 return {title:d.title.replace(d.dist,DIST_RU[d.dist]||d.dist),sub:d.sub?(d.sub+' '+d.verification+'.'):('Один поток, '+(d.group==='stage51a'?'стенд Stage 51A':'справочный стенд 2026-12-11 13:18–13:28 МСК')+'. '+(d.verification||DATA.verification.sortRef)+'.'),
  note:(d.note&&state.metric!=='speedup')?d.note:state.metric==='speedup'?'Ускорение = время лучшего лидера (kind «лидер») в той же ячейке ÷ время реализации. >1× — быстрее лидера.':(d.group==='stage51a'?'Stage 51A и справочный стенд — разные прогоны; числа между ними не смешиваются.':'«Nano bitonic net16» — ручная сеть Nano, не синтез cortex.'),
  sel,chart:{type:'line',xLabels:xl,xTitle:d.x.label,series,unit,lower,logY:state.metric!=='speedup'?logY:true,ref:state.metric==='speedup'?1:null},
  table:seriesTable(series,xl,lower,unit)};
}
function viewSssp(){
 const opts=DATA.datasets.filter(d=>d.category==='sssp');
 if(!state.ds||!opts.find(o=>o.id===state.ds))state.ds='sssp-stage51a';
 const d=dsById(state.ds);
 const sel=[selectEl('Граф',opts.map(o=>({v:o.id,l:o.label?o.label:o.id==='sssp-stage51a'?'Stage 51A · cortex (3 графа)':o.id==='p2p-ref'?'Point-to-point (справочный)':o.title.replace('SSSP: ','Справочный · ')})),state.ds,v=>{state.ds=v;render();})];
 if(d.cases&&d.id!=='p2p-ref'){
  const rows=d.cases.map(c=>c.graph);let series,unit,lower;
  if(state.metric==='mteps'){series=[{name:d.cortexLabel||'Cortex (radix_simd / delta_vec)',kind:'cortex',values:d.cases.map(c=>c.cortex_mteps)}];unit='MTEPS';lower=false;}
  else if(state.metric==='speedup'){series=[{name:'Cortex к лучшему базовому',kind:'cortex',values:d.cases.map(c=>c.base_ms/c.cortex_ms)}];unit='×';lower=false;}
  else {series=[{name:d.cortexLabel||'Cortex (radix_simd / delta_vec)',kind:'cortex',values:d.cases.map(c=>c.cortex_ms)},{name:d.baseLabel||'Классический (Radix-Heap / Delta-stepping)',kind:'leader',values:d.cases.map(c=>c.base_ms)}];unit='мс';lower=true;}
  const tbl={cols:['Граф','Cortex','Cortex, мс','MTEPS','База','База, мс','Выигрыш'],rows:d.cases.map(c=>[c.graph,c.cortex,c.cortex_ms,c.cortex_mteps,c.base,c.base_ms,'+'+c.gain_pct+'%']),best:[],cortexRows:[]};
  return {title:d.title,sub:'Один поток. '+d.verification+'.',note:d.note?d.note:state.metric==='mteps'?'MTEPS для базовых реализаций в PR #31 не публиковались — показываем только cortex.':'Дорожный граф: +0.5% — фактически ничья, честно не считаем это победой.',sel,
   chart:{type:'dots',rows,series,unit,lower,logX:false,ref:state.metric==='speedup'?1:null},table:tbl};
 }
 if(d.id==='p2p-ref'){
  const rows=d.cases.map(c=>c.graph+' · '+fmtN(c.m));
  const series=state.metric==='speedup'?[{name:'Двунаправленный 4-ary к однонаправленному',kind:'leader',values:d.cases.map(c=>c.unidir_us/c.bidir_us)}]:[{name:'Однонаправленный radix (ранний выход)',kind:'baseline',values:d.cases.map(c=>c.unidir_us)},{name:'Двунаправленный 4-ary Dijkstra',kind:'leader',values:d.cases.map(c=>c.bidir_us)}];
  return {title:d.title,sub:'Справочный стенд, все 480 запросов совпали с SSSP. Cortex здесь пока не участвовал.',note:'',sel,
   chart:{type:'dots',rows,series,unit:state.metric==='speedup'?'×':'мкс',lower:state.metric!=='speedup',logX:true},
   table:{cols:['Граф · рёбер','Однонапр., мкс','Двунапр., мкс','Ускорение'],rows:d.cases.map((c,i)=>[rows[i],c.unidir_us,c.bidir_us,(c.unidir_us/c.bidir_us).toFixed(1)+'×']),best:[],cortexRows:[]}};
 }
 sel.push(selectEl('Потоки',[{v:'1',l:'1 поток'},{v:'8',l:'8 потоков'},{v:'all',l:'Все'}],state.threads,v=>{state.threads=v;render();}));
 let series=d.series.filter(s=>state.threads==='all'||String(s.threads)===state.threads||s.kind==='baseline'&&state.threads==='1');
 let unit='мс',lower=true;
 if(state.metric==='mteps'){series=series.map(s=>({...s,values:s.values2}));unit='MTEPS';lower=false;}
 if(state.metric==='speedup'){series=speedupSeries(series,true);unit='× к лучшему';lower=false;}
 const xl=d.x.values.map(fmtN);
 return {title:d.title+' — справочный стенд',sub:'n вершин: '+d.x.n.map(fmtN).join(' / ')+'. '+DATA.verification.ssspRef+'.',
  note:'Справочные реализации мировых схем (GAPBS delta-stepping, radix heap Ahuja и др.) на едином CSR. Cortex-версии — во вкладке Stage 51A (другие размеры графов).',sel,
  chart:{type:'line',xLabels:xl,xTitle:'рёбер m',series,unit,lower,logY:true,ref:state.metric==='speedup'?1:null},table:seriesTable(series,xl,lower,unit)};
}
function viewSimd(){
 const opts=[{v:'simd-parquet',l:'Parquet bit-packed vs Apache Arrow'},{v:'simd-utf8',l:'UTF-8 vs simdutf'},{v:'simd-json',l:'JSON vs simdjson'}].concat(DATA.datasets.filter(x=>x.generic).map(x=>({v:x.id,l:x.title.replace(/, ГБ\/с$/,'')})));
 if(!state.ds||!opts.find(o=>o.v===state.ds))state.ds='simd-parquet';
 const d=dsById(state.ds);
 const sel=[selectEl('Тест',opts,state.ds,v=>{state.ds=v;state.size=0;render();})];
 const sp=state.metric==='speedup';
 if(d.generic){
  const R=d.rows,rat=R.map(r=>r.ours/r.leader),labels=R.map(r=>r.label);
  const series=sp?[{name:d.oursName+' / '+d.leaderName,kind:'ours',values:rat}]:[{name:d.oursName,kind:'ours',values:R.map(r=>r.ours)},{name:d.leaderName,kind:'leader',values:R.map(r=>r.leader)}];
  const wins=rat.filter(x=>x>1.0005).length;
  return {title:d.title,sub:'Проверено. '+d.verification+'. Побед: '+wins+' из '+R.length+(d.summary?'; '+d.summary:'')+'.',note:d.note,sel,
   chart:{type:'dots',rows:labels,series,unit:sp?'×':d.unit,lower:false,logX:sp?false:!!d.logX,ref:sp?1:null},
   table:{cols:[d.labelCol||'Тест',d.leaderName+', '+d.unit,d.oursName+', '+d.unit,'×'],rows:R.map((r,i)=>[labels[i],r.leader,r.ours,rat[i].toFixed(2)+'×']),best:[],cortexRows:[]}};
 }
 if(d.id==='simd-parquet'){
  sel.push(selectEl('Размер',d.sizes.map((s,i)=>({v:String(i),l:s.size})),String(state.size),v=>{state.size=+v;render();}));
  const S=d.sizes[state.size];const xl=S.w.map(String);
  let series=[{name:'Nano AVX-512 (подбор ядра)',kind:'ours',values:S.ours},{name:'Ручной слитный AVX-512',kind:'baseline',values:S.fused},{name:'Apache Arrow 18.1',kind:'leader',values:S.arrow}];
  if(sp)series=[{name:'Nano / Arrow',kind:'ours',values:S.ours.map((v,i)=>v/S.arrow[i])},{name:'Nano / ручной слитный',kind:'baseline',values:S.ours.map((v,i)=>v/S.fused[i])}];
  return {title:d.title+' · '+S.size,sub:'Проверено (финальный REPORT.md). '+d.verification+'.',note:'Это ручные ядра Nano, а не синтез cortex. Ширины 0/1/8/16/32 тривиальные.',sel,
   chart:{type:'line',xLabels:xl,xTitle:'битовая ширина w',series,unit:sp?'×':'Гзнач/с',lower:false,logY:true,ref:sp?1:null,sparseTicks:true},table:seriesTable(series,xl,false,sp?'×':'Гзнач/с')};
 }
 if(d.id==='simd-utf8'){
  const sizes=[...new Set(d.rows.map(r=>r.size))];sel.push(selectEl('Размер',sizes.map((s,i)=>({v:String(i),l:s})),String(Math.min(state.size,sizes.length-1)),v=>{state.size=+v;render();}));
  const R=d.rows.filter(r=>r.size===sizes[Math.min(state.size,sizes.length-1)]);const rows=R.map(r=>r.corpus);
  const series=sp?[{name:'Валидация: Nano / simdutf',kind:'ours',values:R.map(r=>r.validate_ours/r.validate_leader)},{name:'Подсчёт символов: Nano / simdutf',kind:'baseline',values:R.map(r=>r.count_ours/r.count_leader)}]
   :[{name:'Валидация · Nano',kind:'ours',values:R.map(r=>r.validate_ours)},{name:'Валидация · simdutf',kind:'leader',values:R.map(r=>r.validate_leader)},{name:'Подсчёт · Nano',kind:'ours2',values:R.map(r=>r.count_ours)},{name:'Подсчёт · simdutf',kind:'leader',values:R.map(r=>r.count_leader)}];
  return {title:d.title+' · '+sizes[Math.min(state.size,sizes.length-1)],sub:'Проверено. '+d.verification+'.',note:'На twitter-корпусе валидация Nano медленнее simdutf — показываем как есть.',sel,
   chart:{type:'dots',rows,series,unit:sp?'×':'ГБ/с',lower:false,logX:!sp,ref:sp?1:null},
   table:{cols:['Корпус','Валидация simdutf','Валидация Nano','×','Подсчёт simdutf','Подсчёт Nano','×'],rows:R.map(r=>[r.corpus,r.validate_leader,r.validate_ours,(r.validate_ours/r.validate_leader).toFixed(2)+'×',r.count_leader,r.count_ours,(r.count_ours/r.count_leader).toFixed(2)+'×']),best:[],cortexRows:[]}};
 }
 const rows=d.rows.map(r=>r.corpus+' '+r.size);
 const series=sp?[{name:'stage1: Nano / simdjson',kind:'ours',values:d.rows.map(r=>r.stage1_ours/r.stage1_leader)},{name:'minify: Nano / simdjson',kind:'baseline',values:d.rows.map(r=>r.minify_ours/r.minify_leader)}]
  :[{name:'stage1 · Nano',kind:'ours',values:d.rows.map(r=>r.stage1_ours)},{name:'stage1 · simdjson',kind:'leader',values:d.rows.map(r=>r.stage1_leader)}];
 return {title:d.title,sub:'Проверено. '+d.verification+'.',note:d.note||'Здесь simdjson пока лидирует почти везде — честный проигрыш.',sel,
  chart:{type:'dots',rows,series,unit:sp?'×':'ГБ/с',lower:false,logX:false,ref:sp?1:null},
  table:{cols:['Корпус','stage1 simdjson','stage1 Nano','×','minify simdjson','minify Nano','×'],rows:d.rows.map((r,i)=>[rows[i],r.stage1_leader,r.stage1_ours,(r.stage1_ours/r.stage1_leader).toFixed(2)+'×',r.minify_leader,r.minify_ours,(r.minify_ours/r.minify_leader).toFixed(2)+'×']),best:[],cortexRows:[]}};
}
function viewKernels(){
 const d=dsById('superopt-v3');
 return {title:d.title,sub:d.verification+'. '+d.note,note:'Базовая линия — компилятор gcc -O3 -march=native на скалярном коде, НЕ библиотеки-лидеры. Поэтому вынесено в отдельную вкладку.',sel:[],
  chart:{type:'dots',rows:d.kernels.map(k=>k.name),series:[{name:'Cortex superopt_v3',kind:'cortex',values:d.kernels.map(k=>k.speedup)}],unit:'× к gcc',lower:false,logX:true,ref:1},
  table:{cols:['Ядро','Ускорение к gcc -O3'],rows:d.kernels.map(k=>[k.name,k.speedup+'×']),best:[],cortexRows:d.kernels.map((_,i)=>i)}};
}
function seriesTable(series,xl,lower,unit){
 const best=xl.map((_,i)=>{let b=null,bi=-1;series.forEach((s,j)=>{const v=s.values[i];if(v==null)return;if(b==null||(lower?v<b:v>b)){b=v;bi=j;}});return bi;});
 return {cols:['Реализация'].concat(xl.map(x=>x+(unit?'':''))),rows:series.map(s=>[{t:s.name,k:s.kind}].concat(s.values)),best,cortexRows:series.map((s,i)=>s.kind==='cortex'?i:-1).filter(i=>i>=0),unit};
}
function selectEl(label,opts,val,on){const s=el('select',{'aria-label':label,onchange:e=>on(e.target.value)});opts.forEach(o=>{const op=el('option',{value:o.v},o.l);if(o.v===val)op.selected=true;s.append(op);});return s;}

// ---------- charts ----------
const W=1100,H=440,M={l:64,r:210,t:20,b:46};
function scale(lo,hi,a,b,log){if(log){lo=Math.log10(lo);hi=Math.log10(hi);}return v=>{const x=log?Math.log10(v):v;return a+(x-lo)/(hi-lo||1)*(b-a);};}
function niceTicks(lo,hi,log){if(log){const t=[];for(let e=Math.floor(Math.log10(lo));e<=Math.ceil(Math.log10(hi));e++){[1,2,5].forEach(m=>{const v=m*Math.pow(10,e);if(v>=lo*0.999&&v<=hi*1.001)t.push(v);});}if(t.length<4){const a=Math.log10(lo),b=Math.log10(hi),u=[];for(let k=0;k<=5;k++)u.push(+Math.pow(10,a+(b-a)*(k+0.5)/6).toPrecision(2));return u;}return t.length>8?t.filter(v=>String(v).replace(/0|\./g,'').startsWith('1')):t;}
 const step=Math.pow(10,Math.floor(Math.log10((hi-lo)/5||1)));const s=[1,2,5,10].map(m=>m*step).find(x=>(hi-lo)/x<=6)||step*10;const t=[];for(let v=Math.ceil(lo/s)*s;v<=hi+1e-9;v+=s)t.push(+v.toFixed(10));return t;}
function lineChart(c){
 const svg=sv('svg',{viewBox:'0 0 '+W+' '+H});
 const vals=c.series.flatMap(s=>s.values).filter(v=>v!=null&&v>0);if(c.ref)vals.push(c.ref);
 let lo=Math.min(...vals),hi=Math.max(...vals);if(c.logY){lo/=1.25;hi*=1.25;}else{lo=Math.min(0,lo);hi*=1.1;}
 const y=scale(lo,hi,H-M.b,M.t,c.logY);const n=c.xLabels.length;const x=i=>M.l+(n===1?0.5:i/(n-1))*(W-M.l-M.r);
 niceTicks(lo,hi,c.logY).forEach(v=>{svg.append(sv('line',{x1:M.l,x2:W-M.r,y1:y(v),y2:y(v),class:'gridl'}));svg.append(sv('text',{x:M.l-10,y:y(v)+4,'text-anchor':'end',class:'tick'},fmt(v)));});
 c.xLabels.forEach((l,i)=>{if(c.sparseTicks&&i%4!==0&&i!==n-1)return;svg.append(sv('text',{x:x(i),y:H-M.b+20,'text-anchor':'middle',class:'tick'},l));});
 svg.append(sv('text',{x:(M.l+W-M.r)/2,y:H-6,'text-anchor':'middle',class:'axis-label'},c.xTitle+(c.logY?'  ·  шкала Y логарифмическая':'')));
 svg.append(sv('text',{x:14,y:M.t+4,class:'axis-label'},c.unit));
 if(c.ref){svg.append(sv('line',{x1:M.l,x2:W-M.r,y1:y(c.ref),y2:y(c.ref),stroke:'#8b8b93','stroke-dasharray':'4 4','stroke-width':1}));svg.append(sv('text',{x:M.l+6,y:y(c.ref)-6,class:'tick'},'= лидер (1×)'));}
 const labels=[];
 c.series.forEach((s,si)=>{const col=colorFor(s,si);const pts=s.values.map((v,i)=>v==null||v<=0?null:[x(i),y(v)]);
  let d='';let pen=false;pts.forEach(p=>{if(!p){pen=false;return;}d+=(pen?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1);pen=true;});
  const isC=s.kind==='cortex';svg.append(sv('path',{d,fill:'none',stroke:col,'stroke-width':isC?3:1.8,'stroke-linejoin':'round','stroke-linecap':'round',opacity:isC?1:.9}));
  pts.forEach(p=>{if(p)svg.append(sv('circle',{cx:p[0],cy:p[1],r:isC?4.5:3,fill:col,stroke:'#0b0b0c','stroke-width':1.5}));});
  let li=-1;pts.forEach((p,i)=>{if(p)li=i;});if(li>=0)labels.push({y:pts[li][1],x:pts[li][0],name:s.name,col,bold:isC});});
 labels.sort((a,b)=>a.y-b.y);for(let i=1;i<labels.length;i++)if(labels[i].y-labels[i-1].y<14)labels[i].y=labels[i-1].y+14;
 labels.forEach(L=>{svg.append(sv('text',{x:W-M.r+12,y:L.y+4,fill:L.col,class:'lbl','font-weight':L.bold?700:500},L.name));svg.append(sv('line',{x1:L.x+5,x2:W-M.r+8,y1:L.y,y2:L.y,stroke:L.col,'stroke-opacity':.25}));});
 const cross=sv('line',{y1:M.t,y2:H-M.b,stroke:'#3a3a42','stroke-width':1,visibility:'hidden'});svg.append(cross);
 const hit=sv('rect',{x:M.l-20,y:0,width:W-M.l-M.r+40,height:H,fill:'transparent'});svg.append(hit);
 hit.addEventListener('mousemove',ev=>{const r=svg.getBoundingClientRect();const px=(ev.clientX-r.left)/r.width*W;let i=Math.round((px-M.l)/((W-M.l-M.r)/Math.max(1,n-1)));i=Math.max(0,Math.min(n-1,i));cross.setAttribute('x1',x(i));cross.setAttribute('x2',x(i));cross.setAttribute('visibility','visible');
  const items=c.series.map((s,si)=>({n:s.name,v:s.values[i],col:colorFor(s,si)})).filter(o=>o.v!=null).sort((a,b)=>c.lower?a.v-b.v:b.v-a.v);
  tip(ev,c.xTitle+': '+c.xLabels[i],items,c.unit);});
 hit.addEventListener('mouseleave',()=>{cross.setAttribute('visibility','hidden');$('tooltip').hidden=true;});
 return svg;
}
function dotChart(c){
 const rowH=Math.max(34,Math.min(52,300/c.rows.length));const h=M.t+c.rows.length*rowH+46;const ML=230,MR=60;
 const svg=sv('svg',{viewBox:'0 0 '+W+' '+h});
 const vals=c.series.flatMap(s=>s.values).filter(v=>v!=null&&v>0);if(c.ref)vals.push(c.ref);
 let lo=Math.min(...vals),hi=Math.max(...vals);if(c.logX){lo/=1.3;hi*=1.3;}else{lo=0;hi*=1.12;}
 const x=scale(lo,hi,ML,W-MR,c.logX);
 niceTicks(lo,hi,c.logX).forEach(v=>{svg.append(sv('line',{x1:x(v),x2:x(v),y1:M.t,y2:h-40,class:'gridl'}));svg.append(sv('text',{x:x(v),y:h-22,'text-anchor':'middle',class:'tick'},fmt(v)));});
 svg.append(sv('text',{x:(ML+W-MR)/2,y:h-4,'text-anchor':'middle',class:'axis-label'},c.unit+(c.logX?'  ·  логарифмическая шкала':'')));
 if(c.ref){svg.append(sv('line',{x1:x(c.ref),x2:x(c.ref),y1:M.t,y2:h-40,stroke:'#8b8b93','stroke-dasharray':'4 4'}));}
 c.rows.forEach((r,ri)=>{const cy=M.t+ri*rowH+rowH/2;svg.append(sv('text',{x:ML-14,y:cy+4,'text-anchor':'end',fill:'#ededee','font-size':13},r));
  const vs=c.series.map(s=>s.values[ri]).filter(v=>v!=null);if(vs.length>1)svg.append(sv('line',{x1:x(Math.min(...vs)),x2:x(Math.max(...vs)),y1:cy,y2:cy,stroke:'#2a2a30','stroke-width':4,'stroke-linecap':'round'}));
  c.series.forEach((s,si)=>{const v=s.values[ri];if(v==null)return;const col=colorFor(s,si);const isC=s.kind==='cortex'||s.kind==='ours';
   const dot=sv('circle',{cx:x(v),cy,r:isC?7:5.5,fill:col,stroke:'#0b0b0c','stroke-width':2});svg.append(dot);
   if(c.series.length===1||isC)svg.append(sv('text',{x:x(v)+12,y:cy+4,fill:col,'font-size':12,'font-weight':600},fmt(v)+(c.unit.startsWith('×')?'×':'')));
   dot.addEventListener('mousemove',ev=>tip(ev,r,c.series.map((S,j)=>({n:S.name,v:S.values[ri],col:colorFor(S,j)})).filter(o=>o.v!=null),c.unit));dot.addEventListener('mouseleave',()=>{$('tooltip').hidden=true;});});});
 const wrap=document.createElement('div');
 if(c.series.length>1){const lg=el('div',{class:'note',style:'display:flex;gap:18px;flex-wrap:wrap;margin:0 0 6px'});c.series.forEach((s,i)=>lg.append(el('span',{},el('span',{class:'sw',style:'display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:6px;background:'+colorFor(s,i)}),s.name)));wrap.append(lg);}
 wrap.append(svg);return wrap;
}
function tip(ev,head,items,unit){const t=$('tooltip');t.innerHTML='';t.append(el('div',{class:'tt-h'},head));items.forEach(o=>t.append(el('div',{class:'tt-r'},el('span',{},el('span',{class:'sw',style:'background:'+o.col}),o.n),el('b',{},fmt(o.v)+' '+unit))));t.hidden=false;
 const card=t.parentElement.getBoundingClientRect();let lx=ev.clientX-card.left+16,ly=ev.clientY-card.top+16;if(lx+260>card.width)lx-=290;t.style.left=lx+'px';t.style.top=ly+'px';}

// ---------- table ----------
function renderTable(tb){
 const T=$('table');T.innerHTML='';const tr=el('tr');
 tb.cols.forEach((c,i)=>tr.append(el('th',{onclick:()=>{state.sortDir=state.sortCol===i?-state.sortDir:1;state.sortCol=i;renderTable(tb);}},c+(state.sortCol===i?(state.sortDir>0?' ↑':' ↓'):''))));
 T.append(el('thead',{},tr));
 let rows=tb.rows.map((r,i)=>({r,i}));
 if(state.sortCol!=null&&state.sortCol<tb.cols.length){const k=state.sortCol;const val=c=>c==null?null:typeof c==='object'?c.t:typeof c==='string'&&/^[+\d.]+[×%]?$/.test(c)?parseFloat(c):c;
  rows.sort((a,b)=>{const A=val(a.r[k]),B=val(b.r[k]);if(A==null)return 1;if(B==null)return -1;return (A>B?1:A<B?-1:0)*state.sortDir;});}
 const body=el('tbody');
 rows.forEach(({r,i})=>{const row=el('tr',{class:tb.cortexRows.includes(i)?'cortex':''});r.forEach((c,j)=>{let td;
  if(c&&typeof c==='object'){td=el('td',{},c.t,el('span',{class:'kind'},KIND_RU[c.k]||''));}else td=el('td',{},typeof c==='number'?fmt(c):(c==null?'—':c));
  if(tb.best&&j>0&&tb.best[j-1]===i)td.className='best';row.append(td);});body.append(row);});
 T.append(body);$('tableSub').textContent=(tb.unit?'Единицы: '+tb.unit+' · ':'')+'Клик по заголовку — сортировка · лучший в столбце выделен';
}

// ---------- shell ----------
function pills(){
 const cp=$('catPills');cp.innerHTML='';CATS.forEach(c=>cp.append(el('button',{class:'pill'+(state.cat===c.id?' on':''),onclick:()=>{state.cat=c.id;state.metric=METRICS[c.id][0].id;state.ds=null;state.sortCol=null;state.size=0;render();}},c.label)));
 const mp=$('metricPills');mp.innerHTML='';METRICS[state.cat].forEach(m=>mp.append(el('button',{class:'pill'+(state.metric===m.id?' on':''),onclick:()=>{state.metric=m.id;state.sortCol=null;render();}},m.label)));
}
function render(){
 if(!state.metric)state.metric=METRICS[state.cat][0].id;
 pills();
 const v=state.cat==='sort'?viewSort():state.cat==='sssp'?viewSssp():state.cat==='simdprod'?viewSimd():viewKernels();
 $('chartTitle').textContent=v.title;$('chartSub').textContent=v.sub;$('chartNote').textContent=v.note||'';
 const s=$('selectors');s.innerHTML='';v.sel.forEach(x=>s.append(x));
 const ch=$('chart');ch.innerHTML='';ch.append(v.chart.type==='line'?lineChart(v.chart):dotChart(v.chart));
 renderTable(v.table);
}
function info(){
 const dl=(id,o,lab)=>{const d=$(id);Object.keys(o).forEach(k=>{d.append(el('dt',{},lab[k]||k),el('dd',{},o[k]));});};
 dl('hw',DATA.hardware,{cpu:'Процессор',cores:'Ядра',cache:'Кэши',isa:'Наборы инструкций',ram:'Память',memcpy:'memcpy'});
 dl('tc',DATA.toolchain,{cxx:'C++',clang:'C++ (clang)',rust:'Rust',libs:'Библиотеки (git HEAD / версии)'});
 dl('ver',DATA.verification,{sortRef:'Сортировка (справочный)',ssspRef:'SSSP (справочный)',stage51a:'Stage 51A (PR #31)',superopt:'superopt_v3 (PR #30)',alphadev:'AlphaDev sort3–8 (спринт)',sort256:'N=256 colnet (спринт)',sprint10mjson:'Спринт 10M+JSON',sota1211:'SOTA-спринт 2026-12-11'});
 const p=$('pending');DATA.pending.forEach(x=>p.append(el('li',{},x.expects+' — '+x.plugAs)));
 const b=$('badges');[['0 ошибок','/ 800k+ массивов (Stage 51A)'],['0 расхождений','/ 208k вершин SSSP'],['0 FAIL','/ 504 справочных замера'],['0 ошибок','/ все N! перестановок AlphaDev N=3..8'],['AVX-512','Xeon Emerald Rapids']].forEach(([a,c])=>b.append(el('span',{class:'badge'},el('b',{},a),' '+c)));
 $('gen').textContent=DATA.generatedAt.replace('T',' ').slice(0,16)+' МСК';
}
fetch('data/benchmarks.json').then(r=>r.json()).then(d=>{DATA=d;info();render();}).catch(e=>{document.querySelector('.wrap').append(el('p',{class:'note'},'Не удалось загрузить data/benchmarks.json: '+e+'. Запустите локальный сервер: python3 -m http.server'));});
})();
