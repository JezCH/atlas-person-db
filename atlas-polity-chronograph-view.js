((root,factory)=>{if(root.ATLAS_POLITY_CHRONOGRAPH_MODEL)root.ATLAS_POLITY_CHRONOGRAPH_VIEW=factory(root.ATLAS_POLITY_CHRONOGRAPH_MODEL);})(window,function makeView(model){
  "use strict";
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  function mount(root,{onSelect,onReady}={}){
    if(!root?.ownerDocument)return null;
    const doc=root.ownerDocument;
    root.innerHTML='<section class="pc-shell" aria-label="정치체 시공간도"><div class="pc-title"><strong>세계 정치체 시공간도</strong><span data-pc-coverage role="status"></span></div><div class="pc-controls" hidden><label>권역 <select data-pc-region aria-label="권역 이동"></select></label><form data-pc-year-form><label>연도 <input data-pc-year type="number" step="1" placeholder="기원전은 음수" aria-label="이동할 역사 연도"></label><button type="submit">이동</button></form><div class="pc-zoom"><button data-pc-minus type="button" aria-label="축소">−</button><button data-pc-fit type="button">전체</button><button data-pc-plus type="button" aria-label="확대">+</button></div></div><p data-pc-note class="pc-note"></p><div class="pc-frame" hidden><div class="pc-corner">연대 / 권역</div><div class="pc-header"><div data-pc-header></div></div><div class="pc-axis" aria-hidden="true" data-pc-axis></div><div class="pc-scroll" tabindex="0" role="region" aria-label="시간과 지역을 탐색하는 연대표"><div class="pc-world" data-pc-world></div></div></div><div class="pc-caption" hidden>금색: 출처 검증 존속기간 · 청회색: 기존 시공간표 활동 기록 (건국·멸망 아님) · 빗금: 추정 연대 · 권역은 영토 범위가 아님</div></section>';
    const $=s=>root.querySelector(s),controls=$(".pc-controls"),frame=$(".pc-frame"),scroll=$(".pc-scroll"),world=$("[data-pc-world]"),header=$("[data-pc-header]"),axis=$("[data-pc-axis]"),note=$("[data-pc-note]"),coverage=$("[data-pc-coverage]"),caption=$(".pc-caption"),region=$("[data-pc-region]"),yearInput=$("[data-pc-year]");
    let index=null,persons=null,dataError=false,dataGeneration=0,rows=null,layout=null,selected="",matches=new Set(),zoom=1,fitMin=.05,baseW=160,baseH=1,width=0,height=0,focusYear=null,raf=0,initialized=false;
    const marks=new Map(),grid=new Map(),measure=doc.createElement("canvas").getContext("2d");
    function el(tag,cls,txt){const n=doc.createElement(tag);if(cls)n.className=cls;if(txt!=null)n.textContent=txt;return n}
    function removeAll(map){for(const n of map.values())n.remove();map.clear()}
    function size(){
      if(!layout?.segments.length)return;
      baseW=Math.max(156,layout.maxLanes*100);const duration=layout.max-layout.min;
      baseH=Math.max(1,800/duration);
      fitMin=Math.max(.0001,Math.min(1,(scroll.clientWidth||300)/(baseW*layout.leaves.length),(scroll.clientHeight||480)/(duration*baseH)));
      zoom=clamp(zoom,fitMin,12);width=baseW*layout.leaves.length*zoom;height=duration*baseH*zoom;
      world.style.width=Math.max(1,width)+"px";world.style.height=Math.max(1,height)+"px";header.style.width=Math.max(1,width)+"px";
    }
    function y(o){return (o-layout.min)*baseH*zoom}
    function x(p){return (p.leaf+(p.lane+.5)/p.lanes)*baseW*zoom}
    function schedule(){if(!raf)raf=requestAnimationFrame(()=>{raf=0;draw()})}
    function draw(){
      if(!layout?.segments.length||frame.hidden)return;
      const sw=scroll.clientWidth,sh=scroll.clientHeight,sl=scroll.scrollLeft,st=scroll.scrollTop;if(!sw||!sh)return;
      const lw=baseW*zoom,yearPx=baseH*zoom;
      header.style.transform="translateX("+(-sl)+"px)";header.replaceChildren();axis.replaceChildren();
      for(const b of layout.macroregions){const l=b.min_space*width,w=(b.max_space-b.min_space)*width;if(l+w<sl||l>sl+sw)continue;const n=el("div","pc-macro",b.label);const visibleL=Math.max(l,sl),visibleR=Math.min(l+w,sl+sw);n.style.left=visibleL+"px";n.style.width=Math.max(0,visibleR-visibleL)+"px";header.append(n)}
      const wantedGrid=new Set(),wantedMarks=new Set(),first=Math.max(0,Math.floor(sl/lw)),last=Math.min(layout.leaves.length-1,Math.floor((sl+sw)/lw));
      function gridLine(key,style,cls){wantedGrid.add(key);let n=grid.get(key);if(!n){n=el("div",cls);grid.set(key,n);world.append(n)}Object.assign(n.style,style)}
      for(let i=first;i<=last;i++){const b=layout.leaves[i];if(lw>=52){const n=el("div","pc-leaf",b.label);n.style.left=i*lw+"px";n.style.width=lw+"px";header.append(n)}gridLine("leaf"+i,{left:i*lw+"px",top:"0px",height:height+"px"},"pc-vline")}
      const wantedYears=72/yearPx,steps=[1,2,5,10,20,50,100,200,500,1000,2000,5000,10000,20000,50000,100000],step=steps.find(s=>s>=wantedYears)||Math.ceil(wantedYears/100000)*100000;
      for(const o of model.ticksBetween(Math.max(layout.min,layout.min+st/yearPx),Math.min(layout.max-1,layout.min+(st+sh)/yearPx),step)){const n=el("span","pc-tick",model.yearLabel(model.yearFromOrdinal(o)));n.style.top=y(o)-st+"px";axis.append(n);gridLine("year"+o,{left:"0px",top:y(o)+"px",width:width+"px"},"pc-hline")}
      if(focusYear!==null&&focusYear>=layout.min&&focusYear<layout.max)gridLine("focus",{left:"0px",top:y(focusYear)+"px",width:width+"px"},"pc-focus-year");
      for(const p of layout.segments){
        if(p.leaf<first||p.leaf>last||y(p.end)<st||y(p.start)>st+sh)continue;
        wantedMarks.add(p.key);let n=marks.get(p.key);if(!n){n=el("button","pc-mark");n.type="button";n.addEventListener("click",()=>onSelect?.(p.id));marks.set(p.key,n);world.append(n)}
        const w=lw/p.lanes,h=(p.end-p.start)*yearPx,desc=p.name+" · "+(p.basis==="activity_observation"?"공유 활동 기록: ":"검증 존속기간: ")+model.yearLabel(p.startYear)+" – "+model.yearLabel(p.endYear)+(p.ongoing?" (확인 시점까지 존속)":"")+(p.approximate?" · 추정":"")+(p.placement==="representative"?" · 대표 권역":"");
        n.title=desc;n.setAttribute("aria-label",desc);n.setAttribute("aria-pressed",String(p.id===selected));
        n.classList.toggle("is-observed",p.basis==="activity_observation");n.classList.toggle("is-selected",p.id===selected);n.classList.toggle("is-approximate",p.approximate);n.classList.toggle("is-dimmed",!matches.has(p.id));n.classList.toggle("is-at-year",focusYear!==null&&p.start<=focusYear&&focusYear<p.end);
        n.style.left=x(p)-Math.max(.5,w-2)/2+"px";n.style.top=y(p.start)+"px";n.style.width=Math.max(.5,w-2)+"px";n.style.height=Math.max(.5,h)+"px";
        if(measure)measure.font="600 12px sans-serif";const labelWidth=measure?measure.measureText(p.name).width:p.name.length*13;
        const visibleHeight=Math.min(y(p.end),st+sh)-Math.max(y(p.start),st);
        let label=n.firstElementChild;if(!label){label=el("span","pc-mark-label");n.append(label)}
        label.hidden=!(w>=labelWidth+12&&visibleHeight>=20);
        label.textContent=p.name;label.style.top=clamp(st-y(p.start)+5,2,Math.max(2,h-18))+"px";
      }
      for(const [key,n] of marks)if(!wantedMarks.has(key)&&doc.activeElement!==n){n.remove();marks.delete(key)}
      for(const [key,n] of grid)if(!wantedGrid.has(key)){n.remove();grid.delete(key)}
    }
    function focus(p){if(!p)return;scroll.scrollLeft=Math.max(0,x(p)-scroll.clientWidth/2);scroll.scrollTop=Math.max(0,(y(p.start)+y(p.end))/2-scroll.clientHeight/2);schedule()}
    function setZoom(next){if(!layout?.segments.length)return;const old=zoom,ox=(scroll.scrollLeft+scroll.clientWidth/2)/old,oy=(scroll.scrollTop+scroll.clientHeight/2)/old;zoom=clamp(next,fitMin,12);size();scroll.scrollLeft=ox*zoom-scroll.clientWidth/2;scroll.scrollTop=oy*zoom-scroll.clientHeight/2;schedule()}
    function update(nextRows,matchedIds,selectedId,ready){
      if(!ready){root.hidden=true;return {active:false}}
      root.hidden=false;
      if(rows!==nextRows){rows=nextRows;try{layout=model.build(rows,index,{persons})}catch{dataError=true;layout=model.build(rows,null)}initialized=false;removeAll(marks);removeAll(grid)}
      const nextSelected=String(selectedId||"").toLowerCase(),selectionChanged=selected!==nextSelected;selected=nextSelected;matches=new Set(matchedIds||[]);
      coverage.textContent=layout.placed.size+" / "+layout.total+" 정치체 배치 · 활동 근거 "+layout.observed.size+" · 검증 존속 "+layout.verified.size+" · 미배치/부분 "+layout.unresolved.size+(layout.missingCatalog.size?" · 목록 불일치 "+layout.missingCatalog.size:"")+(layout.rejected.length?" · 식별 오류 "+layout.rejected.length:"");
      const active=Boolean(!dataError&&index&&persons&&layout.segments.length);controls.hidden=frame.hidden=caption.hidden=!active;
      note.textContent=dataError?"공용 시공간 데이터를 읽지 못했습니다. 아래 목록에서 모든 정치체를 열람할 수 있습니다.":!index||!persons?"기존 시공간표 공용 데이터 확인 중입니다.":!active?"공용 활동 기록 중 배치 가능한 구간이 없습니다. 아래 전체 목록은 유지합니다.":"기존 시공간 인물표와 동일한 활동·권역 자료에서 즉시 계산합니다. 활동 구간은 정치체 존속기간이 아니며 기록 사이 공백을 임의로 연결하지 않습니다. 미배치·부분 배치 및 선택 상세는 아래에서 열람할 수 있습니다.";
      if(active){
        if(!initialized){initialized=true;region.replaceChildren();const placeholder=el("option","","권역 선택");placeholder.value="";region.append(placeholder);for(const b of layout.leaves){const o=el("option","",b.label);o.value=b.code;region.append(o)}zoom=1;size();focus(layout.segments.find(p=>p.id===selected)||layout.segments[0])}
        else if(selectionChanged)focus(layout.segments.find(p=>p.id===selected));
        if(matches.size===1&&!selected)focus(layout.segments.find(p=>p.id===matches.values().next().value));schedule();
      }
      return {active,placed:layout.placed,unresolved:layout.unresolved};
    }
    region.addEventListener("change",()=>{const i=layout?.leaves.findIndex(b=>b.code===region.value);if(i>=0){scroll.scrollLeft=(i+.5)*baseW*zoom-scroll.clientWidth/2;schedule()}});
    $("[data-pc-year-form]").addEventListener("submit",e=>{e.preventDefault();const o=model.ordinal(Number(yearInput.value));if(o===null||!layout||o<layout.min||o>=layout.max){yearInput.setCustomValidity("연대표 범위 안의 0이 아닌 연도를 입력하세요.");yearInput.reportValidity();return}yearInput.setCustomValidity("");focusYear=o;scroll.scrollTop=y(o)-scroll.clientHeight/2;schedule()});
    yearInput.addEventListener("input",()=>yearInput.setCustomValidity(""));
    $("[data-pc-minus]").addEventListener("click",()=>setZoom(zoom/1.5));$("[data-pc-plus]").addEventListener("click",()=>setZoom(zoom*1.5));$("[data-pc-fit]").addEventListener("click",()=>{setZoom(fitMin);scroll.scrollLeft=0;scroll.scrollTop=0;schedule()});
    scroll.addEventListener("scroll",schedule,{passive:true});if(typeof ResizeObserver==="function")new ResizeObserver(()=>{if(layout?.segments.length){size();schedule()}}).observe(scroll);
    async function refresh({force=false}={}){
      const generation=++dataGeneration,store=window.ATLAS_CLIENT_DATA_STORE;
      try{
        if(!store?.loadPersons||!store?.loadSpatialIndex)throw Error("shared_data_store");
        const [p,i]=await Promise.all([store.loadPersons({force}),store.loadSpatialIndex({force})]);
        if(generation!==dataGeneration)return;
        if(!Array.isArray(p?.persons))throw Error("shared_persons");
        persons=p.persons;index=i;dataError=false;
      }catch{if(generation!==dataGeneration)return;dataError=true;persons=null;index=null}
      rows=null;onReady?.();
    }
    root.hidden=true;return {update,refresh};
  }
  return Object.freeze({mount});
});
