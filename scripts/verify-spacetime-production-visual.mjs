import fs from "node:fs";
import path from "node:path";
import { DENSE_WINDOWS, interpolateYearTickY, centeredWorldScrollTarget } from "./spacetime-dense-viewport-plan.mjs";
import { activityLinkedMeanwhileIsConsistent } from "./spacetime-visual-interaction-contract.mjs";
import { verifyUi07DesktopJourney, verifyUi07MobileJourney } from "./verify-ui07-production-journey.mjs";

const DEBUG_URL = process.env.ATLAS_CDP_URL || "http://127.0.0.1:9222";
const PRODUCTION_URL = process.env.ATLAS_PRODUCTION_URL || "https://atlas-person-db.vercel.app/#atlas-spacetime";
const EXPECTED_RUNTIME_SHA = process.env.ATLAS_EXPECTED_RUNTIME_SHA || "d8e8fa3f56419223bb3a67427de9b68cb0ea10a8";
const OUT_DIR = process.env.ATLAS_VISUAL_OUT_DIR || "artifacts/spacetime-visual-acceptance";
const VIEWPORT = Object.freeze({ width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false });
const MOBILE_VIEWPORT = Object.freeze({ width: 390, height: 844, deviceScaleFactor: 1, mobile: true });

fs.mkdirSync(OUT_DIR, { recursive: true });

function sleep(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }

async function jsonFetch(url, options = {}) {
  const response = await fetch(url, options);
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  return response.json();
}

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
  }
  async ready() {
    if (this.ws.readyState === WebSocket.OPEN) return;
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("CDP websocket open timeout")), 10000);
      this.ws.addEventListener("open", () => { clearTimeout(timer); resolve(); }, { once: true });
      this.ws.addEventListener("error", (event) => { clearTimeout(timer); reject(event.error || new Error("CDP websocket error")); }, { once: true });
    });
    this.ws.addEventListener("message", (event) => {
      const message = JSON.parse(String(event.data));
      if (message.id && this.pending.has(message.id)) {
        const { resolve, reject } = this.pending.get(message.id);
        this.pending.delete(message.id);
        if (message.error) reject(new Error(`${message.error.code}: ${message.error.message}`));
        else resolve(message.result || {});
        return;
      }
      if (message.method) {
        for (const fn of this.listeners.get(message.method) || []) fn(message.params || {});
      }
    });
  }
  on(method, fn) {
    if (!this.listeners.has(method)) this.listeners.set(method, new Set());
    this.listeners.get(method).add(fn);
    return () => this.listeners.get(method)?.delete(fn);
  }
  call(method, params = {}) {
    const id = this.nextId++;
    const payload = JSON.stringify({ id, method, params });
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(payload);
    });
  }
  close() { this.ws.close(); }
}

async function evaluate(client, expression) {
  const result = await client.call("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true,
    userGesture: true
  });
  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text || "Runtime.evaluate failed");
  }
  return result.result?.value;
}

async function waitFor(client, expression, timeoutMs = 60000, intervalMs = 250) {
  const started = Date.now();
  let lastValue;
  while (Date.now() - started < timeoutMs) {
    try {
      lastValue = await evaluate(client, expression);
      if (lastValue) return lastValue;
    } catch {}
    await sleep(intervalMs);
  }
  throw new Error(`Timed out waiting for: ${expression}; last=${JSON.stringify(lastValue)}`);
}

async function screenshot(client, name) {
  const result = await client.call("Page.captureScreenshot", {
    format: "png",
    fromSurface: true,
    captureBeyondViewport: false
  });
  const file = path.join(OUT_DIR, name);
  fs.writeFileSync(file, Buffer.from(result.data, "base64"));
  return file;
}

function assert(condition, message, details = null) {
  if (!condition) {
    const error = new Error(message);
    error.details = details;
    throw error;
  }
}

function normalizedBandGeometry(rows) {
  const total = Math.max(...rows.map((row) => Number(row.left) + Number(row.width)));
  return rows.map((row) => ({
    text: row.text,
    left: Number(row.left) / total,
    width: Number(row.width) / total
  }));
}

function assertNormalizedGeometryInvariant(a, b, label) {
  assert(a.length === b.length, `${label} band count changed across zoom`, { a, b });
  const na = normalizedBandGeometry(a);
  const nb = normalizedBandGeometry(b);
  for (let i = 0; i < na.length; i++) {
    assert(na[i].text === nb[i].text, `${label} identity/order changed across zoom`, { a:na[i], b:nb[i] });
    assert(Math.abs(na[i].left - nb[i].left) < 2e-5, `${label} normalized left changed across zoom`, { a:na[i], b:nb[i] });
    assert(Math.abs(na[i].width - nb[i].width) < 2e-5, `${label} normalized width changed across zoom`, { a:na[i], b:nb[i] });
  }
}

const overlapCode = `
(elements) => {
  const rows = elements
    .filter((el) => {
      const r = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && Number(style.opacity) > 0.02 &&
        r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight;
    })
    .map((el) => {
      const r = el.getBoundingClientRect();
      return { left:r.left, top:r.top, right:r.right, bottom:r.bottom, text:(el.textContent||"").trim() };
    });
  const overlaps = [];
  for (let i=0;i<rows.length;i++) for (let j=i+1;j<rows.length;j++) {
    const a=rows[i], b=rows[j];
    const w=Math.min(a.right,b.right)-Math.max(a.left,b.left);
    const h=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);
    if (w > 0.5 && h > 0.5) overlaps.push({a:a.text,b:b.text,w,h});
  }
  return { count:overlaps.length, overlaps };
}`;

const globalPlaceOverlapCode = `
(elements) => {
  // Inspect every reviewed Place marker, including offscreen X positions.
  // The older generic overlap probe only checked the visible viewport.
  const rows = elements.filter((el) => {
    const r = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && Number(style.opacity) > 0.02;
  }).map((el) => {
    const r = el.getBoundingClientRect();
    return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,text:(el.textContent||"").trim()};
  });
  const overlaps = [];
  for (let i=0;i<rows.length;i++) for (let j=i+1;j<rows.length;j++) {
    const a=rows[i], b=rows[j];
    const width=Math.min(a.right,b.right)-Math.max(a.left,b.left);
    const height=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);
    if (width > 0.5 && height > 0.5) overlaps.push({a:a.text,b:b.text,width,height});
  }
  return {count:overlaps.length,overlaps};
}`;

const bandContainmentCode = `
(labels,bands,rails) => {
  const bandMap = new Map(bands.map((el) => {
    const left = parseFloat(el.style.left);
    const width = parseFloat(el.style.width);
    return [el.dataset.spacetimeBand || "", { left, right:left+width, width }];
  }).filter(([code,row]) => code && Number.isFinite(row.left) && Number.isFinite(row.width)));
  const labelViolations = labels.map((el) => {
    const band = bandMap.get(el.dataset.spacetimeBand || "");
    const left = parseFloat(el.style.left), width = parseFloat(el.style.width);
    if (!band || !Number.isFinite(left) || !Number.isFinite(width)) return null;
    return left < band.left - 0.5 || left + width > band.right + 0.5
      ? { text:(el.textContent||"").trim(), band:el.dataset.spacetimeBand, left, width, band_left:band.left, band_right:band.right }
      : null;
  }).filter(Boolean);
  const corridorRails = rails.filter((el) => el.dataset.spacetimeRailBasis === "presentation_corridor");
  const railViolations = corridorRails.map((el) => {
    const band = bandMap.get(el.dataset.spacetimeBand || "");
    const x = parseFloat(el.style.left);
    if (!band || !Number.isFinite(x)) return null;
    return x < band.left - 0.5 || x > band.left + band.width * 0.45 + 0.5
      ? { band:el.dataset.spacetimeBand, x, band_left:band.left, band_width:band.width }
      : null;
  }).filter(Boolean);
  return {
    label_violation_count:labelViolations.length,
    label_violations:labelViolations,
    corridor_rail_count:corridorRails.length,
    rail_violation_count:railViolations.length,
    rail_violations:railViolations
  };
}`;

const labelAssociationCode = `
(labels, markers, rails) => {
  // The display label may borrow another subregion. Its origin tick must
  // still identify the same Person and its actual historical activity rail.
  const violations = [];
  const markerByPerson = new Map();
  const railByPerson = new Map();
  for (const rail of rails) {
    const id = rail.dataset.spacetimePerson;
    if (!id) continue;
    if (!railByPerson.has(id)) railByPerson.set(id, []);
    railByPerson.get(id).push(rail);
  }
  for (const marker of markers) {
    const id = marker.dataset.spacetimePerson;
    if (!id || markerByPerson.has(id)) {
      violations.push({ person_id:id || null, reason:"missing_or_duplicate_marker_person_id" });
      continue;
    }
    markerByPerson.set(id, marker);
  }
  const borrowed = labels.filter(el => el.dataset.spacetimeLabelBorrowed === "true");
  const borrowedIds = new Set(borrowed.map(el => el.dataset.spacetimePerson));
  for (const label of borrowed) {
    const id = label.dataset.spacetimePerson;
    const marker = markerByPerson.get(id);
    if (!marker) { violations.push({person_id:id,reason:"borrowed_name_missing_home_marker"}); continue; }
    const m = marker.getBoundingClientRect();
    const l = label.getBoundingClientRect();
    const markerCenterX = (m.left + m.right) / 2;
    const markerCenterY = (m.top + m.bottom) / 2;
    const railsForPerson = railByPerson.get(id) || [];
    if (!railsForPerson.length) {
      violations.push({person_id:id,reason:"home_marker_without_person_rail"});
      continue;
    }
    const closestRailDistance = Math.min(...railsForPerson.map(rail => {
      const r = rail.getBoundingClientRect();
      return Math.abs((r.left + r.right) / 2 - markerCenterX);
    }));
    if (closestRailDistance > 2) violations.push({person_id:id,reason:"home_marker_not_on_person_rail",distance_px:closestRailDistance});
    const bottomGap = Math.abs(markerCenterY - l.bottom);
    if (bottomGap > 2) violations.push({person_id:id,reason:"home_marker_not_on_label_bottom",distance_px:bottomGap});
  }
  for (const id of markerByPerson.keys()) {
    if (!borrowedIds.has(id)) violations.push({person_id:id,reason:"orphan_home_marker"});
  }
  for (const label of labels) {
    if (label.dataset.spacetimeLabelBorrowed !== "true" && label.dataset.spacetimeLabelBorrowed !== "false")
      violations.push({person_id:label.dataset.spacetimePerson || null,reason:"missing_borrowed_classification"});
  }
  return {label_count:labels.length,borrowed_count:borrowed.length,marker_count:markers.length,
    linked_count:borrowed.length-violations.filter(v=>v.reason==="borrowed_name_missing_home_marker").length,
    violation_count:violations.length,violations:violations.slice(0,30)};
}
`;


/* Exactly bounded existing-session Chrome sampling: 16 targeted windows per
 * zoom, 4 screenshots total. The historical X/Y axes are read-only. */
async function captureDenseWindows(client, zoom, {mobile=false, windows=DENSE_WINDOWS, verifyOverflow=true}={}) {
  const before = await evaluate(client, `(() => {
    const s=document.querySelector(".spacetime-scroll");
    const canvas=s?.querySelector(".spacetime-canvas");
    if(!s||!canvas) return null;
    const ticks=[...document.querySelectorAll(".spacetime-year-axis span[data-spacetime-year]")].map(el=>({
      year:Number(el.dataset.spacetimeYear), y:parseFloat(el.style.top)
    }));
    const bands=[...document.querySelectorAll(".spacetime-region-head-layer.is-subregion .spacetime-region-head-band[data-spacetime-band]")].map(el=>({
      code:el.dataset.spacetimeBand,left:parseFloat(el.style.left),width:parseFloat(el.style.width)
    }));
    return {left:s.scrollLeft,top:s.scrollTop,ticks,bands,
      canvasLeft:canvas.offsetLeft,canvasTop:canvas.offsetTop,
      clientWidth:s.clientWidth,clientHeight:s.clientHeight,
      scrollWidth:s.scrollWidth,scrollHeight:s.scrollHeight};
  })()`);
  assert(before && before.ticks.length >= 2, "Dense historical probe could not read the real uniform time axis", before);
  const samples=[];
  const screenshots=[];
  for(const window of windows){
    const band=before.bands.find(item=>item.code===window.subregion);
    assert(band && band.width>0,"Dense historical probe is missing reviewed subregion "+window.subregion,band);
    for(const year of window.years){
      const y=interpolateYearTickY(before.ticks,year);
      const target=centeredWorldScrollTarget({
        worldX:band.left+band.width/2,worldY:y,
        canvasLeft:before.canvasLeft,canvasTop:before.canvasTop,
        clientWidth:before.clientWidth,clientHeight:before.clientHeight,
        scrollWidth:before.scrollWidth,scrollHeight:before.scrollHeight
      });
      const actual=await evaluate(client,`(() => {
        const s=document.querySelector(".spacetime-scroll");
        s.scrollLeft=${target.left};
        s.scrollTop=${target.top};
        s.dispatchEvent(new Event("scroll"));
        return {left:s.scrollLeft,top:s.scrollTop};
      })()`);
      await sleep(210);
      const observed=await evaluate(client,`(() => {
        const q=s=>document.querySelector(s);
        const qa=s=>[...document.querySelectorAll(s)];
        const scroll=q(".spacetime-scroll"),canvas=q(".spacetime-canvas");
        const sr=scroll.getBoundingClientRect();
        const axis=Number(canvas?.offsetLeft)||0, header=Number(canvas?.offsetTop)||0;
        const viewport={left:sr.left+scroll.clientLeft+axis,top:sr.top+scroll.clientTop+header,
          right:sr.left+scroll.clientLeft+scroll.clientWidth,
          bottom:sr.top+scroll.clientTop+scroll.clientHeight};
        const intersects=el=>{
          const r=el.getBoundingClientRect();
          return Math.min(r.right,viewport.right)-Math.max(r.left,viewport.left)>0.5
            && Math.min(r.bottom,viewport.bottom)-Math.max(r.top,viewport.top)>0.5;
        };
        const ids=selector=>[...new Set(qa(selector).filter(intersects)
          .filter(el=>Number(getComputedStyle(el).opacity)>0.02)
          .map(el=>el.dataset.spacetimePerson).filter(Boolean))].sort();
        const rails=ids(".spacetime-track-rail"),names=ids(".spacetime-track-label");
        const railPolities=[...new Set(qa(".spacetime-track-rail").filter(intersects).filter(el=>Number(getComputedStyle(el).opacity)>0.02).map(el=>el.dataset.spacetimePolityKey).filter(Boolean))];
        const glyphs=qa(".spacetime-activity-glyph");
        const polityLabels=glyphs.map(el=>el.dataset.spacetimePolityKey);
        const polityFallback=qa("[data-spacetime-index-polity]").map(el=>el.dataset.spacetimeIndexPolity);
        const polityAccounted=new Set([...polityLabels,...polityFallback]);
        const polity={visible_count:railPolities.length,direct_count:polityLabels.length,fallback_count:polityFallback.length,
          missing:railPolities.filter(id=>!polityAccounted.has(id)),
          extra:[...polityAccounted].filter(id=>!railPolities.includes(id)),
          duplicates:polityLabels.length+polityFallback.length-polityAccounted.size,
          clipped:glyphs.filter(el=>{const s=el.querySelector("span");return s&&s.scrollWidth>s.clientWidth+1}).map(el=>el.dataset.spacetimePolityKey),
          fallback_visible:!q("#spacetimeViewportPolities")?.hidden,
          annotation_overlap:(${overlapCode})([...qa(".spacetime-track-label"),...glyphs]).count
        };
        const overflowButtons=qa(".spacetime-overflow-person[data-spacetime-overflow-person]");
        const overflowIds=overflowButtons.map(el=>el.dataset.spacetimeOverflowPerson).filter(Boolean);
        const overflowUnique=[...new Set(overflowIds)];
        const overflowDetails=q("#spacetimeNameOverflow");
        const overflowSummaryVisible=Boolean(overflowDetails && !overflowDetails.hidden
          && getComputedStyle(overflowDetails).display!=="none");
        const overlap=(${overlapCode})(qa(".spacetime-track-label"));
        const labelAssociation=(${labelAssociationCode})(
          qa(".spacetime-track-label"),qa(".spacetime-label-home-anchor"),qa(".spacetime-track-rail"));
        return {
          polity,
          person_count:Number(q("#spacetimeDomPersonCount")?.textContent||0),
          label_count:Number(q("#spacetimeDomLabelCount")?.textContent||0),
          deferred_count:Number(q("#spacetimeDeferredLabelCount")?.textContent||0),
          overflow_item_count:overflowButtons.length,
          overflow_unique_count:overflowUnique.length,
          overflow_summary_visible:overflowSummaryVisible,
          visible_rail_count:rails.length, visible_label_count:names.length,
          missingVisibleLabelPersonIds:rails.filter(id=>!names.includes(id)),
          extraVisibleLabelPersonIds:names.filter(id=>!rails.includes(id)),
          unaccountedVisiblePersonIds:rails.filter(id=>!names.includes(id)&&!overflowUnique.includes(id)),
          duplicateCanvasOverflowIds:names.filter(id=>overflowUnique.includes(id)),
          overlap_count:overlap.count,overlap_pairs:overlap.overlaps.slice(0,3),
          labelAssociation:{
            borrowed_count:labelAssociation.borrowed_count,
            linked_count:labelAssociation.linked_count,
            violation_count:labelAssociation.violation_count,
            violations:labelAssociation.violations.slice(0,4)
          },
          min_font_px:qa(".spacetime-track-label").reduce((min,el)=>
            Math.min(min,parseFloat(getComputedStyle(el).fontSize)||Infinity),Infinity)
        };
      })()`);
      const issues=[];
      // The dense overflow count is never falsified. Full names still fit
      // directly on the canvas whenever geometry permits; otherwise every
      // deferred Person must remain individually discoverable/selectable.
      if(observed.label_count+observed.overflow_item_count!==observed.person_count)
        issues.push("unaccounted Person in canvas or full-name index");
      if(observed.overflow_item_count!==observed.deferred_count
         ||observed.overflow_unique_count!==observed.overflow_item_count)
        issues.push("deferred name/overflow identity mismatch");
      if(observed.deferred_count>0&&!observed.overflow_summary_visible)
        issues.push("dense overflow index is hidden");
      if(observed.overlap_count!==0) issues.push("overlapping Person names");
      if(observed.unaccountedVisiblePersonIds.length||observed.duplicateCanvasOverflowIds.length
         ||observed.extraVisibleLabelPersonIds.length)
        issues.push("Person visible rail/label/overflow identity mismatch");
      if(observed.labelAssociation.violation_count!==0) issues.push("Person origin marker/rail association");
      if(observed.label_count>0 && observed.min_font_px<13.5)
        issues.push("name font silently shrunk");
      if(observed.polity.missing.length||observed.polity.extra.length||observed.polity.duplicates) issues.push("political identity mismatch");
      if(observed.polity.fallback_count>0&&!observed.polity.fallback_visible) issues.push("political fallback hidden");
      if(observed.polity.clipped.length||observed.polity.annotation_overlap) issues.push("political caption clipping or overlap");
      const sample={zoom,area:window.area,subregion:window.subregion,year,
        target,actual, ...observed,issues};
      samples.push(sample);
      if((window.subregion==="western-europe"&&year===1900)
        ||(window.subregion==="china"&&year===1700)){
        const filename=`spacetime-dense-${mobile?"mobile-":""}${zoom}-${window.subregion}-${year}.png`;
        await screenshot(client,filename);
        screenshots.push(filename);
      }
    }
  }
  // End-to-end accessible Person selection from a crowded viewport.
  // This is a user-driven selection (not a silent zoom/recenter).
  const chosen=verifyOverflow ? await evaluate(client,`(() => {
    const button=document.querySelector("#spacetimeNameOverflowList [data-spacetime-overflow-person]");
    if(!button) return null;
    const personId=button.dataset.spacetimeOverflowPerson;
    const disclosure=document.querySelector("#spacetimeNameOverflow");
    if(disclosure) disclosure.open=true;
    button.focus({preventScroll:true});
    if(document.activeElement!==button) throw new Error("Dense Person overflow item must be keyboard-focusable");
    button.click();
    return personId;
  })()`) : null;
  let overflowNavigation=null;
  if(chosen){
    await waitFor(client,"Boolean(document.querySelector('#spacetimeInspector:not(.is-empty)'))",10000);
    const selected=await waitFor(client,
      "Array.from(document.querySelectorAll('.spacetime-track-label.is-selected')).some(el=>el.dataset.spacetimePerson==="+JSON.stringify(chosen)+")",
      10000);
    const focusEvidence=await evaluate(client,`(() => {
      const active=document.activeElement;
      const inspectorName=document.querySelector("#spacetimeInspector [data-spacetime-inspector-name]");
      const disclosure=document.querySelector("#spacetimeNameOverflow");
      return {
        inspector_person_id:inspectorName?.dataset?.spacetimeInspectorName || null,
        focus_is_inspector_name:Boolean(active && inspectorName && active===inspectorName),
        disclosure_still_open:Boolean(disclosure?.open),
        active_element:active?.outerHTML?.slice(0,160) || null
      };
    })()`);
    assert(focusEvidence.inspector_person_id===chosen && focusEvidence.focus_is_inspector_name,
      "Dense overflow Person selection lost the keyboard focus destination",focusEvidence);
    assert(focusEvidence.disclosure_still_open,
      "Dense overflow disclosure unexpectedly collapsed when its Person was selected",focusEvidence);
    overflowNavigation={person_id:chosen,inspector_open:true,selected_person_name_visible:Boolean(selected),
      keyboard_focus_restored:focusEvidence.focus_is_inspector_name,
      disclosure_still_open:focusEvidence.disclosure_still_open};
    await evaluate(client,"document.querySelector('#spacetimeClearPerson')?.click()");
    await waitFor(client,"Boolean(document.querySelector('#spacetimeInspector.is-empty'))",10000);
  }
  await evaluate(client,`(() => {
    const s=document.querySelector(".spacetime-scroll");
    s.scrollLeft=${before.left};
    s.scrollTop=${before.top};
    s.dispatchEvent(new Event("scroll"));
    return true;
  })()`);
  await sleep(400);
  return {zoom,mobile,windows:samples,screenshots,overflow_navigation:overflowNavigation,
    observed_areas:[...new Set(samples.filter(s=>s.person_count>0).map(s=>s.area))],
    failures:samples.filter(s=>s.issues.length).map(s=>({
      subregion:s.subregion,year:s.year,zoom:s.zoom,issues:s.issues,
      person_count:s.person_count,label_count:s.label_count,
      deferred_count:s.deferred_count,overlap_count:s.overlap_count,
      association_violations:s.labelAssociation.violations,polity:s.polity
    }))};
}

async function collect500(client) {
  return evaluate(client, `(() => {
    const q=(s)=>document.querySelector(s);
    const qa=(s)=>[...document.querySelectorAll(s)];
    const rect=(el)=>{const r=el.getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height};};
    const style=(el)=>getComputedStyle(el);
    const macro=qa(".spacetime-region-head-layer.is-macro .spacetime-region-head-band").map(el=>({left:parseFloat(el.style.left),width:parseFloat(el.style.width),text:(el.textContent||"").trim()}));
    const sub=qa(".spacetime-region-head-layer.is-subregion .spacetime-region-head-band").map(el=>({left:parseFloat(el.style.left),width:parseFloat(el.style.width),text:(el.textContent||"").trim()}));
    const workspace=q(".spacetime-workspace"), frame=q(".spacetime-frame"), sidecar=q(".spacetime-sidecar"), inspector=q("#spacetimeInspector"), minimapSurface=q(".spacetime-minimap-surface");
    const placeLayer=q(".spacetime-region-head-layer.is-place");
    const header=q(".spacetime-region-head"), corner=q(".spacetime-sticky-corner"), scroll=q(".spacetime-scroll");
    const labelOverlap=(${overlapCode})(qa(".spacetime-track-label"));
    const bandContainment=(${bandContainmentCode})(qa(".spacetime-track-label"),qa(".spacetime-region-head-band[data-spacetime-band]"),qa(".spacetime-track-rail"));
    const labelAssociation=(${labelAssociationCode})(qa(".spacetime-track-label"),qa(".spacetime-label-home-anchor"),qa(".spacetime-track-rail"));
    const dataViewport=(() => {
      const sr=scroll.getBoundingClientRect();
      const clientLeft=Number(scroll.clientLeft)||0;
      const clientTop=Number(scroll.clientTop)||0;
      const axis=Number(q(".spacetime-canvas")?.offsetLeft)||0;
      const header=Number(q(".spacetime-canvas")?.offsetTop)||0;
      return {
        left:sr.left+clientLeft+axis,
        top:sr.top+clientTop+header,
        right:sr.left+clientLeft+Number(scroll.clientWidth||0),
        bottom:sr.top+clientTop+Number(scroll.clientHeight||0)
      };
    })();
    const intersects=(r,v)=>Math.min(r.right,v.right)-Math.max(r.left,v.left)>0.5&&Math.min(r.bottom,v.bottom)-Math.max(r.top,v.top)>0.5;
    const visiblePersonIds=(selector)=>[...new Set(qa(selector).filter(el=>intersects(el.getBoundingClientRect(),dataViewport)&&Number(style(el).opacity)>0.02).map(el=>el.dataset.spacetimePerson).filter(Boolean))].sort();
    const visibleRailPersonIds=visiblePersonIds(".spacetime-track-rail");
    const visibleLabelPersonIds=visiblePersonIds(".spacetime-track-label");
    const missingVisibleLabelPersonIds=visibleRailPersonIds.filter(id=>!visibleLabelPersonIds.includes(id));
    const extraVisibleLabelPersonIds=visibleLabelPersonIds.filter(id=>!visibleRailPersonIds.includes(id));
    return {
      viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio},
      visibleRailGeometry:qa(".spacetime-track-rail").filter(el=>intersects(el.getBoundingClientRect(),dataViewport)).map(el=>({personId:el.dataset.spacetimePerson,activityId:el.dataset.spacetimeActivity,rect:rect(el),label:el.title||null})),
      visibleNameGeometry:qa(".spacetime-track-label").map(el=>({personId:el.dataset.spacetimePerson,text:el.textContent,rect:rect(el)})),
      dataViewport,
      zoom:(q("#spacetimeCameraZoomValue")?.textContent||"").trim(),
      spatialStage:qa(".spacetime-status-row span").map(x=>(x.textContent||"").trim()).find(x=>x.endsWith("공간축"))||null,
      placeOpacity:Number(style(placeLayer).opacity),
      macroOpacity:Number(style(q(".spacetime-region-head-layer.is-macro")).opacity),
      subregionOpacity:Number(style(q(".spacetime-region-head-layer.is-subregion")).opacity),
      reviewedPlaceBindingCount:Array.isArray(window.ATLAS_PERSON_SPACETIME_SPATIAL_COMPILE?.REVIEWED_PLACE_BINDINGS)
        ? window.ATLAS_PERSON_SPACETIME_SPATIAL_COMPILE.REVIEWED_PLACE_BINDINGS.length
        : 0,
      reviewedDisplayPlaceCount:(() => {
        const spatial=window.ATLAS_PERSON_SPACETIME_SPATIAL_COMPILE;
        const semantic=window.ATLAS_PERSON_SPACETIME_SEMANTIC_AXIS;
        const axis=window.ATLAS_PERSON_SPACETIME_SPACE_AXIS;
        if (!Array.isArray(spatial?.REVIEWED_PLACE_BINDINGS) || !semantic?.buildReviewedPlaceGeometry || !axis?.createSpatialContinuum) return 0;
        const width=Math.max(1, parseFloat(header?.style?.width) || header?.getBoundingClientRect?.().width || 1);
        return semantic.buildReviewedPlaceGeometry(spatial.REVIEWED_PLACE_BINDINGS, axis.createSpatialContinuum(), width).length;
      })(),
      placeMarkerCount:qa(".spacetime-place-head-marker").length,
      placeSourceCount:qa(".spacetime-place-head-marker").reduce((sum,el)=>sum+Number(el.dataset.spacetimePlaceCount||1),0),
      placeVisibleCount:Number(style(placeLayer).opacity) > 0.02 ? qa(".spacetime-place-head-marker").filter(el=>Number(style(el).opacity) > 0.02).length : 0,
      macro, sub,
      workspaceRect:rect(workspace),
      frameRect:rect(frame),
      sidecarRect:rect(sidecar),
      inspectorRect:rect(inspector),
      inspectorEmpty:Boolean(inspector?.classList.contains("is-empty")),
      minimapSurfaceRect:rect(minimapSurface),
      workspaceGrid:style(workspace).gridTemplateColumns,
      sidecarPosition:style(sidecar).position,
      inspectorPosition:style(inspector).position,
      headerHeight:rect(header).height,
      cornerWidth:rect(corner).width,
      cornerHeight:rect(corner).height,
      scrollHeight:rect(scroll).height,
      scrollOverflowX:style(scroll).overflowX,
      scrollOverflowY:style(scroll).overflowY,
      domPersonCount:Number((q("#spacetimeDomPersonCount")?.textContent||"0").trim())||0,
      domLabelCount:Number((q("#spacetimeDomLabelCount")?.textContent||"0").trim())||0,
      deferredLabelCount:Number((q("#spacetimeDeferredLabelCount")?.textContent||"0").trim())||0,
      visibleRailPersonIds,
      visibleLabelPersonIds,
      missingVisibleLabelPersonIds,
      extraVisibleLabelPersonIds,
      labelOverlap,
      labelAssociation,
      bandContainment
    };
  })()`);
}

async function collect1500(client, geometry500) {
  return evaluate(client, `(() => {
    const q=(s)=>document.querySelector(s);
    const qa=(s)=>[...document.querySelectorAll(s)];
    const style=(el)=>getComputedStyle(el);
    const rect=(el)=>{const r=el.getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height,text:(el.textContent||"").trim()};};
    const macro=qa(".spacetime-region-head-layer.is-macro .spacetime-region-head-band").map(el=>({left:parseFloat(el.style.left),width:parseFloat(el.style.width),text:(el.textContent||"").trim()}));
    const sub=qa(".spacetime-region-head-layer.is-subregion .spacetime-region-head-band").map(el=>({left:parseFloat(el.style.left),width:parseFloat(el.style.width),text:(el.textContent||"").trim()}));
    const placeLayer=q(".spacetime-region-head-layer.is-place");
    const markers=qa(".spacetime-place-head-marker");
    const placeOverlap=(${overlapCode})(markers);
    const placeGlobalOverlap=(${globalPlaceOverlapCode})(markers);
    const labelOverlap=(${overlapCode})(qa(".spacetime-track-label"));
    const bandContainment=(${bandContainmentCode})(qa(".spacetime-track-label"),qa(".spacetime-region-head-band[data-spacetime-band]"),qa(".spacetime-track-rail"));
    const labelAssociation=(${labelAssociationCode})(qa(".spacetime-track-label"),qa(".spacetime-label-home-anchor"),qa(".spacetime-track-rail"));
    const scroll=q(".spacetime-scroll");
    const dataViewport=(() => {
      const sr=scroll.getBoundingClientRect();
      const clientLeft=Number(scroll.clientLeft)||0;
      const clientTop=Number(scroll.clientTop)||0;
      const axis=Number(q(".spacetime-canvas")?.offsetLeft)||0;
      const header=Number(q(".spacetime-canvas")?.offsetTop)||0;
      return {
        left:sr.left+clientLeft+axis,
        top:sr.top+clientTop+header,
        right:sr.left+clientLeft+Number(scroll.clientWidth||0),
        bottom:sr.top+clientTop+Number(scroll.clientHeight||0)
      };
    })();
    const intersects=(r,v)=>Math.min(r.right,v.right)-Math.max(r.left,v.left)>0.5&&Math.min(r.bottom,v.bottom)-Math.max(r.top,v.top)>0.5;
    const visiblePersonIds=(selector)=>[...new Set(qa(selector).filter(el=>intersects(el.getBoundingClientRect(),dataViewport)&&Number(style(el).opacity)>0.02).map(el=>el.dataset.spacetimePerson).filter(Boolean))].sort();
    const visibleRailPersonIds=visiblePersonIds(".spacetime-track-rail");
    const visibleLabelPersonIds=visiblePersonIds(".spacetime-track-label");
    const missingVisibleLabelPersonIds=visibleRailPersonIds.filter(id=>!visibleLabelPersonIds.includes(id));
    const extraVisibleLabelPersonIds=visibleLabelPersonIds.filter(id=>!visibleRailPersonIds.includes(id));
    return {
      zoom:(q("#spacetimeCameraZoomValue")?.textContent||"").trim(),
      spatialStage:qa(".spacetime-status-row span").map(x=>(x.textContent||"").trim()).find(x=>x.endsWith("공간축"))||null,
      placeOpacity:Number(style(placeLayer).opacity),
      reviewedPlaceBindingCount:Array.isArray(window.ATLAS_PERSON_SPACETIME_SPATIAL_COMPILE?.REVIEWED_PLACE_BINDINGS)
        ? window.ATLAS_PERSON_SPACETIME_SPATIAL_COMPILE.REVIEWED_PLACE_BINDINGS.length
        : 0,
      reviewedDisplayPlaceCount:(() => {
        const spatial=window.ATLAS_PERSON_SPACETIME_SPATIAL_COMPILE;
        const semantic=window.ATLAS_PERSON_SPACETIME_SEMANTIC_AXIS;
        const axis=window.ATLAS_PERSON_SPACETIME_SPACE_AXIS;
        if (!Array.isArray(spatial?.REVIEWED_PLACE_BINDINGS) || !semantic?.buildReviewedPlaceGeometry || !axis?.createSpatialContinuum) return 0;
        const width=Math.max(1, parseFloat(q(".spacetime-region-head")?.style?.width) || q(".spacetime-region-head")?.getBoundingClientRect?.().width || 1);
        return semantic.buildReviewedPlaceGeometry(spatial.REVIEWED_PLACE_BINDINGS, axis.createSpatialContinuum(), width).length;
      })(),
      placeMarkerCount:markers.length,
      placeSourceCount:markers.reduce((sum,el)=>sum+Number(el.dataset.spacetimePlaceCount||1),0),
      placeMarkers:markers.map(rect),
      placeOverlap,
      placeGlobalOverlap,
      domPersonCount:Number((q("#spacetimeDomPersonCount")?.textContent||"0").trim())||0,
      domLabelCount:Number((q("#spacetimeDomLabelCount")?.textContent||"0").trim())||0,
      deferredLabelCount:Number((q("#spacetimeDeferredLabelCount")?.textContent||"0").trim())||0,
      visibleRailPersonIds,
      visibleLabelPersonIds,
      missingVisibleLabelPersonIds,
      extraVisibleLabelPersonIds,
      labelOverlap,
      labelAssociation,
      bandContainment,
      macro,sub,
      uncertaintyCount:qa(".spacetime-spatial-uncertainty").length,
      geometry500:${JSON.stringify(geometry500)}
    };
  })()`);
}

// Measure Chrome touch emulation separately from physical-device and INP claims.
async function measureMobilePanAndTouch(client) {
  await client.call("Emulation.setTouchEmulationEnabled",{enabled:true,maxTouchPoints:2});
  try {
    const before=await evaluate(client,'(()=>{const o=document.querySelector("#spacetimeCameraZoomValue");o.scrollIntoView({block:"center"});const r=o.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,zoom:Number(document.querySelector(".spacetime-frame").dataset.spacetimeZoom)}})()');
    await client.call("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:before.x,y:before.y,id:1}]});
    await client.call("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:before.x,y:before.y+30,id:1}]});
    await sleep(100);
    await client.call("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
    await waitFor(client,'Number(document.querySelector(".spacetime-frame").dataset.spacetimeZoom)>'+before.zoom,10000);
    const touchZoom=await evaluate(client,'Number(document.querySelector(".spacetime-frame").dataset.spacetimeZoom)');
    await evaluate(client,'document.querySelector("#spacetimeCameraZoomReset").click()');
    await waitFor(client,'Number(document.querySelector(".spacetime-frame").dataset.spacetimeZoom)===500',10000);
    const pan=await evaluate(client,`(async()=>{const s=document.querySelector(".spacetime-scroll");const start={left:s.scrollLeft,top:s.scrollTop};const dx=start.left+96<s.scrollWidth-s.clientWidth?4:-4;const dy=start.top+144<s.scrollHeight-s.clientHeight?6:-6;const frames=[];let prev=performance.now();for(let i=0;i<24;i++){s.scrollLeft+=dx;s.scrollTop+=dy;const now=await new Promise(requestAnimationFrame);frames.push(Math.max(0,now-prev));prev=now}const end={left:s.scrollLeft,top:s.scrollTop};s.scrollLeft=start.left;s.scrollTop=start.top;await new Promise(requestAnimationFrame);const sorted=frames.slice().sort((a,b)=>a-b);return {samples:frames.length,p50_ms:sorted[Math.floor((sorted.length-1)*.5)],p95_ms:sorted[Math.ceil(sorted.length*.95)-1],max_ms:Math.max(...frames),over_50ms:frames.filter(t=>t>50).length,movement_px:Math.hypot(end.left-start.left,end.top-start.top),measurement:"scripted pan RAF intervals, not INP or physical-device FPS"}})()`);
    assert(pan.movement_px>0&&pan.samples===24,"Mobile animation measurement did not move the actual camera",{before,touchZoom,pan});
    return {touch_zoom_before:before.zoom,touch_zoom_after:touchZoom,pan};
  } finally {
    await client.call("Emulation.setTouchEmulationEnabled",{enabled:false});
  }
}

async function collectMobile(client) {
  return evaluate(client, `(() => {
    const q=(s)=>document.querySelector(s);
    const rect=(el)=>{const r=el.getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height};};
    const frame=q(".spacetime-frame"), scroll=q(".spacetime-scroll"), canvas=q(".spacetime-canvas");
    const header=q(".spacetime-region-head"), corner=q(".spacetime-sticky-corner"), minimap=q(".spacetime-minimap");
    const minimapSurface=q(".spacetime-minimap-surface"), emptyInspector=q(".spacetime-sticky-inspector.is-empty");
    const minimapPanel=q("#spacetimeMinimapPanel"), minimapSummary=minimapPanel?.querySelector("summary");
    const searchLabel=q(".spacetime-controls label"), camera=q(".spacetime-camera"), statusMore=q(".spacetime-status-more");
    const macroLayer=q(".spacetime-region-head-layer.is-macro"), subregionLayer=q(".spacetime-region-head-layer.is-subregion");
    return {
      viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio},
      zoom:(q("#spacetimeCameraZoomValue")?.textContent||"").trim(),
      presentation:frame?.dataset?.spacetimePresentation || null,
      frameClassMobile:Boolean(frame?.classList.contains("is-mobile-presentation")),
      bodyScrollWidth:Math.max(document.documentElement.scrollWidth,document.body.scrollWidth),
      frameRect:rect(frame),
      scrollClientWidth:scroll.clientWidth,
      scrollClientHeight:scroll.clientHeight,
      scrollWidth:scroll.scrollWidth,
      scrollOverflowX:getComputedStyle(scroll).overflowX,
      canvasWidth:rect(canvas).width,
      cornerWidth:rect(corner).width,
      cornerHeight:rect(corner).height,
      headerHeight:rect(header).height,
      minimapOpen:Boolean(minimapPanel?.open),
      minimapPanelRect:minimapPanel ? rect(minimapPanel) : null,
      minimapSummaryRect:minimapSummary ? rect(minimapSummary) : null,
      minimapRect:rect(minimap),
      minimapSurfaceRect:rect(minimapSurface),
      emptyInspectorRect:emptyInspector ? rect(emptyInspector) : null,
      searchRect:rect(searchLabel),
      cameraRect:rect(camera),
      macroOpacity:Number(getComputedStyle(macroLayer).opacity),
      subregionOpacity:Number(getComputedStyle(subregionLayer).opacity),
      statusMoreOpen:Boolean(statusMore?.open),
      statusSummaryVisible:statusMore?.querySelector("summary") ? rect(statusMore.querySelector("summary")).width > 0 : false
    };
  })()`);
}

async function main() {
  const pages = await jsonFetch(`${DEBUG_URL}/json/list`);
  const page = pages.find((item) => item.type === "page") || pages[0];
  if (!page?.webSocketDebuggerUrl) throw new Error("No Chrome page target found");
  const client = new CdpClient(page.webSocketDebuggerUrl);
  await client.ready();

  const consoleErrors = [];
  const exceptions = [];
  const resourceErrors = [];
  const requestUrls = new Map();
  await client.call("Page.enable");
  await client.call("Runtime.enable");
  await client.call("Log.enable");
  await client.call("Network.enable");
  await client.call("Emulation.setDeviceMetricsOverride", VIEWPORT);
  await client.call("Emulation.setEmulatedMedia", {
    features:[{ name:"prefers-reduced-motion", value:"reduce" }]
  });
  client.on("Runtime.consoleAPICalled", (params) => {
    if (params.type === "error") consoleErrors.push(params.args?.map((a) => a.value ?? a.description ?? "").join(" ") || "console.error");
  });
  client.on("Runtime.exceptionThrown", (params) => exceptions.push(params.exceptionDetails?.exception?.description || params.exceptionDetails?.text || "runtime exception"));
  client.on("Log.entryAdded", (params) => {
    if (params.entry?.level === "error") consoleErrors.push(params.entry.text || "Log.entryAdded error");
  });
  client.on("Network.requestWillBeSent", (params) => {
    if (params.requestId && params.request?.url) requestUrls.set(params.requestId, params.request.url);
  });
  client.on("Network.responseReceived", (params) => {
    if (Number(params.response?.status) >= 400) {
      resourceErrors.push({ url: params.response.url, status: Number(params.response.status), type: params.type || null });
    }
  });
  client.on("Network.loadingFailed", (params) => {
    const url = requestUrls.get(params.requestId) || null;
    resourceErrors.push({ url, status: null, type: params.type || null, error: params.errorText || "loadingFailed", blocked_reason: params.blockedReason || null });
  });

  try {
    await client.call("Page.navigate", { url: PRODUCTION_URL });
    await waitFor(client, "document.readyState === 'complete'", 45000);
    await waitFor(client, "Boolean(document.querySelector('#personSpacetimeMount .spacetime-frame'))", 90000);

    // The historical world opens at the top of the full range, which may legitimately
    // contain no virtualized Person labels. Focus the first real searchable Person,
    // then clear the query so acceptance runs on the unfiltered world around that era.
    const focused = await evaluate(client, `(() => {
      const input=document.querySelector('#spacetimeSearch');
      if (!input) return false;
      input.value='a';
      input.dispatchEvent(new Event('input',{bubbles:true}));
      return true;
    })()`);
    assert(focused, "Spacetime search input was not available");
    await waitFor(client, "document.querySelectorAll('[data-spacetime-search-result]').length > 0", 30000);
    await evaluate(client, "document.querySelector('[data-spacetime-search-result]')?.click()");
    await waitFor(client, "Boolean(document.querySelector('#spacetimeInspector:not(.is-empty)'))", 30000);
    await sleep(700);
    await evaluate(client, `(() => {
      const input=document.querySelector('#spacetimeSearch');
      if (!input) return false;
      input.value='';
      input.dispatchEvent(new Event('input',{bubbles:true}));
      return true;
    })()`);
    await waitFor(client, "document.querySelectorAll('.spacetime-track-label').length > 0", 30000);
    await evaluate(client, "document.querySelector('#spacetimeClearPerson')?.click()");
    await waitFor(client, "Boolean(document.querySelector('#spacetimeInspector.is-empty'))", 10000);
    await sleep(400);

    const live = await evaluate(client, `(() => ({
      href:location.href,
      title:document.title,
      navLoaded:Boolean(document.querySelector('script[src*="atlas-main-authority-nav.js"]')),
      viewLoaded:Boolean(window.ATLAS_PERSON_SPACETIME_VIEW),
      semanticLoaded:Boolean(window.ATLAS_PERSON_SPACETIME_SEMANTIC_AXIS),
      bodyTextLength:document.body.innerText.trim().length,
      errorOverlay:Boolean(document.querySelector('[data-nextjs-dialog], .vite-error-overlay, #webpack-dev-server-client-overlay'))
    }))()`);
    assert(live.navLoaded, "Production did not load the ATLAS authority navigation runtime", live);
    assert(live.viewLoaded && live.semanticLoaded, "Production spacetime runtime modules were not loaded", live);
    assert(live.bodyTextLength > 500, "Production page appears blank or incomplete", live);
    assert(!live.errorOverlay, "Framework error overlay detected", live);

    const defaultAcceptanceZoom = await evaluate(client, "(document.querySelector('#spacetimeCameraZoomValue')?.textContent||'').trim()");
    assert(defaultAcceptanceZoom === "500%", "Production did not remain at the 500% default zoom before acceptance", { defaultAcceptanceZoom });
    for (let i=0;i<10;i++) {
      const disabled = await evaluate(client, "Boolean(document.querySelector('#spacetimeCameraZoomOut')?.disabled)");
      if (disabled) break;
      await evaluate(client, "document.querySelector('#spacetimeCameraZoomOut')?.click()");
      await sleep(180);
    }
    await waitFor(client, "Boolean(document.querySelector('#spacetimeCameraZoomOut')?.disabled)", 10000);
    const minimumAcceptance = await evaluate(client, `(() => {
      const scroll=document.querySelector(".spacetime-scroll");
      const canvas=document.querySelector(".spacetime-canvas");
      const zoom=(document.querySelector("#spacetimeCameraZoomValue")?.textContent||"").trim();
      const axis=Number(canvas?.offsetLeft)||0;
      const viewport=Number(scroll?.clientWidth)||0;
      const world=Number(canvas?.offsetWidth)||parseFloat(canvas?.style?.width||"0")||0;
      return {
        zoom,
        minimumPercent:Number(document.querySelector("#personSpacetimeMount")?.dataset?.spacetimeMinimumZoomPercent||0),
        usableWidth:Math.max(1,viewport-axis),
        worldWidth:world,
        zoomOutDisabled:Boolean(document.querySelector("#spacetimeCameraZoomOut")?.disabled)
      };
    })()`);
    assert(minimumAcceptance.zoomOutDisabled, "Viewport-fit minimum did not disable zoom-out", minimumAcceptance);
    assert(minimumAcceptance.minimumPercent >= 50 && minimumAcceptance.minimumPercent <= 1500, "Viewport-fit minimum is outside the supported range", minimumAcceptance);
    assert(Math.abs(minimumAcceptance.worldWidth - minimumAcceptance.usableWidth) <= 2, "Minimum zoom does not fit the world width to the table viewport", minimumAcceptance);
    await evaluate(client, "document.querySelector('#spacetimeCameraZoomReset')?.click()");
    await waitFor(client, "document.querySelector('#spacetimeCameraZoomValue')?.textContent?.trim() === '500%'", 10000);
    await sleep(600);
    const at500 = await collect500(client);
    assert(at500.viewport.width === 1600 && at500.viewport.height === 1000, "Unexpected visual acceptance viewport", at500.viewport);
    assert(at500.zoom === "500%", "Default zoom is not 500%", at500);
    assert(at500.placeOpacity === 0, "Reviewed Place layer must be hidden at the 500% floor", at500);
    assert(at500.reviewedPlaceBindingCount > 0, "Reviewed Place registry is unavailable at 500%", at500);
    assert(at500.reviewedDisplayPlaceCount > 0, "Reviewed display Place plan is unavailable at 500%", at500);
    assert(at500.reviewedPlaceBindingCount >= at500.reviewedDisplayPlaceCount, "Reviewed display Place plan exceeds the source registry at 500%", at500);
    assert(at500.placeSourceCount === at500.reviewedDisplayPlaceCount && at500.placeMarkerCount <= at500.placeSourceCount, "Grouped Place markers lost reviewed Place identities at 500%", at500);
    assert(at500.placeVisibleCount === 0, "Reviewed Place markers are visibly leaking into 500%", at500);
    assert(at500.sidecarPosition === "sticky", "Desktop sidecar is not sticky", at500);
    assert(at500.inspectorPosition === "relative", "Inspector should scroll inside the sticky sidecar", at500);
    assert(at500.frameRect.right <= at500.sidecarRect.left + 0.5, "Map and sidecar overlap at desktop viewport", at500);
    assert(at500.sidecarRect.height <= at500.scrollHeight + 1, "Desktop sidecar exceeds the spacetime viewport height", at500);
    assert(at500.minimapSurfaceRect.height <= 114, "Desktop minimap is taller than the compact contract", at500);
    assert(at500.inspectorEmpty, "Desktop compact-height check requires an empty Inspector", at500);
    assert(at500.inspectorRect.height <= 78, "Empty desktop inspector is taller than the compact contract", at500);
    assert(Math.abs(at500.headerHeight - 36) < 0.75, "Space header height drifted from 36px", at500);
    assert(Math.abs(at500.cornerWidth - 140) < 0.75, "Shared axis width drifted from 140px", at500);
    assert(Math.abs(at500.cornerHeight - 36) < 0.75, "Shared corner height drifted from 36px", at500);
    assert(at500.labelOverlap.count === 0, "Visible Person labels overlap at 500%", at500.labelOverlap);
    assert(at500.deferredLabelCount === 0, "Person names are deferred at the 500% readable floor", at500);
    assert(at500.domLabelCount === at500.domPersonCount, "Not every viewport Person has a rendered name at 500%", at500);
    assert(at500.visibleRailPersonIds.length > 0, "No visible rail Person was detected at 500%", at500);
    assert(at500.missingVisibleLabelPersonIds.length === 0, "A visible rail Person is missing a visible name at 500%", at500);
    assert(at500.extraVisibleLabelPersonIds.length === 0, "A visible Person name has no visible rail at 500%", at500);
    assert(at500.bandContainment.rail_violation_count === 0, "Presentation rails drift back toward band centers at 500%", at500.bandContainment);
    assert(at500.labelAssociation.violation_count === 0, "Borrowed 500% Person labels lost their own historical rail anchor", at500.labelAssociation);
    await screenshot(client, "spacetime-500.png");
    const dense500 = await captureDenseWindows(client, "500");
    fs.writeFileSync(path.join(OUT_DIR,"dense-windows.json"), JSON.stringify({at_500_percent:dense500},null,2)+"\n");

    for (let i=0;i<5;i++) {
      await evaluate(client, "document.querySelector('#spacetimeCameraZoomIn')?.click()");
      await sleep(350);
    }
    await waitFor(client, "document.querySelector('#spacetimeCameraZoomValue')?.textContent?.trim() === '1500%'", 10000);
    await sleep(800);

    let uncertaintyCount = await evaluate(client, "document.querySelectorAll('.spacetime-spatial-uncertainty').length");
    if (!uncertaintyCount) {
      await evaluate(client, `(() => {
        const s=document.querySelector('.spacetime-scroll');
        if (!s) return false;
        s.scrollTop=Math.max(0,(s.scrollHeight-s.clientHeight)*0.5);
        s.dispatchEvent(new Event('scroll',{bubbles:true}));
        return true;
      })()`);
      await sleep(1000);
      uncertaintyCount = await evaluate(client, "document.querySelectorAll('.spacetime-spatial-uncertainty').length");
    }

    // At 1500% the viewport can legitimately land in an unpopulated part
    // of the historical world (including the uncertainty sampling pan above).
    // Exercise the real user recovery control, not an injected camera shortcut.
    let at1500 = await collect1500(client, { macro:at500.macro, sub:at500.sub });
    if (!at1500.visibleRailPersonIds.length) {
      const recovery=await evaluate(client,`(()=>{const b=document.querySelector("#spacetimeFocusNearbyPerson"),h=b?.closest("#spacetimeViewportEmptyHint"),s=document.querySelector(".spacetime-scroll");if(!b||h?.hidden||!b.getClientRects().length)return null;const before={left:s.scrollLeft,top:s.scrollTop,zoom:document.querySelector("#spacetimeCameraZoomValue").textContent};b.click();return before})()`);
      assert(recovery,"Empty 1500% viewport has no accessible nearby-Activity recovery",at1500);
      await waitFor(client,`(()=>{const h=document.querySelector("#spacetimeViewportEmptyHint");return h?.hidden&&document.querySelectorAll(".spacetime-track-label").length>0})()`,10000);
      at1500=await collect1500(client,{macro:at500.macro,sub:at500.sub});
      assert(at1500.zoom===recovery.zoom.trim(),"Nearby recovery altered zoom",at1500);
      assert(at1500.visibleRailPersonIds.length>0,"Nearby recovery did not reach a real rail",at1500);
      at1500.emptyViewportRecovered=true;
    }
    at1500.uncertaintyCount = uncertaintyCount;
    assert(at1500.zoom === "1500%", "Maximum visual zoom is not 1500%", at1500);
    assert(at1500.placeOpacity > 0.99, "Reviewed Place layer is not fully visible at 1500%", at1500);
    assert(at1500.reviewedPlaceBindingCount === at500.reviewedPlaceBindingCount, "Reviewed Place registry changed across camera zoom", { at500, at1500 });
    assert(at1500.reviewedDisplayPlaceCount === at500.reviewedDisplayPlaceCount, "Reviewed display Place plan changed across camera zoom", { at500, at1500 });
    assert(at1500.placeSourceCount === at1500.reviewedDisplayPlaceCount && at1500.placeMarkerCount <= at1500.placeSourceCount, "Grouped Place markers lost reviewed Place identities at 1500%", at1500);
    assert(at1500.placeGlobalOverlap.count === 0, "Reviewed Place header markers overlap anywhere in the world at 1500%", at1500.placeGlobalOverlap);
    assert(at1500.placeOverlap.count === 0, "Reviewed Place header markers overlap at 1500%", at1500.placeOverlap);
    assert(at1500.labelOverlap.count === 0, "Visible Person labels overlap at 1500%", at1500.labelOverlap);
    assert(at1500.deferredLabelCount === 0, "Person names are deferred at 1500%", at1500);
    assert(at1500.domLabelCount === at1500.domPersonCount, "Not every viewport Person has a rendered name at 1500%", at1500);
    assert(at1500.visibleRailPersonIds.length > 0, "No visible rail Person was detected at 1500%", at1500);
    assert(at1500.missingVisibleLabelPersonIds.length === 0, "A visible rail Person is missing a visible name at 1500%", at1500);
    assert(at1500.extraVisibleLabelPersonIds.length === 0, "A visible Person name has no visible rail at 1500%", at1500);
    assert(at1500.bandContainment.rail_violation_count === 0, "Presentation rails drift back toward band centers at 1500%", at1500.bandContainment);
    assert(at1500.labelAssociation.violation_count === 0, "Borrowed 1500% Person labels lost their own historical rail anchor", at1500.labelAssociation);
    assertNormalizedGeometryInvariant(at500.macro, at1500.macro, "Macroregion");
    assertNormalizedGeometryInvariant(at500.sub, at1500.sub, "Subregion");
    assert(at1500.uncertaintyCount > 0, "No C6 spatial uncertainty evidence was rendered in the inspected 1500% viewport", at1500);
    await screenshot(client, "spacetime-1500.png");
    const dense1500 = await captureDenseWindows(client, "1500");
    const denseWindowAcceptance = {at_500_percent:dense500,at_1500_percent:dense1500};
    fs.writeFileSync(path.join(OUT_DIR,"dense-windows.json"),JSON.stringify(denseWindowAcceptance,null,2)+"\n");

    await waitFor(client, "document.querySelectorAll('.spacetime-track-label').length > 0", 10000);
    const personSelected = await evaluate(client, `(() => {
      const label=document.querySelector('.spacetime-track-label');
      if (!label) return null;
      label.focus({ preventScroll:true });
      return document.activeElement === label ? label.dataset.spacetimePerson || null : null;
    })()`);
    assert(personSelected, "No focusable Person label was available for keyboard interaction acceptance");
    const labelActivation = { key:" ", code:"Space", windowsVirtualKeyCode:32 };
    await client.call("Input.dispatchKeyEvent", { ...labelActivation, type:"keyDown" });
    await client.call("Input.dispatchKeyEvent", { ...labelActivation, type:"keyUp" });
    await waitFor(client, "Boolean(document.querySelector('#spacetimeInspector:not(.is-empty)'))", 10000);
    const selectedLabelFocus = await evaluate(client, `(() => {
      const active=document.activeElement;
      return active?.classList?.contains('spacetime-track-label')
        ? active.dataset.spacetimePerson || null : null;
    })()`);
    assert(selectedLabelFocus === personSelected,
      "Keyboard-selected Person label lost focus or jumped to a different Person after rerender",
      {personSelected,selectedLabelFocus});
    await waitFor(client, "document.querySelectorAll('[data-spacetime-inspector-activity]').length > 0", 10000);

    const activityFocus = await evaluate(client, `(() => {
      const button=[...document.querySelectorAll('[data-spacetime-inspector-activity]')].find((el)=>!el.disabled);
      if (!button) return null;
      button.focus();
      if (document.activeElement !== button) return null;
      return { person:button.dataset.spacetimePerson, activity:button.dataset.spacetimeInspectorActivity };
    })()`);
    assert(activityFocus?.person && activityFocus?.activity, "No focusable Inspector Activity was available");
    const activation = { key:" ", code:"Space", windowsVirtualKeyCode:32 };
    await client.call("Input.dispatchKeyEvent", { ...activation, type:"keyDown" });
    await client.call("Input.dispatchKeyEvent", { ...activation, type:"keyUp" });
    await waitFor(client, "Boolean(document.querySelector('.spacetime-meanwhile-line.is-activity-linked'))", 10000);
    await waitFor(client, "Boolean(document.querySelector('#spacetimeInspector output'))", 10000);
    await sleep(500);

    const interaction = await evaluate(client, `(() => {
      const q=(s)=>document.querySelector(s);
      const line=q('.spacetime-meanwhile-line.is-activity-linked');
      const canvas=q('.spacetime-canvas');
      const lr=line.getBoundingClientRect(), cr=canvas.getBoundingClientRect();
      return {
        inspectorEmpty:q('#spacetimeInspector')?.classList.contains('is-empty') ?? true,
        selectedActivityButtons:document.querySelectorAll('.spacetime-inspector-activity.is-selected').length,
        activityFocus:{
          person:document.activeElement?.dataset?.spacetimePerson ?? null,
          activity:document.activeElement?.dataset?.spacetimeInspectorActivity ?? null
        },
        selectedOutput:(q('#spacetimeInspector output')?.textContent||'').trim(),
        meanwhileLabel:(q('.spacetime-meanwhile-head small')?.textContent||'').trim(),
        meanwhileMoment:(q('.spacetime-meanwhile-head strong')?.textContent||'').trim(),
        meanwhileText:(q('.spacetime-meanwhile:not(.is-empty)')?.textContent||'').replace(/\\s+/g,' ').trim(),
        linkedLine:Boolean(line),
        lineWidth:lr.width,
        canvasWidth:cr.width,
        lineWithinCanvas:lr.left >= cr.left - 1 && lr.right <= cr.right + 1
      };
    })()`);
    assert(!interaction.inspectorEmpty, "Sticky inspector did not populate after Person selection", interaction);
    assert(interaction.selectedActivityButtons === 1, "Activity selection state is ambiguous", interaction);
    assert(interaction.activityFocus.person === activityFocus.person && interaction.activityFocus.activity === activityFocus.activity,
      "Keyboard activation did not retain focus on the same Inspector Activity", interaction);
    assert(/선택 Activity 중간 시점/.test(interaction.selectedOutput), "Inspector does not show Activity midpoint selection", interaction);
    assert(activityLinkedMeanwhileIsConsistent(interaction), "Activity selection did not drive Meanwhile", interaction);
    assert(interaction.linkedLine && interaction.lineWithinCanvas, "Activity-linked Meanwhile line is missing or outside the canvas", interaction);
    assert(Math.abs(interaction.lineWidth - interaction.canvasWidth) < 2, "Meanwhile line is not full-width", interaction);
    await screenshot(client, "spacetime-activity-meanwhile.png");

    // UI-06B exact-SHA live acceptance: exercise an actual registered
    // Activity origin, a different Person and the in-session origin return.
    // Runs within the existing Spacetime Chrome script, not a fourth
    // automatic paid workflow or a synthetic fixture.
    const origin = await evaluate(client, `(() => {
      const state=window.ATLAS_PERSON_SPACETIME_VIEW?.captureExplorationState?.();
      const scroll=document.querySelector(".spacetime-scroll");
      return {
        personId:state?.selectedPersonId||null,
        activityId:state?.selectedActivityId||null,
        moment:state?.meanwhileOrdinal??null,
        query:state?.query??null,
        zoom:state?.zoom??null,
        cameraX:scroll?.scrollLeft??null,
        cameraY:scroll?.scrollTop??null,
        returnVisible:Boolean(document.querySelector("#spacetimeReturnToActivity")),
        origin:state?.activityOrigin||null,
        route:location.hash
      };
    })()`);
    assert(origin.personId && origin.activityId && Number.isInteger(origin.moment),
      "UI-06B actual Activity was not selected with an evidence-backed historical moment", origin);
    assert(origin.returnVisible && origin.origin?.activityId===origin.activityId,
      "UI-06B first Activity selection did not expose an accessible origin-return control",origin);
    const switched = await evaluate(client, `(() => {
      const current=__ID_REPLACED__;
      const button=[...document.querySelectorAll("[data-spacetime-meanwhile-person]")]
        .find((el)=>el.dataset.spacetimeMeanwhilePerson!==current)
        || document.querySelector("#spacetimeNextPerson:not([disabled])");
      if (!button) return {attempted:false,route:location.hash};
      const next=button.dataset.spacetimeMeanwhilePerson||null;
      button.click();
      return {attempted:true,next,route:location.hash};
    })()`.replace("__ID_REPLACED__",JSON.stringify(origin.personId)));
    assert(switched.attempted,
      "The real Spacetime world did not offer a second registered Person for origin-return acceptance",
      {origin,switched});
    await waitFor(client,
      `window.ATLAS_PERSON_SPACETIME_VIEW?.captureExplorationState?.()?.selectedPersonId !== ${JSON.stringify(origin.personId)} && Boolean(document.querySelector("#spacetimeReturnToActivity"))`,
      25000);
    const visited=await evaluate(client,`(() => ({
      personId:window.ATLAS_PERSON_SPACETIME_VIEW?.captureExplorationState?.()?.selectedPersonId,
      returnVisible:Boolean(document.querySelector("#spacetimeReturnToActivity")),
      route:location.hash
    }))()`);
    assert(visited.personId && visited.personId!==origin.personId&&visited.returnVisible,
      "UI-06B second Person should remain in the same historical exploration",visited);
    await evaluate(client,`(() => {
      const button=document.querySelector("#spacetimeReturnToActivity");
      if(!button)throw new Error("UI06B_ORIGIN_BUTTON_LOST");
      button.click();
      return true;
    })()`);
    await waitFor(client,
      `(() => {const s=window.ATLAS_PERSON_SPACETIME_VIEW?.captureExplorationState?.();
        return s?.selectedPersonId===${JSON.stringify(origin.personId)}
          && s?.selectedActivityId===${JSON.stringify(origin.activityId)}
          && s?.meanwhileOrdinal===${Number(origin.moment)};
      })()`,30000);
    await sleep(350);
    const restored=await evaluate(client,`(() => {
      const state=window.ATLAS_PERSON_SPACETIME_VIEW?.captureExplorationState?.();
      const scroll=document.querySelector(".spacetime-scroll");
      return {
        personId:state?.selectedPersonId, activityId:state?.selectedActivityId,
        moment:state?.meanwhileOrdinal, query:state?.query, zoom:state?.zoom,
        cameraX:scroll?.scrollLeft, cameraY:scroll?.scrollTop,
        buttonVisible:Boolean(document.querySelector("#spacetimeReturnToActivity")),
        route:location.hash
      };
    })()`);
    assert(restored.personId===origin.personId&&restored.activityId===origin.activityId
      &&restored.moment===origin.moment&&restored.query===origin.query
      &&Math.abs(Number(restored.zoom)-Number(origin.zoom))<1e-6,
      "UI-06B Activity/person/year/search/zoom did not restore after a different Person", {origin,visited,restored});
    assert(Number.isFinite(restored.cameraX)&&Number.isFinite(restored.cameraY)
      &&Math.abs(restored.cameraX-origin.cameraX)<45
      &&Math.abs(restored.cameraY-origin.cameraY)<45,
      "UI-06B Activity origin camera X/Y drifted after roundtrip", {origin,restored});
    assert(restored.buttonVisible,
      "UI-06B return button disappeared after returning to the first Activity",{origin,restored});
    const ui06bRoundtrip={origin,visited,restored,status:"PASS"};
    console.log("ATLAS_UI06B_PRODUCTION_ACTIVITY_ORIGIN_RETURN_PASS");
    await screenshot(client,"ui06b-activity-origin-return.png");

    // Existing exact-SHA Chromium session: test two actual registered Persons,
    // source-graded overlap, History-scoped reload, native Back/Forward and Return.
    const ui07Helpers = { evaluate, waitFor, screenshot, assert, sleep };
    const ui07Desktop = await verifyUi07DesktopJourney(client, ui07Helpers);
    console.log("ATLAS_UI07_DESKTOP_PRODUCTION_COMPARE_ROUNDTRIP_PASS");


    await client.call("Emulation.setDeviceMetricsOverride", MOBILE_VIEWPORT);
    await client.call("Page.navigate", { url: "about:blank" });
    await waitFor(client, "document.readyState === 'complete'", 10000);
    await client.call("Page.navigate", { url: PRODUCTION_URL });
    await waitFor(client, "document.readyState === 'complete'", 45000);
    await waitFor(client, "Boolean(document.querySelector('#personSpacetimeMount .spacetime-frame'))", 90000);
    await waitFor(client, "document.querySelector('#spacetimeCameraZoomValue')?.textContent?.trim() === '500%'", 10000);
    await sleep(700);
    const mobile = await collectMobile(client);
    assert(mobile.viewport.width === MOBILE_VIEWPORT.width && mobile.viewport.height === MOBILE_VIEWPORT.height, "Unexpected mobile visual acceptance viewport", mobile);
    assert(mobile.zoom === "500%", "Mobile presentation did not preserve the 500% semantic floor", mobile);
    assert(mobile.presentation === "mobile" && mobile.frameClassMobile, "Mobile presentation camera was not activated", mobile);
    assert(mobile.bodyScrollWidth <= mobile.viewport.width + 1, "Spacetime leaked horizontal overflow into the mobile page", mobile);
    assert(Math.abs(mobile.cornerWidth - 80) < 0.75, "Mobile shared axis width drifted from 80px", mobile);
    assert(Math.abs(mobile.cornerHeight - 34) < 0.75 && Math.abs(mobile.headerHeight - 34) < 0.75, "Mobile header height drifted from 34px", mobile);
    assert(mobile.canvasWidth >= 1500 && mobile.canvasWidth <= 1600, "Mobile world extent is outside the reviewed compact range", mobile);
    assert(mobile.scrollWidth > mobile.scrollClientWidth, "Mobile spacetime no longer has an internal horizontal camera range", mobile);
    assert(mobile.scrollWidth / mobile.scrollClientWidth < 5.5, "Mobile spacetime still opens as an excessively long desktop canvas", mobile);
    assert(mobile.scrollOverflowX === "auto" || mobile.scrollOverflowX === "scroll", "Mobile horizontal movement is not owned by the spacetime viewport", mobile);
    assert(mobile.frameRect.left >= -0.5 && mobile.frameRect.right <= mobile.viewport.width + 0.5, "Mobile spacetime frame escapes the viewport", mobile);
    // Canvas-first mobile contract: the collapsed disclosure must occupy no
    // canvas space, while its real summary remains a reachable 44px control.
    assert(!mobile.minimapOpen && mobile.minimapRect.height === 0 && mobile.minimapSurfaceRect.height === 0, "Mobile minimap must be collapsed without hidden layout space", mobile);
    assert(mobile.minimapPanelRect && mobile.minimapPanelRect.top >= mobile.frameRect.bottom - 0.5 && mobile.minimapPanelRect.left >= mobile.frameRect.left - 0.5 && mobile.minimapPanelRect.right <= mobile.frameRect.right + 0.5, "Mobile minimap disclosure overlaps or escapes the workspace", mobile);
    assert(mobile.minimapSummaryRect?.height >= 44, "Mobile minimap disclosure touch target is too small", mobile);
    const expectedCanvasHeight = Math.max(240, Math.min(920, mobile.viewport.height - 220));
    assert(Math.abs(mobile.scrollClientHeight - expectedCanvasHeight) <= 3 && mobile.scrollClientHeight >= mobile.viewport.height * .65, "Mobile canvas-first viewport height drifted", mobile);
    assert(!mobile.emptyInspectorRect || mobile.emptyInspectorRect.height <= 72, "Empty mobile inspector is too tall", mobile);
    assert(mobile.cameraRect.height >= 44 && mobile.searchRect.height >= 44 && mobile.cameraRect.height <= 64 && mobile.searchRect.height <= 64, "Mobile controls violate readable touch target or compact height contract", mobile);
    // Actually open and close the existing disclosure. Never accept zero
    // geometry as proof of the expanded minimap's spatial placement.
    await evaluate(client, 'document.querySelector("#spacetimeMinimapPanel > summary").click()');
    await waitFor(client, 'document.querySelector("#spacetimeMinimapPanel").open && document.querySelector(".spacetime-minimap-surface").getBoundingClientRect().height > 0 && document.querySelector("#spacetimeMinimapCanvas").width > 0', 10000);
    const mobileExpanded = await collectMobile(client);
    assert(mobileExpanded.minimapOpen && mobileExpanded.minimapRect.top >= mobileExpanded.frameRect.bottom - .5, "Expanded mobile minimap overlaps the spacetime data frame", mobileExpanded);
    assert(mobileExpanded.minimapRect.left >= mobileExpanded.frameRect.left - .5 && mobileExpanded.minimapRect.right <= mobileExpanded.frameRect.right + .5 && mobileExpanded.minimapRect.width > 0, "Expanded mobile minimap escapes the workspace", mobileExpanded);
    assert(mobileExpanded.minimapSurfaceRect.height > 0 && mobileExpanded.minimapSurfaceRect.height <= 94, "Expanded mobile minimap surface outside compact contract", mobileExpanded);
    await evaluate(client, 'document.querySelector("#spacetimeMinimapPanel > summary").click()');
    await waitFor(client, '!document.querySelector("#spacetimeMinimapPanel").open && document.querySelector(".spacetime-minimap").getBoundingClientRect().height === 0', 10000);
    await evaluate(client, 'window.scrollTo(0,0)');
    assert(mobile.cameraRect.top >= mobile.searchRect.bottom + 2, "Mobile search and zoom controls did not split into separate rows", mobile);
    assert(
      Math.abs(mobile.macroOpacity - at500.macroOpacity) < 0.001,
      "Mobile 500% Macroregion layer diverged from the desktop semantic layer",
      { desktop500:{ macroOpacity:at500.macroOpacity }, mobile }
    );
    assert(
      mobile.subregionOpacity === 0,
      "Mobile 500% overview must suppress the Subregion header layer under the V8 hierarchy contract",
      { desktop500:{ subregionOpacity:at500.subregionOpacity }, mobile }
    );
    assert(mobile.statusSummaryVisible && !mobile.statusMoreOpen, "Mobile secondary status details are not collapsed by default", mobile);
    await screenshot(client, "spacetime-mobile-390.png");
    const mobileInteraction=await measureMobilePanAndTouch(client);
    const mobileWindows=DENSE_WINDOWS.map(window=>({...window,years:window.years.slice(-2)}));
    const mobileDense500=await captureDenseWindows(client,"500",{mobile:true,windows:mobileWindows,verifyOverflow:false});
    for(let i=0;i<12;i++){if(await evaluate(client,'document.querySelector("#spacetimeCameraZoomIn").disabled'))break;await evaluate(client,'document.querySelector("#spacetimeCameraZoomIn").click()');await sleep(100)}
    await waitFor(client,'document.querySelector("#spacetimeCameraZoomValue").textContent.trim()==="1500%"',10000);
    const mobileDense1500=await captureDenseWindows(client,"1500",{mobile:true,windows:mobileWindows,verifyOverflow:false});
    fs.writeFileSync(path.join(OUT_DIR,"mobile-dense-windows.json"),JSON.stringify({at_500_percent:mobileDense500,at_1500_percent:mobileDense1500,interaction:mobileInteraction},null,2)+"\n");
    for(const record of [mobileDense500,mobileDense1500]){assert(record.windows.length===8&&record.observed_areas.length===2,"Mobile dense probe missing reviewed areas",record);assert(record.failures.length===0,"Mobile dense Person/polity coverage failed",record.failures);}
    await evaluate(client,'document.querySelector("#spacetimeCameraZoomReset").click()');
    await waitFor(client,'document.querySelector("#spacetimeCameraZoomValue").textContent.trim()==="500%"',10000);

    // Reuse the same real selected pair, not synthetic historical Person IDs.
    const ui07Mobile = await verifyUi07MobileJourney(client, ui07Helpers, ui07Desktop.pair, PRODUCTION_URL);
    console.log("ATLAS_UI07_MOBILE_PRODUCTION_COMPARE_ROUNDTRIP_PASS");

    await sleep(500);
    const ignorableResource = (item) => {
      try {
        const pathname = new URL(item?.url || "", PRODUCTION_URL).pathname;
        return pathname === "/favicon.ico" || pathname === "/apple-touch-icon.png";
      } catch { return false; }
    };
    const nonIgnorableResourceErrors = resourceErrors.filter((item) => !ignorableResource(item));
    const genericNetworkConsoleError = (msg) => /^Failed to load resource: the server responded with a status of 404/i.test(msg);
    const filteredConsoleErrors = consoleErrors.filter((msg) => {
      if (/favicon/i.test(msg)) return false;
      if (genericNetworkConsoleError(msg) && nonIgnorableResourceErrors.length === 0) return false;
      return true;
    });
    for(const [zoom,record] of [["500",dense500],["1500",dense1500]]) {
      assert(record.windows.length === 16,"Dense acceptance must sample 16 bounded windows at "+zoom,record);
      assert(record.observed_areas.includes("europe-1800-1950") && record.observed_areas.includes("east-asia-500-1900"),
        "Historical dense windows did not expose any reviewed Person for both regions at "+zoom,record);
      assert(record.failures.length === 0,"Dense historical Person accessibility acceptance failed at "+zoom,record.failures);
      if(zoom==="500") assert(record.overflow_navigation?.selected_person_name_visible,
        "Dense overflow Person could not be selected into the original historical canvas",record.overflow_navigation);
    }
    assert(exceptions.length === 0, "Runtime exceptions detected during visual acceptance", exceptions);
    assert(nonIgnorableResourceErrors.length === 0, "Non-ignorable resource failures detected during visual acceptance", nonIgnorableResourceErrors);
    assert(filteredConsoleErrors.length === 0, "Console errors detected during visual acceptance", { console_errors:filteredConsoleErrors, resource_errors:resourceErrors });

    const report = {
      schema:"atlas-spacetime-production-visual-acceptance/v1",
      production_url:PRODUCTION_URL,
      expected_runtime_sha:EXPECTED_RUNTIME_SHA,
      viewport:VIEWPORT,
      checked_at:new Date().toISOString(),
      live,
      at_500_percent:at500,
      at_1500_percent:at1500,
      dense_window_acceptance:denseWindowAcceptance,
      interaction,
      ui06b_roundtrip:ui06bRoundtrip,
      ui07_desktop_roundtrip:ui07Desktop,
      ui07_mobile_roundtrip:ui07Mobile,
      mobile,
      mobile_expanded_minimap:mobileExpanded,
      mobile_dense_window_acceptance:{at_500_percent:mobileDense500,at_1500_percent:mobileDense1500},
      mobile_interaction_measurement:mobileInteraction,
      console_errors:filteredConsoleErrors,
      resource_errors:resourceErrors,
      runtime_exceptions:exceptions,
      screenshots:["spacetime-500.png","spacetime-1500.png",...dense500.screenshots,...dense1500.screenshots,...mobileDense500.screenshots,...mobileDense1500.screenshots,"spacetime-activity-meanwhile.png","ui06b-activity-origin-return.png","spacetime-mobile-390.png","ui07-desktop-compare.png","ui07-desktop-return.png","ui07-mobile-390-compare.png","ui07-mobile-390-return.png"],
      status:"PASS"
    };
    fs.writeFileSync(path.join(OUT_DIR,"visual-acceptance.json"), JSON.stringify(report,null,2)+"\n");
    console.log("ATLAS_SPACETIME_PRODUCTION_VISUAL_ACCEPTANCE_PASS");
    console.log(JSON.stringify(report,null,2));
  } finally {
    client.close();
  }
}

main().catch((error) => {
  const failure = {
    schema:"atlas-spacetime-production-visual-acceptance/v1",
    production_url:PRODUCTION_URL,
    expected_runtime_sha:EXPECTED_RUNTIME_SHA,
    checked_at:new Date().toISOString(),
    status:"FAIL",
    error:error?.message || String(error),
    details:error?.details || null
  };
  fs.writeFileSync(path.join(OUT_DIR,"visual-acceptance.json"), JSON.stringify(failure,null,2)+"\n");
  console.error("ATLAS_SPACETIME_PRODUCTION_VISUAL_ACCEPTANCE_FAIL");
  console.error(JSON.stringify(failure,null,2));
  process.exitCode=1;
});
