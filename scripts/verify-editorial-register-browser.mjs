// Actual checked-out app and its canonical renderer, localhost only.
// Fixed illustrative fixture; never queries a deployed API or writes data.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {spawn,execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const out=path.join(root,'artifacts/editorial-local-visual');
fs.mkdirSync(out,{recursive:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const domains=['governance','military','science','technology','commerce','culture','religion','exploration'];
const names=[['나르메르','Narmer',-3150,-3125,0,'고대 이집트'],['임호텝','Imhotep',-2667,-2648,3,'고대 이집트'],['엔헤두안나','Enheduanna',-2285,-2250,5,'아카드 제국'],['함무라비','Hammurabi',-1792,-1750,0,'고바빌로니아 제국'],['헤로도토스','Herodotus',-450,-425,5,'그리스'],['아르키메데스','Archimedes',-260,-212,2,'시라쿠사'],['이순신','Yi Sun-sin',1592,1598,1,'조선'],['윌리엄 셰익스피어','William Shakespeare',1590,1613,5,'잉글랜드 왕국'],['갈릴레오 갈릴레이','Galileo Galilei',1592,1642,2,'토스카나 대공국'],['마르코 폴로','Marco Polo',1271,1295,7,'베네치아 공화국'],['아담 스미스','Adam Smith',1759,1776,4,'그레이트브리튼 왕국'],['마르틴 루터','Martin Luther',1517,1546,6,'신성 로마 제국']];
const uid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const bound=year=>({year,month:null,day:null,granularity:'year',certainty:year<0?'approximate':'exact',calendar:'unspecified_historical'});
const facet=(id,display_name,code)=>({id:uid(id),display_name,preferred_name_ko:display_name,canonical_name_en:display_name,code});
const persons=names.map(([ko,en,start,end,d,p],i)=>{
 const makeActivity=(k,a,b)=>({id:uid(100+i*5+k),polity:facet(500+i,p),relation:facet(700,'소속','affiliated_with'),role:facet(710+d,['통치자','지휘관','학자','기술자','경제 사상가','저술가','종교인','탐험가'][d]),period_basis:facet(730,'주요 활동','activity'),start:bound(a),end:bound(b),confidence:'likely',chronology_status:'reviewed',source_count:1});
 const acts=i===6?[makeActivity(0,start,1593),makeActivity(1,1593,end)]:[makeActivity(0,start,end)];
 return {id:uid(i+1),person_type:'historical',historicity:'historical',representative_domain:domains[d],display_name:ko,preferred_name_ko:ko,canonical_name_en:en,names:[{locale:'ko',name:ko,is_preferred:true}],descriptions:[],activity_count:acts.length,first_activity_year:start,last_activity_year:end,activity_summaries:acts,timeline_disposition:{disposition:'timeline'}};
});
// Illustrative fixture geography only; the production index is never modified.
const fixtureRegions=['africa','africa','west-asia','west-asia','europe','europe','east-asia','europe','europe','europe','europe','europe'];
const fixtureSubregions=['nile-valley','nile-valley','mesopotamia','mesopotamia','balkans','italy','korean-peninsula','britain-ireland','italy','italy','britain-ireland','central-europe'];
const fixtureSpatialIndex={schema:'atlas-polity-spatial-index/v2',polity_geography:Object.fromEntries(fixtureRegions.map((region,i)=>[uid(500+i),region])),polity_subregions:Object.fromEntries(fixtureSubregions.map((region,i)=>[uid(500+i),region])),place_function_records:[],review_queue:[]};
// Polity API fixture uses the same illustrative Person/Activity identities.
const fixturePolities=persons.map((p,i)=>({id:uid(500+i),display_name:names[i][5],preferred_name_ko:names[i][5],canonical_name_en:i===6?'Joseon':names[i][5],canonical_key:'local-fixture-'+i,polity_type:'state',historicity:'historical',names:[{name:names[i][5],locale:'ko',is_preferred:true}],first_activity_year:p.first_activity_year,last_activity_year:p.last_activity_year,activity_count:p.activity_count,person_count:1,unresolved_activity_count:0,has_ongoing_activity:false,activities:p.activity_summaries.map(a=>({id:a.id,person_id:p.id,person_display_name:p.display_name,activity_start:a.start.year,activity_end:a.end.year,role_name:a.role.display_name,relation_code:a.relation.code,period_basis:a.period_basis.code,polity_designation_name_ko:names[i][5]})),governance_periods:[],direct_sources:[]}));
const json=(res,obj,status=200)=>{res.writeHead(status,{'content-type':'application/json'});res.end(JSON.stringify(obj));};
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost');
 if(u.pathname==='/atlas-polity-spatial-index.json')return json(res,fixtureSpatialIndex);
 if(u.pathname==='/api/atlas-polity-read'){
  if(u.searchParams.has('polity_id')){const polity=fixturePolities.find(p=>p.id===u.searchParams.get('polity_id'));return json(res,{ok:!!polity,mode:'detail',polity},polity?200:404);}
  return json(res,{ok:true,mode:'list',source:'local-visual-fixture',polities:fixturePolities,summary:{total_polities:12,linked_polities:12,orphan_polities:0,activity_count:13,unique_linked_persons:12,ongoing_polities:0},navigation_collections:[]});
 }
 if(u.pathname==='/api/atlas-person-read'){
  if(u.searchParams.has('person_id')){const person=persons.find(p=>p.id===u.searchParams.get('person_id'));return json(res,{ok:!!person,mode:'detail',person:person?{...person,activities:person.activity_summaries,sources:[],descriptions:[{locale:'ko',content:'화면 검증을 위한 예시 설명입니다. 실제 등록 데이터가 아닙니다.'}]}:null},person?200:404);}
  return json(res,{ok:true,mode:'list',projection:'compact-facets-v1',schema:'atlas-person-read/v1',source:'local-visual-fixture',persons,summary:{total:persons.length}});
 }
 if(u.pathname==='/api/atlas-person-domain')return json(res,{ok:true,marker:'ATLAS_PERSON_REPRESENTATIVE_DOMAIN_V2',schema:'atlas-person-domain/v2',rows:persons.map(p=>({person_id:p.id,representative_domain:p.representative_domain}))});
 if(u.pathname.startsWith('/api/'))return json(res,{ok:false,code:'LOCAL_FIXTURE_UNAVAILABLE'},404);
 const f=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':decodeURIComponent(u.pathname)));
 if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end();}
 const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.json':'application/json'};
 res.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res);
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const bin=process.env.CHROME_BIN||execFileSync('sh',['-c','command -v google-chrome-stable || command -v google-chrome || command -v chromium || command -v chromium-browser'],{encoding:'utf8'}).trim();
const profile=fs.mkdtempSync('/tmp/atlas-editorial-chrome-');
// Use the same explicit CDP endpoint strategy as the established visual verifier.
const reservation=http.createServer();
await new Promise(r=>reservation.listen(0,'127.0.0.1',r));
const port=reservation.address().port;
await new Promise(r=>reservation.close(r));
const log=fs.openSync(path.join(out,'chrome-startup.log'),'w');
const chrome=spawn(bin,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--disable-background-networking','--no-first-run','--no-default-browser-check','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','--remote-debugging-address=127.0.0.1','--remote-debugging-port='+port,'--user-data-dir='+profile,'about:blank'],{stdio:['ignore',log,log]});
let startupError=null;
chrome.on('error',error=>{startupError=error;});
let ws;const evidence=[];
try{
 let tabs;
 const startupDeadline=Date.now()+90000;
 let lastConnectionError="";
 while(Date.now()<startupDeadline){
  if(startupError||chrome.exitCode!==null)break;
  try{
   const response=await fetch('http://127.0.0.1:'+port+'/json/list',{signal:AbortSignal.timeout(3000)});
   if(response.ok){
    const list=await response.json();
    if(list.some(t=>t.type==='page')){tabs=list;break;}
    const created=await fetch('http://127.0.0.1:'+port+'/json/new?about:blank',{method:'PUT',signal:AbortSignal.timeout(3000)});
    if(created.ok){tabs=[await created.json()];break;}
   }
   lastConnectionError='HTTP '+response.status;
  }catch(error){lastConnectionError=String(error);}
  await sleep(300);
 }
 if(!tabs)console.error('CDP connection:',lastConnectionError);
 if(!tabs){console.error(fs.readFileSync(path.join(out,'chrome-startup.log'),'utf8').slice(-6000));throw Error('Chrome startup failed: '+(startupError?.message||chrome.exitCode||'CDP timeout'));}

 ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);
 await new Promise((r,j)=>{ws.addEventListener('open',r,{once:true});ws.addEventListener('error',j,{once:true});});
 let id=0;const pending=new Map();
 ws.addEventListener('message',e=>{const msg=JSON.parse(e.data);const p=pending.get(msg.id);if(p){pending.delete(msg.id);msg.error?p.reject(Error(msg.error.message)):p.resolve(msg.result);}});
 const call=(method,params={})=>new Promise((resolve,reject)=>{const key=++id;pending.set(key,{resolve,reject});ws.send(JSON.stringify({id:key,method,params}));});
 const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error((r.exceptionDetails.exception?.description||r.exceptionDetails.text)+"\nExpression: "+expression.slice(0,240));return r.result.value;};
 const wait=async expression=>{for(let i=0;i<150;i++){try{if(await ev(expression))return;}catch{}await sleep(200);}throw Error('Timeout: '+expression);};
 await call('Page.enable');
 for(const width of [1600,1440,1240,1101,1100,768,412,390,360]){
  const height=width===360?780:width===390?844:width===412?915:1000;
  await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<=412});
  await call('Page.navigate',{url:'about:blank'});
  await call('Page.navigate',{url:origin+'/'});
  await wait('document.querySelectorAll(".person-register-entry[data-person-id]").length === 12');
  await wait('!!document.querySelector("#personMainSearch")');
  await sleep(400);
  const measured=await ev('(()=>{const s=document.querySelector(".sidebar"),a=document.querySelector(".main-area"),r=[...document.querySelectorAll(".person-register-entry[data-person-id]")],n=document.querySelector(".person-era-navigator"),b=x=>{const q=x.getBoundingClientRect();return {x:q.x,y:q.y,w:q.width,h:q.height,right:q.right,bottom:q.bottom}};return {width:innerWidth,clientWidth:document.documentElement.clientWidth,documentWidth:document.documentElement.scrollWidth,sidebar:b(s),main:b(a),navigator:b(n),rows:r.length,visible:r.filter(x=>b(x).y>=b(n).bottom&&b(x).bottom<=innerHeight).length,overflow:r.filter(x=>b(x).right>innerWidth+2).length,brand:document.title,display:getComputedStyle(s).display}})()');
  evidence.push({width,measured});
  const identity=await ev('(()=>{const marks=[...document.querySelectorAll(".atlas-o-shell-signet")];return marks.map(m=>{const s=getComputedStyle(m),p=getComputedStyle(m,"::before"),t=getComputedStyle(m.querySelector("span"));return {w:parseFloat(s.width),h:parseFloat(s.height),vector:p.backgroundImage.includes("atlas-identity-seal.svg"),fallbackOpacity:Number(t.opacity),ariaHidden:m.getAttribute("aria-hidden")}})})()');
  assert.equal(identity.length,2);
  assert.ok(await ev('new Promise(resolve=>{const i=new Image();i.onload=()=>resolve(i.naturalWidth>0);i.onerror=()=>resolve(false);i.src="/assets/ui-ornaments/atlas-identity-seal.svg";})'),"Packaged brand vector failed to load");
  assert.ok(identity.every(m=>m.vector&&m.fallbackOpacity===0&&m.ariaHidden==="true"&&m.w===34&&m.h===34),"Identity geometry "+JSON.stringify(identity));
  evidence.push({width,identity});
  const typography=await ev('(()=>{const n=document.querySelector(".person-monumental-register .person-table-identity > strong"),d=document.querySelector(".person-monumental-register .person-register-range, .person-monumental-register .person-table-range"),h=document.querySelector(".topbar h1");return {nameKerning:getComputedStyle(n).fontKerning,dateNumerals:getComputedStyle(d).fontVariantNumeric,headingKerning:getComputedStyle(h).fontKerning}})()');
  assert.ok(typography.nameKerning==="normal"&&typography.headingKerning==="normal"&&typography.dateNumerals.includes("tabular-nums"),"Editorial type roles "+JSON.stringify(typography));
  evidence.push({width,typography});
  const material=await ev('(()=>{const r=document.documentElement,nav=document.querySelector(".sidebar .nav-item:not(.active)"),rail=document.querySelector(".person-monumental-register > .person-table-head");const probe=document.createElement("span");document.body.append(probe);const rgb=t=>{probe.style.color="var("+t+")";return getComputedStyle(probe).color};const x={nav:getComputedStyle(nav).color,expectedNav:rgb("--atlas-text-secondary"),register:getComputedStyle(rail).backgroundColor,expectedRegister:rgb("--atlas-canvas-deep")};probe.remove();return x})()');
  assert.equal(material.nav,material.expectedNav,"Neutral nav ink "+width);
  assert.equal(material.register,material.expectedRegister,"Register depth "+width);
  evidence.push({width,material});
  if(width>760){
    const engraving=await ev('(()=>{const band=document.querySelector(".person-monumental-register .person-era-band, .person-monumental-register .person-register-era-band"),p=getComputedStyle(band,"::after");return {width:parseFloat(p.width),pointerEvents:p.pointerEvents,ticks:p.backgroundImage.includes("repeating-linear-gradient")}})()');
    assert.ok(engraving.width===5&&engraving.pointerEvents==="none"&&engraving.ticks,"Decorative era engraving "+JSON.stringify(engraving));
    evidence.push({width,engraving});
  }
  if(width>760&&width<=1100){
    const columns=await ev('(()=>{const h=document.querySelector(".person-monumental-register > .person-table-head"),r=document.querySelector(".person-register-entry"),c=h.querySelector(".person-table-col-count"),split=e=>getComputedStyle(e).gridTemplateColumns.split(" ").map(parseFloat);return {header:split(h),row:split(r),countWidth:c.getBoundingClientRect().width,countWhitespace:getComputedStyle(c).whiteSpace}})()');
    assert.equal(columns.header.length,4,"Compact table header track count");
    assert.equal(columns.row.length,3,"Compact register track count");
    assert.ok(columns.header.slice(1).every((v,i)=>Math.abs(v-columns.row[i])<=2),"Header and row misalignment "+JSON.stringify(columns));
    assert.ok(columns.countWidth>=55&&columns.countWhitespace==="nowrap","Count heading does not fit "+JSON.stringify(columns));
    evidence.push({width,columns});
  }
  if(width===390){
    const inset=await ev('(()=>{const v=document.querySelector("#personDomainRoot .person-main-view"),r=document.querySelector(".person-register-entry"),b=r.getBoundingClientRect(),c=getComputedStyle(v);return {left:b.left,right:document.documentElement.clientWidth-b.right,padding:parseFloat(c.paddingLeft),rowHeight:b.height}})()');
    assert.ok(inset.padding>=5&&inset.left>=9&&inset.right>=9,"Mobile reading inset "+JSON.stringify(inset));
    evidence.push({width,inset});
  }
  console.log('LOCAL_EDITORIAL_MEASUREMENT', JSON.stringify({width,measured}));
  const snap=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
  fs.writeFileSync(path.join(out,'register-'+width+'.png'),Buffer.from(snap.data,'base64'));
  assert.equal(measured.rows,12);
  assert.ok(measured.documentWidth<=width+2,'Document horizontal overflow '+width);
  assert.equal(measured.overflow,0,'Row overflow '+width);
  assert.ok(measured.visible>=1,'No fully visible person row '+width);
  const railColors=await ev('[".person-era-jump-list",".person-domain-filter-list"].map(s=>getComputedStyle(document.querySelector(s)).scrollbarColor)');
  assert.ok(railColors.every(c=>c.includes("rgb(113, 133, 139)")),'Native rail scrollbar does not use editorial palette '+width);
  if(width>760&&width<1240){
   const chapters=await ev('Array.from(document.querySelectorAll(".person-monumental-register .person-era-band > span")).filter(x=>x.textContent.trim().length<=4).map(x=>({text:x.textContent.trim(),height:x.getBoundingClientRect().height,line:parseFloat(getComputedStyle(x).lineHeight),width:x.getBoundingClientRect().width,scrollWidth:x.scrollWidth}))');
   assert.ok(chapters.length>0,'Missing era chapter labels');
   for(const chapter of chapters)assert.ok(chapter.height<=chapter.line+2&&chapter.scrollWidth<=chapter.width+2,'Wrapped or clipped chapter '+width+' '+JSON.stringify(chapter));
  }
  if(width>=1240){assert.ok(Math.abs(measured.sidebar.w-measured.clientWidth)<=2,'Wide masthead did not span viewport');assert.ok(measured.main.y>=measured.sidebar.bottom-1,'Main content overlaps masthead');assert.ok(measured.sidebar.h<=96,'Wide masthead wraps or consumes excessive height '+width);}
  if(width<=412){
   assert.ok(await ev('getComputedStyle(document.querySelector(".person-era-polity-filter")).display==="none"'));
   await ev('document.querySelector(".person-era-filter-toggle").click()');
   assert.ok(await ev('document.querySelector(".person-era-filter-toggle").getAttribute("aria-expanded")==="true" && getComputedStyle(document.querySelector(".person-era-polity-filter")).display!=="none"'));
   const expanded=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
   fs.writeFileSync(path.join(out,'register-'+width+'-filters.png'),Buffer.from(expanded.data,'base64'));
   const polityValue=await ev('Array.from(document.querySelector(".person-era-polity-filter").options).find(o=>o.textContent.includes("조선"))?.value');
   assert.ok(polityValue,'Expected fixture polity option');
   await ev('(()=>{const s=document.querySelector(".person-era-polity-filter");s.value='+JSON.stringify(polityValue)+';s.dispatchEvent(new Event("change",{bubbles:true}));})()');
   await wait('document.querySelectorAll(".person-register-entry[data-person-id]").length===1');
   await wait('document.querySelector(".person-era-filter-toggle").textContent==="필터 1"');
   await ev('document.querySelector(".person-era-filter-toggle").click()');
   assert.ok(await ev('getComputedStyle(document.querySelector(".person-era-polity-filter")).display==="none"'));
   assert.ok(await ev('document.querySelector(".person-era-filter-toggle").getAttribute("aria-label").includes("적용 중 1개")'));
   await ev('document.querySelector(".person-era-filter-toggle").click()');
   assert.equal(await ev('document.querySelector(".person-era-polity-filter").value'),polityValue);
   await ev('(()=>{const s=document.querySelector(".person-era-polity-filter");s.value="";s.dispatchEvent(new Event("change",{bubbles:true}));})()');
   await wait('document.querySelectorAll(".person-register-entry[data-person-id]").length===12');
   await ev('document.querySelector(".person-era-filter-toggle").click()');
  } else {
   assert.ok(await ev('getComputedStyle(document.querySelector(".person-era-filter-toggle")).display==="none" && getComputedStyle(document.querySelector(".person-era-polity-filter")).display!=="none"'));
  }
  await ev('(()=>{const s=document.querySelector("#personMainSearch");s.value="이순신";s.dispatchEvent(new Event("input",{bubbles:true}));})()');
  await wait('document.querySelectorAll(".person-register-entry[data-person-id]").length===1');
  assert.ok(await ev('document.querySelector(".person-register-entry").textContent.includes("이순신")'));
  // Exercise the existing list -> selected Person route, not a recreated DOM.
  if(width===1440||width<=412){
   await ev('document.querySelector(".person-register-entry[data-person-id]").click()');
   await wait('document.querySelector("#personMainDetail:not([hidden]) .person-chronicle-identity h2")?.textContent==="이순신" && document.querySelectorAll("#personMainDetail .person-chronicle-activity").length===2');
   await wait('!!document.querySelector("#personMainDetail > .person-detail-overlay-close")');
   const detail=await ev('(()=>{const d=document.querySelector("#personMainDetail"),a=d.querySelector(".person-activity-actions"),w=a.querySelector(".person-activity-world-link"),c=d.querySelector(".person-detail-overlay-close"),h=d.querySelector(".person-chronicle-section h3");return {width:d.clientWidth,scrollWidth:d.scrollWidth,opacity:getComputedStyle(a).opacity,actionHeight:w.getBoundingClientRect().height,closeHeight:c.getBoundingClientRect().height,sectionSize:parseFloat(getComputedStyle(h).fontSize),activities:d.querySelectorAll(".person-chronicle-activity").length}})()');
   assert.equal(detail.activities,2);
   assert.ok(detail.scrollWidth<=detail.width+2,'Chronicle horizontal overflow '+width+' '+JSON.stringify(detail));
   assert.equal(detail.opacity,"1",'Exploration action faded');
   assert.ok(detail.actionHeight>=44&&detail.closeHeight>=44,'Chronicle control target below 44px '+width);
   assert.ok(detail.sectionSize>=16,'Chronicle section heading too small');
   evidence.push({width,detail});
   const hero=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
   fs.writeFileSync(path.join(out,'detail-'+width+'.png'),Buffer.from(hero.data,'base64'));
   await ev('document.querySelector("#personMainDetail .person-chronicle-activities").scrollIntoView({block:"start",behavior:"instant"})');
   await sleep(200);
   const timeline=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
   fs.writeFileSync(path.join(out,'detail-activities-'+width+'.png'),Buffer.from(timeline.data,'base64'));
   await ev('document.querySelector("#personMainDetail > .person-detail-overlay-close").click()');
   await wait('document.querySelector("#personMainDetail").hidden');
   // Reopen the actual selected record and use its existing exploration route.
   await ev('document.querySelector(".person-register-entry[data-person-id]").click()');
   await wait('!!document.querySelector("#personMainDetail:not([hidden]) [data-person-open-spacetime]")');
   await ev('document.querySelector("#personMainDetail [data-person-open-spacetime]").click()');
   await wait('!!document.querySelector(".spacetime-frame[data-spacetime-visual=chronology-v6]") && document.querySelector("[data-spacetime-inspector-name]")?.textContent==="이순신"');
   await wait('!!document.querySelector(".spacetime-track-rail.is-selected")');
   const world=await ev('(()=>{const f=document.querySelector(".spacetime-frame"),s=f.querySelector(".spacetime-scroll"),r=f.querySelector(".spacetime-track-rail.is-selected"),b=document.querySelector("#spacetimeCameraZoomIn"),l=document.querySelector(".spacetime-precision-legend"),g=f.querySelector(".spacetime-era-boundary");return {zoom:Number(f.dataset.spacetimeZoom),selected:r.dataset.spacetimePerson,scrollWidth:s.scrollWidth,viewport:s.clientWidth,bodyWidth:document.documentElement.scrollWidth,legend:getComputedStyle(l).display,zoomHeight:b.getBoundingClientRect().height,eraGradient:getComputedStyle(g).backgroundImage,selectedRail:getComputedStyle(r).backgroundColor}})()');
   assert.equal(world.selected,uid(7));
   assert.ok(world.scrollWidth>=world.viewport&&world.bodyWidth<=width+2,'Spacetime page overflow '+width);
   assert.notEqual(world.legend,"none",'Precision disclosure unavailable');
   if(width<=412){
    assert.ok(world.zoomHeight>=44,'Mobile zoom control target');
    const responsive=await ev('(()=>{const m=document.querySelector("#personSpacetimeMount"),s=m.querySelector(".spacetime-scroll"),p=m.querySelector(".spacetime-meanwhile"),n=m.querySelector(".spacetime-panel-links");return {canvasHeight:s.clientHeight,viewportHeight:innerHeight,canvasBeforePanel:!!(s.compareDocumentPosition(p)&Node.DOCUMENT_POSITION_FOLLOWING),canvasCount:m.querySelectorAll(".spacetime-scroll").length,inspectorCount:m.querySelectorAll(".spacetime-sticky-inspector").length,targets:[...n.querySelectorAll("button")].map(b=>b.getBoundingClientRect().height)}})()');
    assert.ok(responsive.canvasHeight>=responsive.viewportHeight*.65,'Canvas must use most of the mobile height');
    assert.ok(responsive.canvasBeforePanel && responsive.canvasCount===1 && responsive.inspectorCount===1,'One shared canvas before secondary panels');
    assert.ok(responsive.targets.length===4 && responsive.targets.every(h=>h>=44),'Panel shortcuts have touch targets');
    await ev('document.querySelector("[data-spacetime-panel-target=inspector]").click()');
    assert.ok(await ev('document.activeElement.classList.contains("spacetime-sticky-inspector")'),'Inspector shortcut reaches existing panel');
    await ev('document.querySelector("[data-spacetime-panel-target=canvas]").click()');
    assert.ok(await ev('document.activeElement.classList.contains("spacetime-scroll")'),'Return reaches same canvas');
   }
   const reading=await ev('(()=>{const m=document.querySelector("#personSpacetimeMount"),labels=[...m.querySelectorAll(".spacetime-track-label")],over=m.querySelector("#spacetimeNameOverflow"),mini=m.querySelector("#spacetimeMinimapPanel");return {labels:labels.map(l=>({size:parseFloat(getComputedStyle(l).fontSize),height:l.getBoundingClientRect().height,width:l.clientWidth,scroll:l.scrollWidth})),overflowOrder:Number(getComputedStyle(over).order),miniOrder:Number(getComputedStyle(mini).order),overflowSummary:getComputedStyle(over.querySelector("summary")).minHeight}})()');
   assert.ok(reading.labels.length>0 && reading.labels.every(l=>l.size>=14&&l.height>=21&&l.scroll<=l.width+1),'Full readable label geometry '+width+' '+JSON.stringify(reading));
   if(width<=412)assert.ok(reading.overflowOrder<reading.miniOrder&&parseFloat(reading.overflowSummary)>=44,'Dense names must precede minimap');
   const geographicNameProbe='(()=>{const c=document.querySelector(".spacetime-canvas"),x=c.getBoundingClientRect().left;return [...c.querySelectorAll(".spacetime-track-label")].map(l=>{const r=l.getBoundingClientRect(),center=(r.left+r.right)/2-x;return {name:l.textContent,center,left:Number(l.dataset.spacetimeHomeLeft),right:Number(l.dataset.spacetimeHomeRight)}})})()';
   const verifyGeographicNames=async()=>{const labels=await ev(geographicNameProbe);assert.ok(labels.every(l=>Number.isFinite(l.left)&&Number.isFinite(l.right)&&l.center>=l.left-1&&l.center<=l.right+1),"Visible name must be centered in its actual home band "+width+" "+JSON.stringify(labels));};
   await verifyGeographicNames();
   const captionProbe='(()=>{const m=document.querySelector("#personSpacetimeMount"),names=[...m.querySelectorAll(".spacetime-track-label")],polities=[...m.querySelectorAll(".spacetime-activity-glyph")],overlap=(a,b)=>{const x=a.getBoundingClientRect(),y=b.getBoundingClientRect();return x.left<y.right&&x.right>y.left&&x.top<y.bottom&&x.bottom>y.top};return {cross:polities.reduce((n,p)=>n+names.filter(a=>overlap(a,p)).length,0),within:polities.reduce((n,p,i)=>n+polities.slice(i+1).filter(q=>overlap(p,q)).length,0),clipped:polities.filter(p=>{const q=p.querySelector("span");return q&&q.scrollWidth>q.clientWidth+1}).length}})()';
   const coverageProbe='(()=>{const m=document.querySelector("#personSpacetimeMount"),s=m.querySelector(".spacetime-scroll"),c=s.querySelector(".spacetime-canvas"),a=s.getBoundingClientRect(),left=a.left+c.offsetLeft,top=a.top+c.offsetTop,right=a.left+s.clientWidth,bottom=a.top+s.clientHeight,rails=[...c.querySelectorAll(".spacetime-track-rail")].filter(r=>{const q=r.getBoundingClientRect();return Math.min(q.right,right)-Math.max(q.left,left)>.5&&Math.min(q.bottom,bottom)-Math.max(q.top,top)>.5}),expected=[...new Set(rails.map(r=>r.dataset.spacetimePolityKey))].sort(),rows=[...m.querySelectorAll("[data-spacetime-index-polity]")].map(r=>r.dataset.spacetimeIndexPolity).sort(),captions=[...m.querySelectorAll(".spacetime-activity-glyph")].map(r=>r.dataset.spacetimePolityKey);return {expected,rows,captions,count:Number(m.querySelector("#spacetimeViewportPolityCount").textContent),missing:Number(m.querySelector("#spacetimeViewportPolityUnlabelled").textContent)}})()';
   const verifyCoverage=async()=>{const a=await ev(coverageProbe);assert.deepEqual([...new Set([...a.rows,...a.captions])].sort(),a.expected,"Every visible rail polity on chart or in its fallback "+width);assert.equal(a.count,a.expected.length);assert.equal(new Set(a.captions).size,a.captions.length,"No duplicate polity captions");assert.ok(a.captions.every(k=>!a.rows.includes(k)));assert.equal(a.missing,a.rows.length);};
   await verifyCoverage();
   if(width===390){
    const original=await ev('(()=>{const m=document.querySelector("#personSpacetimeMount"),s=m.querySelector(".spacetime-scroll");return {height:s.clientHeight,zoom:m.querySelector(".spacetime-frame").dataset.spacetimeZoom,person:m.querySelector(".spacetime-track-rail.is-selected")?.dataset.spacetimePerson}})()');
    await ev('document.querySelector("#spacetimeFocusMode").click()');
    await wait('document.querySelector("#personSpacetimeMount").dataset.spacetimeFocus==="true"');
    const focused=await ev('(()=>{const m=document.querySelector("#personSpacetimeMount"),s=m.querySelector(".spacetime-scroll");return {height:s.clientHeight,zoom:m.querySelector(".spacetime-frame").dataset.spacetimeZoom,person:m.querySelector(".spacetime-track-rail.is-selected")?.dataset.spacetimePerson,count:m.querySelectorAll(".spacetime-scroll").length}})()');
    assert.ok(focused.height>=original.height&&focused.zoom===original.zoom&&focused.person===original.person&&focused.count===1,"Focus mode preserves common chart and selection");
    await ev('document.querySelector("#spacetimeFocusMode").click()');
    await wait('document.querySelector("#personSpacetimeMount").dataset.spacetimeFocus==="false"');
    const before=await ev('(()=>{const o=document.querySelector("#spacetimeCameraZoomValue");o.scrollIntoView({block:"center"});const r=o.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,zoom:Number(document.querySelector(".spacetime-frame").dataset.spacetimeZoom)}})()');
    await call('Input.dispatchMouseEvent',{type:'mousePressed',x:before.x,y:before.y,button:'left',buttons:1,clickCount:1});
    await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:before.x,y:before.y+30,button:'left',buttons:1});
    await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:before.x,y:before.y+30,button:'left',buttons:0,clickCount:1});
    await wait('Number(document.querySelector(".spacetime-frame").dataset.spacetimeZoom)>'+before.zoom);
    await ev('document.querySelector("#spacetimeCameraZoomReset").click()');
    await wait('Number(document.querySelector(".spacetime-frame").dataset.spacetimeZoom)===500');
   }
   const context=await ev('document.querySelector("#spacetimeViewportContext").textContent');
   assert.ok(context.includes("·")&&context.includes("–"),"Viewport context includes historical interval");
   const captions=await ev(captionProbe);
   assert.equal(captions.cross,0,'Political captions must not cover names '+width);
   assert.equal(captions.within,0,'Political captions must not cover each other '+width);
   assert.equal(captions.clipped,0,'Political captions must keep full text '+width);
   if(width<=412){
    const ticks=await ev('(()=>{const axis=document.querySelector(".spacetime-year-axis"),a=axis.getBoundingClientRect();return [...axis.querySelectorAll("span")].every(s=>{const r=s.getBoundingClientRect();return r.left>=a.left-1&&r.right<=a.right+1&&!!s.title})})()');
    assert.ok(ticks,'Mobile years must fit without losing era metadata');
   }
   assert.ok(world.eraGradient.includes("187, 164, 122"),'Missing editorial era line');
   evidence.push({width,world});
   const worldImage=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
   fs.writeFileSync(path.join(out,'spacetime-'+width+'.png'),Buffer.from(worldImage.data,'base64'));
   // Toolbar zoom has no pointer coordinates: preserve the usable viewport centre.
   const cameraProbe='(()=>{const s=document.querySelector(".spacetime-scroll"),c=s.querySelector(".spacetime-canvas");return {left:s.scrollLeft,top:s.scrollTop,w:parseFloat(c.style.width)||c.offsetWidth,h:parseFloat(c.style.height)||c.offsetHeight,ix:c.offsetLeft,iy:c.offsetTop,vw:s.clientWidth,vh:s.clientHeight,maxX:s.scrollWidth-s.clientWidth,maxY:s.scrollHeight-s.clientHeight}})()';
   const beforeZoom=await ev(cameraProbe);
   await ev('document.querySelector("#spacetimeCameraZoomIn").click()');
   await wait('Number(document.querySelector(".spacetime-frame").dataset.spacetimeZoom)>'+world.zoom);
   const afterZoom=await ev(cameraProbe);
   const clamp=(value,max)=>Math.max(0,Math.min(max,value));
   const expectedX=clamp((beforeZoom.left+(beforeZoom.vw-beforeZoom.ix)/2)*afterZoom.w/beforeZoom.w-(afterZoom.vw-afterZoom.ix)/2,afterZoom.maxX);
   const expectedY=clamp((beforeZoom.top+(beforeZoom.vh-beforeZoom.iy)/2)*afterZoom.h/beforeZoom.h-(afterZoom.vh-afterZoom.iy)/2,afterZoom.maxY);
   assert.ok(Math.abs(afterZoom.left-expectedX)<=4 && Math.abs(afterZoom.top-expectedY)<=4,'Toolbar zoom must preserve historical viewport centre '+width+' '+JSON.stringify({beforeZoom,afterZoom,expectedX,expectedY}));
   await ev('document.querySelector(".spacetime-precision-legend > summary").click()');
   assert.ok(await ev('document.querySelector(".spacetime-precision-legend").open && document.querySelector(".spacetime-precision-content").textContent.includes("실제 이동 경로가 아닙니다")'));
   const legendImage=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
   fs.writeFileSync(path.join(out,'spacetime-legend-'+width+'.png'),Buffer.from(legendImage.data,'base64'));
   // The user-reported collision occurs even at the maximum 1500% zoom.
   if(width<=412){
    for(let step=0;step<12;step++){
     const before=await ev('Number(document.querySelector(".spacetime-frame").dataset.spacetimeZoom)');
     if(before===1500)break;
     await ev('document.querySelector("#spacetimeCameraZoomIn").click()');
     await wait('Number(document.querySelector(".spacetime-frame").dataset.spacetimeZoom)>'+before);
    }
    assert.equal(await ev('Number(document.querySelector(".spacetime-frame").dataset.spacetimeZoom)'),1500);
    await ev('document.querySelector("#spacetimeFocusPerson").click()');
    await wait('!!document.querySelector(".spacetime-track-label.is-selected")');
    await verifyCoverage();
    await verifyGeographicNames();
    const dense=await ev(captionProbe);
    assert.equal(dense.cross+dense.within+dense.clipped,0,'No caption collision or clipping at 1500% on '+width);
    const maxImage=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
    fs.writeFileSync(path.join(out,'spacetime-max-'+width+'.png'),Buffer.from(maxImage.data,'base64'));
   }
   const jump=await ev('(()=>{const m=document.querySelector("#personSpacetimeMount"),s=m.querySelector(".spacetime-scroll"),r=m.querySelector("#spacetimeRegionJump"),top=s.scrollTop,zoom=m.querySelector(".spacetime-frame").dataset.spacetimeZoom;r.value="americas";r.dispatchEvent(new Event("change",{bubbles:true}));const band=m.querySelector(".is-macro [data-spacetime-band=americas]"),canvas=s.querySelector(".spacetime-canvas"),expected=Math.max(0,Math.min(s.scrollWidth-s.clientWidth,parseFloat(band.style.left)+parseFloat(band.style.width)/2-(s.clientWidth-canvas.offsetLeft)/2));return {topPreserved:s.scrollTop===top,zoomPreserved:m.querySelector(".spacetime-frame").dataset.spacetimeZoom===zoom,offsetError:Math.abs(expected-s.scrollLeft),optionCount:r.options.length}})()');
   assert.ok(jump.topPreserved&&jump.zoomPreserved&&jump.offsetError<=2&&jump.optionCount>40,'Geographic jump must pan existing camera '+JSON.stringify(jump));
   if(width<=412){
    await ev('document.querySelector("[data-spacetime-panel-target=minimap]").click()');
    await wait('document.querySelector("#spacetimeMinimapPanel").open && document.querySelector("#spacetimeMinimapCanvas").width>0');
    await ev('document.querySelector("#spacetimeMinimapPanel").open=false');
    assert.ok(await ev('document.querySelector("#spacetimeMinimapSurface").clientHeight===0'),'Closed minimap should not occupy mobile space');
   }
   await ev('(()=>{document.querySelector("#spacetimeMeanwhileYearInput").value="-500";document.querySelector("#spacetimeMeanwhileYearForm").requestSubmit()})()');
   await wait('(()=>{const s=document.querySelector(".spacetime-scroll"),l=s.querySelector(".spacetime-meanwhile-line");if(!l)return false;const a=s.getBoundingClientRect(),b=l.getBoundingClientRect();return b.top>=a.top&&b.top<=a.bottom})()');
   if(width===390||width===1440){
    // Explicit pan to a truly empty fixture viewport, keeping the selected Person.
    const seekEmpty=async()=>{
     for(const [x,y] of [[0,0],[1,0],[0,1],[1,1]]){
      await ev(`(()=>{const s=document.querySelector(".spacetime-scroll");s.scrollLeft=(s.scrollWidth-s.clientWidth)*${x};s.scrollTop=(s.scrollHeight-s.clientHeight)*${y};s.dispatchEvent(new Event("scroll"))})()`);
      await sleep(160);
      if(await ev('!document.querySelector("#spacetimeViewportEmptyHint").hidden'))return true;
     }
     return false;
    };
    assert.ok(await seekEmpty(),"Fixture has an intentionally empty viewport "+width);
    const offscreen=await ev('(()=>{const b=document.querySelector("#spacetimeSelectedDirection");return !b.hidden&&b.getBoundingClientRect().height>=44&&!!b.getAttribute("aria-label")})()');
    assert.ok(offscreen,"Selected offscreen direction available "+width);
    await ev('document.querySelector("#spacetimeSelectedDirection").click()');
    await wait('document.querySelector("#spacetimeSelectedDirection").hidden');
    assert.ok(await ev('!!document.querySelector(".spacetime-track-rail.is-selected")'),"Selection survives return");
    await ev('document.querySelector("#spacetimeClearPerson").click()');
    assert.ok(await seekEmpty(),"Blank viewport remains intentionally navigable");
    assert.ok(await ev('document.querySelector("#spacetimeFocusNearbyPerson").getBoundingClientRect().height>=44'),"Recovery accessible on PC and mobile");
    const priorZoom=await ev('document.querySelector(".spacetime-frame").dataset.spacetimeZoom');
    await ev('document.querySelector("#spacetimeFocusNearbyPerson").click()');
    await wait('document.querySelector("#spacetimeViewportEmptyHint").hidden&&document.querySelectorAll(".spacetime-track-label").length>0');
    assert.equal(await ev('document.querySelector(".spacetime-frame").dataset.spacetimeZoom'),priorZoom);
    assert.ok(await ev('document.querySelector("#spacetimeInspector").classList.contains("is-empty")'),"Recovery does not force selection");
   }
   await ev('window.ATLAS_MAIN_AUTHORITY_NAV.showDomain("polities")');
   await wait('document.querySelectorAll(".polity-browser-card[data-polity-id]").length===12');
   // Verify actual composited foreground/background contrast, not just a CSS token.
   const polityContrast=await ev(`(()=>{
     const button=document.querySelector(".polity-browser-filters button:not(.is-active)");
     const input=document.querySelector(".polity-browser-controls input[type=search]");
     const rgba=s=>(s.match(/[\\d.]+/g)||[]).map(Number);
     const mix=(fg,bg)=>fg.slice(0,3).map((v,i)=>v*(fg[3]??1)+bg[i]*(1-(fg[3]??1)));
     const bg=el=>{const stack=[];for(let n=el;n;n=n.parentElement)stack.push(rgba(getComputedStyle(n).backgroundColor));return stack.reverse().reduce((a,b)=>b.length>=3?mix(b,a):a,[255,255,255])};
     const L=rgb=>rgb.slice(0,3).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
     const contrast=(color,el)=>{const back=bg(el),a=L(mix(rgba(color),back)),b=L(back);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)};
     return {filter:contrast(getComputedStyle(button).color,button),placeholder:contrast(getComputedStyle(input,"::placeholder").color,input)};
   })()`);
   assert.ok(polityContrast.filter>=4.5&&polityContrast.placeholder>=4.5,"Polity controls contrast "+JSON.stringify(polityContrast));
   evidence.push({width,polityContrast});
   await ev('window.scrollTo(0,0)');
   const polityList=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
   fs.writeFileSync(path.join(out,'polity-list-'+width+'.png'),Buffer.from(polityList.data,'base64'));
   await ev('(()=>{const s=document.querySelector("[data-polity-search]");s.value="조선";s.dispatchEvent(new Event("input",{bubbles:true}));})()');
   await wait('document.querySelectorAll(".polity-browser-card[data-polity-id]").length===1');
   await ev('document.querySelector(".polity-browser-card > summary").click()');
   await wait('!!document.querySelector(".polity-browser-card[open] .polity-dossier") && document.querySelectorAll(".polity-dossier-person li").length===2');
   const polity=await ev('(()=>{const c=document.querySelector(".polity-browser-card[open]"),d=c.querySelector(".polity-dossier"),r=c.querySelector(".polity-browser-observed"),b=d.querySelector("[data-polity-person-id]");return {id:c.dataset.polityId,observed:r.textContent,person:b.dataset.polityPersonId,sections:d.querySelectorAll(".polity-dossier-section").length,activities:d.querySelectorAll(".polity-dossier-person li").length,headingSize:parseFloat(getComputedStyle(d.querySelector("h4")).fontSize),width:document.documentElement.scrollWidth,summaryHeight:c.querySelector("summary").getBoundingClientRect().height,personHeight:b.getBoundingClientRect().height}})()');
   assert.equal(polity.id,uid(506));
   assert.equal(polity.person,uid(7));
   assert.ok(polity.observed.includes("관측 활동 범위")&&polity.observed.includes("1592"));
   assert.equal(polity.sections,5);
   assert.equal(polity.activities,2);
   assert.ok(polity.headingSize>=17&&polity.width<=width+2&&polity.summaryHeight>=44&&polity.personHeight>=44,'Polity layout '+JSON.stringify(polity));
   evidence.push({width,polity});
   await ev('document.querySelector(".polity-browser-card[open]").scrollIntoView({block:"start",behavior:"instant"})');
   await sleep(200);
   const polityDetail=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
   fs.writeFileSync(path.join(out,'polity-detail-'+width+'.png'),Buffer.from(polityDetail.data,'base64'));
   await ev('window.ATLAS_MAIN_AUTHORITY_NAV.showDomain("dashboard")');
   await wait('document.querySelectorAll(".dashboard-domain-row[data-domain]").length===8 && document.querySelectorAll("[data-dashboard-section]").length===3');
   const dashboard=await ev('(()=>{const r=document.querySelector(".dashboard-control-center"),buttons=Array.from(r.querySelectorAll("[data-dashboard-section]"));return {kpis:r.querySelectorAll(".dashboard-kpi").length,domains:r.querySelectorAll(".dashboard-domain-row").length,bars:r.querySelectorAll(".dashboard-domain-share-track i").length,bodyWidth:document.documentElement.scrollWidth,buttonHeights:buttons.map(b=>b.getBoundingClientRect().height),targets:buttons.every(b=>!!document.getElementById(b.dataset.dashboardSection)),heatmap:!!r.querySelector(".dashboard-heatmap")}})()');
   assert.equal(dashboard.kpis,6);
   assert.equal(dashboard.domains,8);
   assert.equal(dashboard.bars,8);
   const distribution=await ev(`(()=>{
     const rgb=s=>(s.match(/[0-9.]+/g)||[]).map(Number);
     const L=s=>rgb(s).slice(0,3).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
     const contrast=(a,b)=>(Math.max(L(a),L(b))+.05)/(Math.min(L(a),L(b))+.05);
     return [...document.querySelectorAll(".dashboard-domain-row")].map(row=>{
       const track=row.querySelector(".dashboard-domain-share-track"),fill=track.querySelector("i"),swatch=row.querySelector(".dashboard-domain-swatch"),panel=row.closest(".dashboard-panel");
       const t=getComputedStyle(track),f=getComputedStyle(fill),s=getComputedStyle(swatch),p=getComputedStyle(panel);
       const probe=document.createElement("span");row.append(probe);probe.style.color="var(--atlas-person-domain-"+row.dataset.domain+"-on-dark)";const expected=getComputedStyle(probe).color;probe.remove();
       return {domain:row.dataset.domain,trackContrast:contrast(f.backgroundColor,t.backgroundColor),panelContrast:contrast(s.backgroundColor,p.backgroundColor),same:f.backgroundColor===s.backgroundColor&&f.backgroundColor===expected,height:track.getBoundingClientRect().height,widthError:Math.abs(fill.getBoundingClientRect().width-track.getBoundingClientRect().width*parseFloat(fill.style.width)/100)};
     });
   })()`);
   assert.equal(distribution.length,8);
   assert.ok(distribution.every(d=>d.same&&d.trackContrast>=3&&d.panelContrast>=3&&d.height===6&&d.widthError<=1),"Dashboard distribution marks "+JSON.stringify(distribution));
   evidence.push({width,distribution});
   // Measure the rendered text against the composited heat overlay, including
   // the pseudo-element ignored by a plain element-background contrast probe.
   const heatmapContrast=await ev(`(()=>{
     const rgba=s=>(s.match(/[0-9.]+/g)||[]).map(Number);
     const mix=(fg,bg,alpha=1)=>fg.slice(0,3).map((v,i)=>v*(fg[3]??1)*alpha+bg[i]*(1-(fg[3]??1)*alpha));
     const L=rgb=>rgb.slice(0,3).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
     const cells=Array.from(document.querySelectorAll(".dashboard-heatmap td"));
     let minimum=Infinity, measured=0;
     const levels=new Set();
     for(const cell of cells){
       const ink=getComputedStyle(cell),heat=getComputedStyle(cell,"::before");
       const back=mix(rgba(heat.backgroundColor),rgba(ink.backgroundColor),Number(heat.opacity));
       if(cell.dataset.heatmapLevel!=null)levels.add(cell.dataset.heatmapLevel);
       for(const el of cell.querySelectorAll("strong,small")){
         const a=L(mix(rgba(getComputedStyle(el).color),back)),b=L(back);
         minimum=Math.min(minimum,(Math.max(a,b)+.05)/(Math.min(a,b)+.05));measured++;
       }
     }
     return {minimum,measured,levels:[...levels]};
   })()`);
   assert.ok(heatmapContrast.measured>0&&heatmapContrast.levels.includes("0")&&heatmapContrast.levels.includes("5")&&heatmapContrast.minimum>=4.5,"Heatmap ink contrast "+JSON.stringify(heatmapContrast));
   evidence.push({width,heatmapContrast});
   assert.ok(dashboard.targets&&dashboard.heatmap&&dashboard.bodyWidth<=width+2&&dashboard.buttonHeights.every(h=>h>=44),'Dashboard layout '+JSON.stringify(dashboard));
   await ev('document.querySelector(".dashboard-distribution-index").scrollIntoView({block:"center",behavior:"instant"})');
   await sleep(200);
   const dashTop=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
   fs.writeFileSync(path.join(out,'dashboard-index-'+width+'.png'),Buffer.from(dashTop.data,'base64'));
   for(const target of ['dashboardDomainDistribution','dashboardEraRegionDistribution','dashboardPolityDistribution']){
     await ev('document.querySelector("[data-dashboard-section='+target+']").click()');
     assert.equal(await ev('document.activeElement.id'),target);
     await sleep(100);
     const screenshot=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
     fs.writeFileSync(path.join(out,target+'-'+width+'.png'),Buffer.from(screenshot.data,'base64'));
   }
   evidence.push({width,dashboard});
  }
 }
 console.log('LOCAL_EDITORIAL_BROWSER_PASS',JSON.stringify(evidence));
}finally{
 fs.writeFileSync(path.join(out,'measurements.json'),JSON.stringify({fixture:'illustrative 12 Person, 13 Activity; not Production',evidence},null,2));
 try{ws?.close();}catch{}chrome.kill();fs.closeSync(log);server.close();
}
