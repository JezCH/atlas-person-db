import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const engine = require("../atlas-person-spacetime-label-engine.js");
const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const view = read("atlas-person-spacetime-view.js");
const desktop = read("atlas-person-spacetime-monumental-canvas.css");
const mobile = read("atlas-person-spacetime-mobile-v8.css");
const nav = read("atlas-main-authority-nav.js");
const html = read("index.html");

const start = view.indexOf("  function packTrackLabels(");
const end = view.indexOf("  function reasonLabel(", start);
assert.ok(start > 0 && end > start, "Use real production packing implementation");
const pack = new Function(
  "runtime", "text", "selectedPersonId", "PERSON_NAME_LABEL_PACK_HEIGHT",
  view.slice(start, end) + "\nreturn packTrackLabels;"
)(
  () => ({ labelEngine:engine }),
  (v) => v == null ? "" : String(v).trim(),
  "selected", 22
);

const item = (id,name,x,y) => ({
  person_id:id,x,y,
  track:{person_id:id,track_id:"track-"+id,display_name:name},
  presentation_band_code:"europe",
  label_zone_left:30,label_zone_right:210
});

test("UI-03 P0 increases actual Person name glyphs on desktop/mobile and preserves a single text-strip", () => {
  const desktopLabel = desktop.slice(desktop.indexOf('.spacetime-frame[data-spacetime-visual="chronology-v6"] .spacetime-track-label {'));
  assert.match(desktopLabel, /height: 22px/);
  assert.match(desktopLabel, /font-size: 14px/);
  assert.match(desktopLabel, /line-height: 22px/);
  assert.doesNotMatch(mobile, /\.spacetime-track-label\s*\{/,"Shared 14px/22px canvas owner applies on mobile too");
  assert.match(desktopLabel, /border-left: 2px solid var\(--spacetime-person-domain-edge\)/);
  assert.doesNotMatch(desktopLabel.slice(0,550), /text-overflow: ellipsis/);
});

test("UI-03 P0 live engine allocates 14px CJK widths and 22px heights before collisions", () => {
  const results = pack([
    item("selected", "미나모토노 요시츠네", 75, 120),
    item("other", "가마쿠라 막부 인물", 84, 120),
    item("later", "폴라츠크의 브세슬라프", 115, 195)
  ], 280, 940, false, {visible_left:0,visible_top:0,visible_width:500,visible_height:280});
  assert.ok(results.placed.length >= 2);
  const selected = results.placed.find(x=>x.person_id==="selected");
  assert.ok(selected, "Selected Person is prioritized rather than hidden among dense labels");
  const expectedWidth = engine.naturalWidth({ text:"미나모토노 요시츠네" },
    {charWidth:9.4,cjkCharWidth:14,labelChromeWidth:13,labelWidthSafety:6});
  assert.equal(selected.width,expectedWidth);
  assert.equal(selected.height,22);
  assert.equal(selected.label_y,120);
  assert.equal(selected.anchor_y,120);
  assert.ok(selected.rect.left >= 0 && selected.rect.right <= 500);
  for(const entry of results.placed) {
    assert.equal(entry.label_y,entry.anchor_y, "Historical Y is never moved for typography");
    assert.equal(entry.height,22);
    assert.ok(entry.rect.left>=0 && entry.rect.right<=500);
  }
  for(let i=0;i<results.placed.length;i++)for(let j=i+1;j<results.placed.length;j++)
    assert.equal(engine.rectanglesOverlap(results.placed[i].rect,results.placed[j].rect,2),false);
});

test("UI-03 P0 impossible full-name labels defer rather than clip their identity or move them", () => {
  const name = "가".repeat(70);
  const result = pack([item("selected",name,90,100)],240,900,true,
    {visible_left:0,visible_top:0,visible_width:390,visible_height:240});
  assert.equal(result.placed.length,0);
  assert.equal(result.deferred.length,1);
  assert.equal(result.deferred[0].reason,"viewport_capacity");
  assert.equal(result.deferred[0].anchor_y,100);
  assert.ok(result.deferred[0].width>390);
});


test("UI-03 P0 viewport-edge Activity names use the same 22px half-height as the packing engine", () => {
  const begin = view.indexOf("  function visibleRailLabelItems(");
  const stop = view.indexOf("  function reasonLabel(",begin);
  assert.ok(begin > 0 && stop > begin);
  const runtime = () => ({
    labelEngine:engine,
    exploration:{ projectTrack(track){
      return { person_id:track.person_id,track,x:95,y:track.primary_segments[0].start_ordinal,
        presentation_band_code:"europe",label_zone_left:30,label_zone_right:210 };
    } },
    presentationLayout:{
      geometryForSegment(){return {rail_x:95};},
      applyTrackPresentation(projected){return projected;}
    }
  });
  const factory = new Function(
    "runtime","text","selectedPersonId","PERSON_NAME_LABEL_PACK_HEIGHT",
    view.slice(begin,stop) + "\nreturn {visibleRailLabelItems,packTrackLabels};"
  )(runtime,(v)=>String(v||"").trim(),"person-top",22);
  const tracks = [
    {person_id:"person-top",track_id:"top",display_name:"화면 위쪽 인물",primary_segments:[
      {x_anchor:0.2,start_ordinal:101,end_ordinal:103}
    ]},
    {person_id:"person-bottom",track_id:"bottom",display_name:"화면 아래쪽 인물",primary_segments:[
      {x_anchor:0.2,start_ordinal:217,end_ordinal:219}
    ]}
  ];
  const viewport={visible_left:0,visible_top:100,visible_width:400,visible_height:120};
  const projected = factory.visibleRailLabelItems([],tracks,{yForOrdinal:n=>n},{},940,viewport);
  assert.equal(projected.length,2);
  assert.deepEqual(projected.map(x=>x.y),[111,209],
    "Only the name presentation anchor is clamped to an 11px viewport inset");
  const packed=factory.packTrackLabels(projected,400,940,false,viewport);
  assert.equal(packed.placed.length,2);
  assert.equal(packed.deferred.length,0);
  for(const rect of packed.placed){
    assert.equal(rect.height,22);
    assert.ok(rect.rect.top>=100 && rect.rect.bottom<=220,
      "No selected or bottom-edge name is deferred or clipped at viewport boundary");
  }
});

test("UI-03 P0 ships both readable styles and matching JS metrics through current public lazy loader", () => {
  assert.match(view,/const PERSON_NAME_LABEL_PACK_HEIGHT = 22;/);
  assert.match(view,/labelHeight:PERSON_NAME_LABEL_PACK_HEIGHT,\s*charWidth:9\.4,\s*cjkCharWidth:14,\s*labelChromeWidth:13,\s*labelWidthSafety:6/);
  for(const resource of [
    "atlas-person-spacetime-monumental-canvas.css",
    "atlas-person-spacetime-mobile-v8.css",
    "atlas-person-spacetime-view.js"
  ]) {
    assert.ok(nav.includes(resource));
  }
  assert.equal((nav.match(/names=20261120-ui03-readable-person-label-v1/g)||[]).length,3);
  assert.match(html,/atlas-main-authority-nav\.js\?v=[^"]+&names=20261120-ui03-readable-person-label-v1/);
  assert.match(view,/forced:forceAll \|\| selectedPersonId === item\.track\.person_id/);
  assert.match(view,/preserveFullTextWidth:true/);
  assert.match(view,/borrowHorizontalSpace:true/);
  assert.doesNotMatch(view,/\.label_y\s*[+\-]=/);
});

test("UI-03 density overflow emits one complete Person name and real Activity chronology per deferred UUID", () => {
  const view = read("atlas-person-spacetime-view.js");
  const begin=view.indexOf("  function renderOverflowNameList(");
  const end=view.indexOf("  function bindVirtualizedLayers(",begin);
  assert.ok(begin>0 && end>begin,"use real renderer helper");
  const esc=(value)=>String(value).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
  const render=new Function("text","ordinalRangeLabel","escapeHtml",
    view.slice(begin,end)+"\nreturn renderOverflowNameList;")(
    v=>v==null?"":String(v).trim(),(start,end)=>start+"~"+end,esc);
  const items=[
    {person_id:"p-a",track:{person_id:"p-a",display_name:"한국인 <A>",primary_segments:[{start_ordinal:1830,end_ordinal:1850}]}},
    {person_id:"p-b",track:{person_id:"p-b",display_name:"Kant",primary_segments:[{start_ordinal:1750,end_ordinal:1800}]}},
    {person_id:"p-c",track:{person_id:"p-c",display_name:"긴 실명 전체 표기",primary_segments:[{start_ordinal:1900,end_ordinal:1920}]}}
  ];
  const report=render(items,[{person_id:"p-c",reason:"collision_capacity"},{person_id:"p-a",reason:"collision_capacity"}]);
  assert.equal(report.count,2);
  assert.deepEqual([...report.person_ids],["p-c","p-a"]);
  assert.match(report.html,/data-spacetime-overflow-person="p-c"/);
  assert.match(report.html,/data-spacetime-overflow-person="p-a"/);
  assert.doesNotMatch(report.html,/data-spacetime-overflow-person="p-b"/);
  assert.match(report.html,/긴 실명 전체 표기/);
  assert.match(report.html,/한국인 &lt;A&gt;/);
  assert.match(report.html,/1830~1850/);
  assert.match(report.html,/1900~1920/);
  assert.equal(render(items,[]).count,0);
});

test("dense Person overflow does not counterfeit on-map coverage or alter historical Y", () => {
  const view = read("atlas-person-spacetime-view.js");
  const css = read("atlas-person-spacetime-instrument-tools.css");
  const nav = read("atlas-main-authority-nav.js");
  assert.match(view,/id="spacetimeNameOverflow" class="spacetime-name-overflow"/);
  assert.match(view,/overflowDisclosureWasOpen \? " open" : ""\} hidden>/);
  assert.match(view,/id="spacetimeNameOverflowList"/);
  assert.match(view,/labelPack\.deferred/);
  assert.match(view,/spacetimeNameOverflowCount/);
  assert.match(view,/data-spacetime-overflow-person/);
  assert.match(view,/selectPerson\(mount, personId, \{ focus:false \}\)/);
  assert.match(view,/originalPerson\?\.focus\(\{ preventScroll:true \}\)/);
  assert.match(css,/\.spacetime-overflow-person strong \{/);
  assert.match(css,/white-space:normal/);
  assert.match(css,/overflow-wrap:anywhere/);
  assert.match(css,/\.spacetime-name-overflow\[hidden\] \{ display:none !important; \}/);
  assert.ok(nav.includes("overflow=20261121-dense-fullnames-v1"));
  assert.match(read("index.html"),/overflow=20261121-dense-fullnames-v1/);
});

test("UI-03 dense boundary labels require an actually visible rail rectangle", () => {
  const view = read("atlas-person-spacetime-view.js");
  const start=view.indexOf("  function visibleRailLabelItems(");
  const end=view.indexOf("  function packTrackLabels(",start);
  assert.ok(start>0&&end>start);
  const railX={ "touch-left":-2, "visible-left":-1,
    "touch-right":402,"visible-right":401,"valid":95,"touch-bottom":95,
    "tiny-overlap":95,"valid-bottom":95 };
  const runtime=()=>({
    exploration:{projectTrack(track){return {person_id:track.person_id,track,
      x:railX[track.person_id],y:track.primary_segments[0].start_ordinal};}},
    presentationLayout:{
      geometryForSegment(_presentation,segment){return {rail_x:railX[segment.person_id]};},
      applyTrackPresentation(value){return value;}
    }
  });
  const makeTrack=(id,start,end)=>({person_id:id,display_name:id,
    primary_segments:[{person_id:id,x_anchor:0.5,start_ordinal:start,end_ordinal:end}]});
  const items=[
    makeTrack("touch-left",120,150),
    makeTrack("visible-left",120,150),
    makeTrack("touch-right",120,150),
    makeTrack("visible-right",120,150),
    makeTrack("touch-bottom",50,100),
    makeTrack("tiny-overlap",98,100.2),
    makeTrack("valid",120,150),
    makeTrack("valid-bottom",99.1,100.9)
  ];
  const extractor=new Function("runtime","PERSON_NAME_LABEL_PACK_HEIGHT",
    view.slice(start,end)+"\nreturn visibleRailLabelItems;")(runtime,22);
  const result=extractor([],items,{yForOrdinal:n=>n},{},1000,
    {visible_left:0,visible_top:100,visible_width:400,visible_height:120});
  assert.deepEqual(result.map(x=>x.person_id).sort(),
    ["valid","valid-bottom","visible-left","visible-right"],
    "Only rails with more than half a screen pixel inside the actual viewport may earn names");
  assert.ok(result.every(x=>x.y>=111&&x.y<=209));
  assert.match(view,/overlap <= 0\.5/);
});

 test("Dense mobile names are reachable before auxiliary panels with full-size touch targets", () => {
  assert.match(mobile, /\.spacetime-name-overflow \{ order: 0; grid-column: 1 \/ -1; \}/);
  assert.match(mobile, /\.spacetime-minimap-panel \{ order: 3; \}/);
  assert.match(mobile, /\.spacetime-overflow-person \{\s*min-height: 44px;/);
  assert.match(view, /현재 화면의 추가 인물/);
 });

 test("Shared caption allocation never obscures a Person name or another political caption", () => {
  const begin = view.indexOf("  function fitPolityCaption(");
  const end = view.indexOf("  function renderActivityGlyphs(",begin);
  const select = new Function(view.slice(begin,end)+"\nreturn selectActivityCaptions;")();
  const rect = (left,top,width=48,height=20) => ({left,top,right:left+width,bottom:top+height});
  const row = (id,area,priority=2,personId=id,activityId=id) => ({personId,activityId,polityKey:activityId,labelText:"polity",bandCode:"europe",selected:priority<2,priority,rect:area,html:id});
  const rows = [
    row("name collision",rect(20,10)),
    row("selected",rect(90,50),0),
    row("overlapping caption",rect(100,55)),
    row("outside",rect(175,80)),
    row("free",rect(20,90),2,"free"),
    row("repeated ordinary person",rect(90,90),2,"free","different activity"),
    row("selected duplicate slice",rect(20,130),0,"selected","selected")
  ];
  const selected = select(rows,[rect(10,10,70,22)],{visible_left:0,visible_top:0,visible_width:200,visible_height:160},engine);
  assert.deepEqual(selected.map(x=>x.html),["selected","free","repeated ordinary person"]);
  assert.match(view,/renderActivityGlyphs\(segmentTracks, state\.projection, state\.contentWidth, state\.lodWeights\.activities, state\.presentation, state\.meanwhileOrdinal, labelPack, cullRect\)/);
  assert.match(view,/renderRails\(segmentTracks, state\.projection, state\.contentWidth/);
 });

 test("Viewport polity coverage is identity-based and independent of caption or Person capacity", () => {
  const begin=view.indexOf("  function polityViewportKey(");
  const end=view.indexOf("  function renderActivityGlyphs(",begin);
  const api=new Function("text","polityLabel",view.slice(begin,end)+"\nreturn {visiblePolitySegments,groupVisiblePolities,selectActivityCaptions};")(v=>String(v??""),a=>a.polity.display_name);
  const segment=(id,polityId,x,start,end)=>({activity_id:id,x_anchor:x,start_ordinal:start,end_ordinal:end,activity:{polity:{id:polityId,display_name:"동명 정치체"}}});
  const tracks=[
   {person_id:"a",primary_segments:[segment("a1","p1",.2,-50,150),segment("a2","p2",.4,10,30),segment("a3","p1",.2,20,30)]},
   {person_id:"b",primary_segments:[segment("b1","p1",.3,40,60),segment("b2","p3",.9,10,30),segment("b3","p4",.3,150,180)]}
  ];
  const visible=api.visiblePolitySegments(tracks,{yForOrdinal:n=>n},100,{}, {visible_left:0,visible_top:0,visible_width:70,visible_height:100},{geometryForSegment:()=>null});
  const groups=api.groupVisiblePolities(visible,new Set(["polity:p1"]),"a","a2");
  assert.deepEqual(groups.map(g=>g.key),["polity:p2","polity:p1"]);
  assert.equal(groups[0].representative.segment.activity_id,"a2");
  assert.equal(groups[1].persons.size,2);
  assert.equal(groups[1].activities.size,3);
  assert.equal(groups.filter(g=>!g.shown).length,1);
  const make=(key,left)=>({polityKey:key,activityId:key+left,personId:"a",priority:2,rect:{left,right:left+20,top:0,bottom:20}});
  assert.deepEqual(api.selectActivityCaptions([make("p1",0),make("p1",30),make("p2",60)],[],null,engine).map(x=>x.polityKey).sort(),["p1","p2"]);
 });

 test("Polity caption tries unused space on the actual Activity span before deferring", () => {
  const begin=view.indexOf("  function fitPolityCaption(");
  const end=view.indexOf("  function renderActivityGlyphs(",begin);
  const select=new Function(view.slice(begin,end)+"\nreturn selectActivityCaptions;")();
  const item={polityKey:"p1",activityId:"a1",priority:2,rect:{left:70,right:110,top:40,bottom:60},placement:{bandLeft:0,bandRight:120,railX:60,preferredSide:"right",visibleTop:20,visibleBottom:80}};
  const result=select([item],[{left:64,right:118,top:10,bottom:90}],{visible_left:0,visible_top:0,visible_width:120,visible_height:100},engine);
  assert.equal(result.length,1);
  assert.ok(result[0].rect.right<=56&&result[0].rect.top>=10&&result[0].rect.bottom<=90);
  const blocked=select([item],[{left:0,right:120,top:0,bottom:100}],{visible_left:0,visible_top:0,visible_width:120,visible_height:100},engine);
  assert.equal(blocked.length,0);
 });

 test("Constrained distinct polity takes priority over duplicate alternative anchors", () => {
  const begin=view.indexOf("  function fitPolityCaption("),end=view.indexOf("  function renderActivityGlyphs(",begin);
  const select=new Function(view.slice(begin,end)+"\nreturn selectActivityCaptions;")();
  const row=(key,id,left,top)=>({polityKey:key,activityId:id,priority:2,rect:{left,right:left+40,top,bottom:top+20}});
  const rows=[row("repeat","a1",10,10),row("repeat","a2",80,40),row("unique","b1",10,10)];
  assert.deepEqual(select(rows,[],{visible_left:0,visible_top:0,visible_width:160,visible_height:100},engine).map(x=>x.activityId),["b1","a2"]);
 });
 test("Long polity caption can recover nearby annotation space without displacing an identity", () => {
  const begin=view.indexOf("  function fitPolityCaption("),end=view.indexOf("  function renderActivityGlyphs(",begin);
  const select=new Function(view.slice(begin,end)+"\nreturn selectActivityCaptions;")();
  const long={polityKey:"long",activityId:"a",priority:2,rect:{left:55,right:145,top:40,bottom:60},placement:{bandLeft:0,bandRight:80,railX:45,preferredSide:"right",visibleTop:30,visibleBottom:70}};
  const home={polityKey:"home",activityId:"b",priority:2,rect:{left:90,right:140,top:40,bottom:60},placement:{bandLeft:80,bandRight:160,railX:85,preferredSide:"right",visibleTop:40,visibleBottom:60}};
  const result=select([long,home],[],{visible_left:0,visible_top:0,visible_width:220,visible_height:100},engine);
  assert.equal(result.length,2);
  assert.equal(result[0].polityKey,"home");
  assert.equal(result[1].polityKey,"long");
  assert.ok(result[1].rect.right>80);
  assert.equal(engine.rectanglesOverlap(result[0].rect,result[1].rect,3),false);
  assert.ok(result[1].rect.top+10>=long.placement.visibleTop&&result[1].rect.top+10<=long.placement.visibleBottom);
 });

test("Actual 98px mobile leaf retains full borrowed inscriptions in their true home band", () => {
  const make=(id,name,x,y)=>({...item(id,name,x,y),presentation_band_code:"japan",
    presentation_band_left:196,presentation_band_right:294,label_zone_left:210,label_zone_right:294});
  const viewport={visible_left:0,visible_top:0,visible_width:378,visible_height:624};
  const entries=[make("selected","시부사와 에이이치",220,100),make("other","이토 히로부미",230,100),make("later","히로히토",245,160)];
  const result=pack(entries,624,940,false,viewport);
  const selected=result.placed.find(l=>l.person_id==="selected");
  assert.ok(selected && selected.width>98 && selected.borrowed_from_home_band);
  assert.equal(selected.text,entries[0].track.display_name);
  for(const label of result.placed){
    const centre=(label.rect.left+label.rect.right)/2;
    if (centre<196-1e-6||centre>294+1e-6) {
      assert.equal(label.recovered_with_connected_borrow,true);
      assert.ok(label.borrowed_from_home_band&&label.connector&&label.connector.x1===label.anchor_x,"only an explicitly connected recovery may use neighbouring space");
    }
    assert.equal(label.label_y,label.anchor_y);
  }
  assert.deepEqual([...result.placed,...result.deferred].map(l=>l.person_id).sort(),["later","other","selected"]);
  assert.ok(result.placed.length>=2,"primary home-centred names remain available");
  for(let a=0;a<result.placed.length;a++)for(let b=a+1;b<result.placed.length;b++)assert.equal(engine.rectanglesOverlap(result.placed[a].rect,result.placed[b].rect,2),false);
});

test("Home band, not the narrow preferred inscription zone, defines geographic ownership", () => {
  const entry={...item("selected","이토 히로부미",220,100),presentation_band_left:196,presentation_band_right:294,label_zone_left:245,label_zone_right:294};
  const result=pack([entry],624,940,false,{visible_left:0,visible_top:0,visible_width:378,visible_height:624});
  assert.equal(result.placed.length,1);
  const p=result.placed[0];
  assert.equal(p.home_left_world,196);assert.equal(p.home_right_world,294);
  assert.ok((p.rect.left+p.rect.right)/2>=196);
  assert.ok((p.rect.left+p.rect.right)/2<=294);
});

test("Political rectangles reserve shared capacity without moving Person chronology or erasing identities", () => {
  const entries=[item("selected","고종",95,100),item("other","이토 히로부미",145,100),item("later","안중근",95,170)];
  const viewport={visible_left:50,visible_top:30,visible_width:300,visible_height:220};
  const blocked={left:50,right:350,top:85,bottom:115};
  const result=pack(entries,624,940,false,viewport,[blocked]);
  assert.deepEqual(result.placed.map(l=>l.person_id),["later"]);
  assert.deepEqual(result.deferred.map(l=>l.person_id).sort(),["other","selected"]);
  assert.equal(result.placed[0].label_y,170);
  assert.equal(engine.rectanglesOverlap(result.placed[0].rect,blocked,2),false);
});

test("Political captions are eligible at default zoom even when Activity decoration opacity is zero", () => {
  const begin=view.indexOf("  function polityViewportKey(");
  const end=view.indexOf("  function renderLabels(",begin);
  const api=new Function("text","polityLabel","runtime","selectedPersonId","selectedActivityId","escapeHtml","periodLabel",view.slice(begin,end)+"\nreturn renderActivityGlyphs;")(
    v=>String(v??""),a=>a.polity.display_name,()=>({
      uncertainty:{precisionClass:()=>"is-place"},
      presentationLayout:{geometryForSegment:()=>({rail_x:100,band_left:0,band_right:300,label_left:105,band_code:"east_asia",label_side:"right"})},
      labelEngine:engine
    }),null,null,v=>String(v??""),()=>"period");
  const tracks=[{person_id:"a",display_name:"고종",primary_segments:[{activity_id:"a1",x_anchor:0.2,start_ordinal:20,end_ordinal:100,activity:{polity:{id:"p1",display_name:"조선"}}}]}];
  const result=api(tracks,{yForOrdinal:n=>n},300,0,{},null,{placed:[]},{visible_left:0,visible_top:0,visible_width:300,visible_height:150});
  assert.equal(result.rows.length,1);
  assert.equal(result.rows[0].shown,true);
  assert.equal(result.rects.length,1);
  assert.match(result.html,/조선/);
});

test("Joint allocation protects selected names and never trades an existing detail-scale identity for a polity", () => {
  assert.match(view,/if \(keepsSelected && keepsAllNames\)/);
  assert.doesNotMatch(view,/state\.lodWeights\.activities < 0\.5 \|\| keepsAllNames/);
  assert.match(view,/alternatePolitical\.rects\.length > political\.rects\.length/);
  assert.match(view,/const protectedNames = labelPack\.placed\.filter/);
});

test("Search selection collapses results without dropping the active filter or historical camera", () => {
  const start=view.indexOf("  function renderSearchResults("),end=view.indexOf("  function ordinalLabel(",start);
  const render=new Function("escapeHtml","polityLabel","periodLabel",view.slice(start,end)+"\nreturn renderSearchResults;")(String,()=>"",()=>"");
  const items=[{person_id:"p1",display_name:"김구"}];
  assert.match(render(items,"김구",false),/<details[^>]+ open>/);
  assert.doesNotMatch(render(items,"김구",true),/<details[^>]+ open>/);
  assert.match(render(items,"김구",true),/필터 적용 중/);
  assert.match(render(items,"김구",true),/김구/);
  assert.equal(render(items,"",true),"");
  assert.match(view,/options\.fromSearch && selectedPersonId\) collapsedSearchQuery = query/);
  assert.match(view,/button\.dataset\.spacetimeSearchResult, \{ focus: true, fromSearch: true \}/);
});

 test("Small pan retains valid previous name X without changing historical Y",()=>{
  const r={visible_left:0,visible_top:0,visible_width:300,visible_height:200};
  const first=pack([item("a","인물",60,50)],200,300,false,r);
  const old=first.placed[0];
  const next=pack([item("a","인물",60,50)],200,300,false,{...r,visible_left:4,previousLabels:new Map([["a",old.rect.left]])});
  assert.equal(next.placed[0].rect.left,old.rect.left);
  assert.equal(next.placed[0].label_y,old.label_y);
 });
 test("Polity annotation retains valid prior rectangle but not an overlapping one",()=>{
  const begin=view.indexOf("  function fitPolityCaption("),end=view.indexOf("  function selectActivityCaptions(",begin);
  const fit=new Function(view.slice(begin,end)+"\nreturn fitPolityCaption;")();
  const previous={left:75,right:115,top:45,bottom:65};
  const entry={rect:{left:64,right:104,top:40,bottom:60},previousRect:previous,placement:{bandLeft:0,bandRight:150,railX:60,preferredSide:"right",visibleTop:20,visibleBottom:90}};
  const bounds={left:0,right:150,top:0,bottom:120};
  assert.deepEqual(fit(entry,[],bounds,engine),previous);
  assert.notDeepEqual(fit(entry,[previous],bounds,engine),previous);
 });
 test("Expanded touch hit uses Activity identity and declines near ties",()=>{
  const begin=view.indexOf("  function nearbyTouchActivity("),end=view.indexOf("  function bindVirtualizedLayers(",begin);
  const hit=new Function(view.slice(begin,end)+"\nreturn nearbyTouchActivity;")();
  const rail=(id,x)=>({personId:id,activityId:id,rect:{left:x,right:x+4,top:10,bottom:80}});
  assert.equal(hit([rail("a",30)],40,40).activityId,"a");
  assert.equal(hit([rail("a",30),rail("b",44)],39,40).ambiguous,true);
  assert.equal(hit([rail("a",30)],80,40),null);
  assert.equal(hit([rail("a",30)],40,90),null);
 });
 test("Default zoom anchors at actual viewport center, not null converted to zero",()=>{
  assert.match(view,/viewportX != null && Number.isFinite\(Number\(viewportX\)\)/);
  assert.match(view,/viewportY != null && Number.isFinite\(Number\(viewportY\)\)/);
 });

 test("Dense same-band names recover spare shared width without moving chronology or accepted names",()=>{
  const make=(id,name,x)=>({...item(id,name,x,100),presentation_band_code:"japan",presentation_band_left:196,presentation_band_right:294,label_zone_left:210,label_zone_right:294});
  const result=pack([make("selected","시부사와 에이이치",220),make("other","이토 히로부미",230),make("third","히로히토",245)],624,940,false,{visible_left:0,visible_top:0,visible_width:700,visible_height:624});
  assert.equal(result.placed.length,3);assert.equal(result.deferred.length,0);
  assert.ok(result.placed.some(x=>x.recovered_with_connected_borrow));
  for(const x of result.placed){assert.equal(x.label_y,100);if(x.recovered_with_connected_borrow){assert.equal(x.connector.x1,x.anchor_x);assert.ok(x.borrowed_from_home_band);}}
  for(let a=0;a<result.placed.length;a++)for(let b=a+1;b<result.placed.length;b++)assert.equal(engine.rectanglesOverlap(result.placed[a].rect,result.placed[b].rect,2),false);
 });

 test("One-hand zoom has a reversible scale and uses existing camera",()=>{
  const begin=view.indexOf("  function oneHandZoomTarget("),end=view.indexOf("  function bindOneHandZoom(",begin);
  const zoom=new Function(view.slice(begin,end)+"\nreturn oneHandZoomTarget;")();
  assert.equal(zoom(5,120),10);
  assert.equal(zoom(10,-120),5);
  assert.equal(zoom(5,0),5);
  assert.match(view,/requestCameraZoom\(mount,oneHandZoomTarget/);
  assert.match(view,/setPointerCapture\(event.pointerId\)/);
  assert.match(view,/mount\.requestFullscreen\(\)\.catch/);
  assert.match(mobile,/data-spacetime-focus="true"/);
 });

 test("Fragmented horizontal capacity recovers names without changing historical Y or losing accepted identities",()=>{
  const opts={"labelHeight":22,"borrowHorizontalSpace":true,"preserveFullTextWidth":true,"keepBorrowedCenterInHome":true,"recoverDeferredWithConnectedBorrow":true,"gap":2};
  const labs=[{"person_id":"a","text":"a","width":70,"anchor_x":100,"anchor_y":50,"min_left":80,"max_right":180,"home_min_left":80,"home_max_right":180},{"person_id":"b","text":"b","width":70,"anchor_x":130,"anchor_y":50,"min_left":90,"max_right":190,"home_min_left":90,"home_max_right":190},{"person_id":"c","text":"c","width":70,"anchor_x":160,"anchor_y":50,"min_left":100,"max_right":200,"home_min_left":100,"home_max_right":200}];
  const before=engine.packLabels(labs,{width:220,height:100},opts);
  const after=engine.packLabels(labs,{width:220,height:100},{...opts,recoverFragmentedNames:true});
  assert.equal(before.placed.length,2); assert.equal(after.placed.length,3); assert.equal(after.deferred.length,0);
  assert.ok(before.placed.every(a=>after.placed.some(b=>a.person_id===b.person_id)));
  for(const label of after.placed){assert.equal(label.label_y,50);assert.equal(label.width,70);}
  for(let i=0;i<after.placed.length;i++)for(let j=i+1;j<after.placed.length;j++)assert.equal(engine.rectanglesOverlap(after.placed[i].rect,after.placed[j].rect,2),false);
  const selected=labs.map(l=>({...l,forced:l.person_id==="a"}));
  const old=engine.packLabels(selected,{width:220,height:100},opts);
  const fixed=engine.packLabels(selected,{width:220,height:100},{...opts,recoverFragmentedNames:true});
  assert.deepEqual(fixed.placed.find(l=>l.person_id==="a").rect,old.placed.find(l=>l.person_id==="a").rect);
  const impossible=engine.packLabels(labs,{width:140,height:100},{...opts,recoverFragmentedNames:true});
  assert.ok(impossible.deferred.length>0);
 });

test("Empty viewport recovery targets a reviewed Activity interval, not a distant Person representative", () => {
  const begin=view.indexOf("  function nearestReviewedRailTarget(");
  const end=view.indexOf("  function selectedRailTracks(",begin);
  assert.ok(begin>0 && end>begin);
  const nearest=new Function(view.slice(begin,end)+"\nreturn nearestReviewedRailTarget;")();
  const segment=(x,start,end)=>({x_anchor:x,start_ordinal:start,end_ordinal:end});
  const tracks=[{person_id:"near",primary_segments:[segment(.31,800,950),segment(.31,110,160)]},
    {person_id:"far",primary_segments:[segment(.55,120,140)]},
    {person_id:"invalid",primary_segments:[segment(.1,null,150)]}];
  const geometry={geometryForSegment:()=>null};
  const projection={yForOrdinal:n=>n};
  const rect={visible_left:100,visible_top:100,visible_width:200,visible_height:100};
  const result=nearest(tracks,projection,null,1000,rect,geometry);
  assert.deepEqual(result,{person_id:"near",x:310,y:150,hasVisibleRail:false});
  const visible=nearest(tracks,projection,null,1000,{...rect,visible_left:120},geometry);
  assert.equal(visible.hasVisibleRail,true);
  assert.equal(nearest([],projection,null,1000,rect,geometry),null);
});
test("Fresh entry alone can recover blank camera; filtered offscreen matches retain explicit recovery",()=>{
  assert.match(view,/const initialCamera = cameraCenterOrdinal == null && !explorationState && !canResumeExploration/);
  assert.match(view,/if \(initialCamera\) recoverEmptyCamera/);
  assert.match(view,/onlyWhenEmpty && nearest\.hasVisibleRail/);
  assert.match(view,/personItems\.length > 0 \|\| \(Boolean\(state\.needle\) && !state\.projectedTracks\.length\)/);
  assert.match(view,/recoverEmptyCamera\(activeScroll,projection,visibleTracks,presentation,contentWidth,timelineHeight,false\)/);
});

 test("Offscreen direction references the selected real Activity and disappears when visible",()=>{
  const begin=view.indexOf("  function selectedRailTracks("),end=view.indexOf("  function recoverEmptyCamera(",begin);
  const api=new Function(view.slice(begin,end)+"\nreturn {selectedRailTracks,offscreenRailDirection};")();
  const tracks=[{person_id:"a",primary_segments:[{activity_id:"a1"},{activity_id:"a2"}]},{person_id:"b",primary_segments:[{activity_id:"b1"}]}];
  assert.deepEqual(api.selectedRailTracks(tracks,"a","a2")[0].primary_segments,[{activity_id:"a2"}]);
  assert.equal(api.selectedRailTracks(tracks,"unknown",null).length,0);
  const rect={visible_left:100,visible_top:100,visible_width:200,visible_height:100};
  assert.equal(api.offscreenRailDirection({x:50,y:220,hasVisibleRail:false},rect).arrow,"↙");
  assert.equal(api.offscreenRailDirection({x:150,y:90,hasVisibleRail:false},rect).arrow,"↑");
  assert.equal(api.offscreenRailDirection({x:150,y:130,hasVisibleRail:true},rect),null);
 });

test("Explicit political reading can recover captions without changing rails or losing the selected name",()=>{
  const begin=view.indexOf("  function polityViewportKey("),end=view.indexOf("  function renderLabels(",begin);
  const render=new Function("text","polityLabel","runtime","selectedPersonId","selectedActivityId","escapeHtml","periodLabel",view.slice(begin,end)+"\nreturn renderActivityGlyphs;")(
    v=>String(v??""),a=>a.polity.display_name,()=>({
      uncertainty:{precisionClass:()=>"is-place"},
      presentationLayout:{geometryForSegment:(_,seg)=>({rail_x:seg.x_anchor*260,band_left:0,band_right:260,label_left:0,band_code:"east_asia",label_side:"right"})},
      labelEngine:engine
    }),"selected","a1",String,()=>"period");
  const make=(id,name,x)=>({...item(id,name,x,50),label_zone_left:0,label_zone_right:260,presentation_band_left:0,presentation_band_right:260});
  const items=[make("selected","시부사와 에이이치",4),make("other","이토 히로부미",150)];
  const rect={visible_left:0,visible_top:0,visible_width:260,visible_height:100};
  const tracks=items.map((i,j)=>({...i.track,primary_segments:[{activity_id:j?"a2":"a1",x_anchor:j?.60:.015,start_ordinal:49,end_ordinal:51,activity:{polity:{id:j?"p2":"p1",display_name:j?"일본":"조선"}}}]}));
  const before=JSON.stringify(tracks),projection={yForOrdinal:n=>n};
  const names=pack(items,100,260,false,rect);
  const baseline=render(tracks,projection,260,0,{},null,names,rect);
  const preferred=render(tracks,projection,260,0,{},null,{placed:names.placed.filter(l=>l.person_id==="selected")},rect);
  const repacked=pack(items,100,260,false,rect,preferred.rects);
  assert.equal(names.placed.length,2);
  assert.equal(baseline.rects.length,0);
  assert.equal(preferred.rects.length,2);
  assert.deepEqual(repacked.placed.map(l=>l.person_id),["selected"]);
  assert.deepEqual(repacked.deferred.map(l=>l.person_id),["other"]);
  assert.equal(repacked.placed[0].label_y,50);
  assert.equal(JSON.stringify(tracks),before);
  assert.ok(preferred.rects.every(r=>!engine.rectanglesOverlap(r,repacked.placed[0].rect,2)));
  assert.match(view,/else if \(polityFocus && keepsSelected\)/);
  assert.match(view,/polityPanel\.hidden = unplaced\.length === 0 && !polityFocus/);
  assert.match(view,/id="spacetimePolityFocusToggle"/);
});
