((root, factory) => {
  "use strict";
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.ATLAS_PERSON_SPACETIME_LABEL_ENGINE = api;
})(typeof globalThis !== "undefined" ? globalThis : this, () => {
  "use strict";
  const DEFAULT_LABEL_HEIGHT = 18;
  const DEFAULT_MIN_LABEL_WIDTH = 30;
  const DEFAULT_MAX_LABEL_WIDTH = 148;
  const DEFAULT_CHAR_WIDTH = 6.8;
  const DEFAULT_CJK_CHAR_WIDTH = 10;
  const DEFAULT_LABEL_CHROME_WIDTH = 4;
  const DEFAULT_LABEL_WIDTH_SAFETY = 6;
  const DEFAULT_HORIZONTAL_GAP = 2;
  const DEFAULT_ANCHOR_GAP = 4;
  const DEFAULT_SEARCH_STEP = 4;
  const DEFAULT_MAX_HORIZONTAL_SHIFT = 320;
  const DEFAULT_CONNECTOR_THRESHOLD = 10;
  const EPSILON = 1e-9;
  function finite(value, label) { const n = Number(value); if (!Number.isFinite(n)) throw new TypeError(`${label} must be finite`); return n; }
  function positive(value, label) { const n = finite(value, label); if (n <= 0) throw new RangeError(`${label} must be > 0`); return n; }
  function clamp(value, min, max) { return Math.min(max, Math.max(min, value)); }
  function isWideCodePoint(codePoint) {
    return (codePoint >= 0x1100 && codePoint <= 0x11ff)
      || (codePoint >= 0x2e80 && codePoint <= 0xa4cf)
      || (codePoint >= 0xac00 && codePoint <= 0xd7af)
      || (codePoint >= 0xf900 && codePoint <= 0xfaff)
      || (codePoint >= 0xfe10 && codePoint <= 0xfe6f)
      || (codePoint >= 0xff01 && codePoint <= 0xff60)
      || (codePoint >= 0xffe0 && codePoint <= 0xffe6)
      || (codePoint >= 0x1b000 && codePoint <= 0x1b2ff)
      || (codePoint >= 0x20000 && codePoint <= 0x3ffff);
  }
  function estimatedTextWidth(value, options = {}) {
    const charWidth = positive(options.charWidth ?? DEFAULT_CHAR_WIDTH, "charWidth");
    const cjkCharWidth = positive(options.cjkCharWidth ?? DEFAULT_CJK_CHAR_WIDTH, "cjkCharWidth");
    let width = 0;
    for (const character of [...String(value ?? "")]) {
      if (/\s/.test(character)) {
        width += charWidth * 0.5;
        continue;
      }
      const codePoint = character.codePointAt(0);
      width += isWideCodePoint(codePoint) ? cjkCharWidth : charWidth;
    }
    return width;
  }
  function naturalWidth(label, options = {}) {
    const minimum = positive(options.minLabelWidth ?? DEFAULT_MIN_LABEL_WIDTH, "minLabelWidth");
    const chromeWidth = Math.max(0, Number(options.labelChromeWidth ?? DEFAULT_LABEL_CHROME_WIDTH) || 0);
    const safetyWidth = Math.max(0, Number(options.labelWidthSafety ?? DEFAULT_LABEL_WIDTH_SAFETY) || 0);
    const explicit = Number(label?.width);
    const measured = Number((chromeWidth + safetyWidth + estimatedTextWidth(label?.text, options)).toFixed(6));
    return Math.max(minimum, measured, Number.isFinite(explicit) && explicit > 0 ? explicit : 0);
  }
  function estimateWidth(label, options = {}) {
    const explicit = Number(label?.width);
    if (Number.isFinite(explicit) && explicit > 0) return explicit;
    const minimum = positive(options.minLabelWidth ?? DEFAULT_MIN_LABEL_WIDTH, "minLabelWidth");
    const maximum = positive(options.maxLabelWidth ?? DEFAULT_MAX_LABEL_WIDTH, "maxLabelWidth");
    if (maximum < minimum) throw new RangeError("maxLabelWidth must be >= minLabelWidth");
    const chromeWidth = Math.max(0, Number(options.labelChromeWidth ?? DEFAULT_LABEL_CHROME_WIDTH) || 0);
    const measured = Number((chromeWidth + estimatedTextWidth(label?.text, options)).toFixed(6));
    return clamp(measured, minimum, maximum);
  }
  function hasPresentationZone(label) {
    return Number.isFinite(Number(label?.min_left)) || Number.isFinite(Number(label?.max_right));
  }
  function preservesFullText(label, options = {}) {
    if (options.preserveFullTextWidth === true) return true;
    if (options.preserveFullTextWidth === false) return false;
    return hasPresentationZone(label);
  }
  function normalizeLabel(label, options = {}) {
    const width = preservesFullText(label, options)
      ? naturalWidth(label, options)
      : estimateWidth(label, options);
    const height = Number.isFinite(Number(label?.height)) && Number(label.height) > 0 ? Number(label.height) : positive(options.labelHeight ?? DEFAULT_LABEL_HEIGHT, "labelHeight");
    const minLeft = Number.isFinite(Number(label?.min_left)) ? Number(label.min_left) : null;
    const maxRight = Number.isFinite(Number(label?.max_right)) ? Number(label.max_right) : null;
    return Object.freeze({ ...label, person_id: String(label?.person_id ?? label?.track_id ?? ""), track_id: String(label?.track_id ?? label?.person_id ?? ""), text: String(label?.text ?? ""), anchor_x: finite(label?.anchor_x, "label.anchor_x"), anchor_y: finite(label?.anchor_y, "label.anchor_y"), width, height, min_left: minLeft, max_right: maxRight, forced: Boolean(label?.forced) });
  }
  function rectFor(label, left) { const top = label.anchor_y - label.height / 2; return Object.freeze({ left, right: left + label.width, top, bottom: top + label.height, width: label.width, height: label.height }); }
  function rectanglesOverlap(a, b, gap = 0) {
    const safeGap = Math.max(0, Number(gap) || 0);
    return !(a.right + safeGap <= b.left + EPSILON || b.right + safeGap <= a.left + EPSILON || a.bottom + safeGap <= b.top + EPSILON || b.bottom + safeGap <= a.top + EPSILON);
  }
  function candidatePositionsForRange(label, rangeLeft, rangeRight, options = {}) {
    const minLeft = Number(rangeLeft);
    const maxRight = Number(rangeRight);
    if (!(maxRight > minLeft) || label.width > maxRight - minLeft + EPSILON) return [];
    const maxLeft = maxRight - label.width;
    const anchorGap = Math.max(0, Number(options.anchorGap ?? DEFAULT_ANCHOR_GAP) || 0);
    const step = positive(options.searchStep ?? DEFAULT_SEARCH_STEP, "searchStep");
    const maxShift = label.forced ? maxRight - minLeft + label.width : positive(options.maxHorizontalShift ?? DEFAULT_MAX_HORIZONTAL_SHIFT, "maxHorizontalShift");
    const preferredLeft = label.anchor_x + anchorGap;
    const preferredCenter = preferredLeft + label.width / 2;
    const values = new Set();
    const add = (left) => {
      const bounded = clamp(left, minLeft, maxLeft);
      const center = bounded + label.width / 2;
      if (Math.abs(center - label.anchor_x) <= maxShift + label.width / 2 + EPSILON) values.add(Number(bounded.toFixed(6)));
    };
    add(preferredLeft);
    add(label.anchor_x - anchorGap - label.width);
    for (let left = minLeft; left <= maxLeft + EPSILON; left += step) add(left);
    add(maxLeft);
    return [...values].sort((a, b) => {
      const preferredDistance = Math.abs(a + label.width / 2 - preferredCenter) - Math.abs(b + label.width / 2 - preferredCenter);
      if (Math.abs(preferredDistance) > EPSILON) return preferredDistance;
      return Math.abs(a + label.width / 2 - label.anchor_x) - Math.abs(b + label.width / 2 - label.anchor_x) || a - b;
    });
  }
  function horizontalBorrowEnabled(label, viewportWidth, options = {}) {
    if (options.borrowHorizontalSpace === true) return true;
    if (options.borrowHorizontalSpace === false) return false;
    const shift = Number(options.maxHorizontalShift);
    return hasPresentationZone(label) && Number.isFinite(shift) && shift + EPSILON >= viewportWidth;
  }
  function candidateLeftPositions(label, viewportWidth, options = {}) {
    const hardLeft = 0;
    const hardRight = viewportWidth;
    const preferredLeft = clamp(Number.isFinite(label.min_left) ? label.min_left : hardLeft, hardLeft, hardRight);
    const preferredRight = clamp(Number.isFinite(label.max_right) ? label.max_right : hardRight, preferredLeft, hardRight);
    const positions = placementRanges(label, viewportWidth, options)
      .flatMap(range => candidatePositionsForRange(label, range.left, range.right, options));
    return [...new Set(positions)];
  }
  function verticalRangeOverlaps(label, rect, gap = 0) {
    const safeGap = Math.max(0, Number(gap) || 0);
    const top = label.anchor_y - label.height / 2;
    const bottom = top + label.height;
    return !(bottom + safeGap <= rect.top + EPSILON || rect.bottom + safeGap <= top + EPSILON);
  }
  function placementRanges(label, viewportWidth, options = {}) {
    const hardLeft = 0;
    const hardRight = viewportWidth;
    const preferredLeft = clamp(Number.isFinite(label.min_left) ? label.min_left : hardLeft, hardLeft, hardRight);
    const preferredRight = clamp(Number.isFinite(label.max_right) ? label.max_right : hardRight, preferredLeft, hardRight);
    const ranges = [];
    if (preferredRight > preferredLeft + EPSILON) ranges.push(Object.freeze({ left: preferredLeft, right: preferredRight }));
    if (horizontalBorrowEnabled(label, viewportWidth, options)
      && (preferredLeft > hardLeft + EPSILON || preferredRight < hardRight - EPSILON)) {
      // Borrow only the space needed around the true home band. The centre of
      // the complete inscription must remain inside that band, not a neighbour.
      // This is a presentation constraint, not a change to the historical rail.
      if (options.keepBorrowedCenterInHome === true) {
        const homeLeft = clamp(Number.isFinite(label.home_min_left) ? label.home_min_left : preferredLeft, hardLeft, hardRight);
        const homeRight = clamp(Number.isFinite(label.home_max_right) ? label.home_max_right : preferredRight, homeLeft, hardRight);
        if (homeRight > homeLeft + EPSILON) {
          ranges.push(Object.freeze({
            left: Math.max(hardLeft, homeLeft - label.width / 2),
            right: Math.min(hardRight, homeRight + label.width / 2)
          }));
        }
      } else {
        ranges.push(Object.freeze({ left: hardLeft, right: hardRight }));
      }
    }
    return ranges;
  }
  function freeIntervals(label, placed, range, gap = 0) {
    const safeGap = Math.max(0, Number(gap) || 0);
    const occupied = placed
      .filter((item) => verticalRangeOverlaps(label, item.rect, safeGap))
      .map((item) => ({
        left: Math.max(range.left, item.rect.left - safeGap),
        right: Math.min(range.right, item.rect.right + safeGap)
      }))
      .filter((item) => item.right > item.left + EPSILON)
      .sort((a, b) => a.left - b.left || a.right - b.right);

    const merged = [];
    for (const interval of occupied) {
      const last = merged[merged.length - 1];
      if (!last || interval.left > last.right + EPSILON) {
        merged.push({ ...interval });
      } else {
        last.right = Math.max(last.right, interval.right);
      }
    }

    const free = [];
    let cursor = range.left;
    for (const interval of merged) {
      if (interval.left > cursor + EPSILON) free.push({ left: cursor, right: interval.left });
      cursor = Math.max(cursor, interval.right);
    }
    if (cursor < range.right - EPSILON) free.push({ left: cursor, right: range.right });
    return free.filter((interval) => interval.right - interval.left + EPSILON >= label.width);
  }
  function freeLeftPosition(label, placed, viewportWidth, gap = 0, options = {}) {
    const anchorGap = Math.max(0, Number(options.anchorGap ?? DEFAULT_ANCHOR_GAP) || 0);
    const homeLeft = clamp(Number.isFinite(label.min_left) ? label.min_left : 0, 0, viewportWidth);
    const homeRight = clamp(Number.isFinite(label.max_right) ? label.max_right : viewportWidth, homeLeft, viewportWidth);
    for (const range of placementRanges(label, viewportWidth, options)) {
      // Prefer the home region whenever the full name fits. If it cannot,
      // center borrowed space on the historical rail instead of placing the
      // entire long name in the neighboring region to its right.
      const borrowed = range.left < homeLeft - EPSILON || range.right > homeRight + EPSILON;
      const preferredLeft = borrowed ? label.anchor_x - label.width / 2 : label.anchor_x + anchorGap;
      const preferredCenter = borrowed ? label.anchor_x : preferredLeft + label.width / 2;
      const intervals = freeIntervals(label, placed, range, gap);
      if (!intervals.length) continue;
      // Retain previous geometry only when the full rectangle still fits a current free interval and geographic constraints.
      const previous=label.previous_left;
      if (previous!=null && Number.isFinite(previous) && intervals.some(i=>previous>=i.left-EPSILON && previous+label.width<=i.right+EPSILON)) return previous;
      let best = null;
      for (const interval of intervals) {
        const maxLeft = interval.right - label.width;
        const left = clamp(preferredLeft, interval.left, maxLeft);
        const center = left + label.width / 2;
        const score = [
          Math.abs(center - preferredCenter),
          Math.abs(center - label.anchor_x),
          left
        ];
        if (!best
          || score[0] < best.score[0] - EPSILON
          || (Math.abs(score[0] - best.score[0]) <= EPSILON && score[1] < best.score[1] - EPSILON)
          || (Math.abs(score[0] - best.score[0]) <= EPSILON && Math.abs(score[1] - best.score[1]) <= EPSILON && score[2] < best.score[2] - EPSILON)) {
          best = { left: Number(left.toFixed(6)), score };
        }
      }
      if (best) return best.left;
    }
    return null;
  }
  function connectorFor(label, rect, options = {}) {
    const threshold = Math.max(0, Number(options.connectorThreshold ?? DEFAULT_CONNECTOR_THRESHOLD) || 0);
    let endX = label.anchor_x;
    if (label.anchor_x < rect.left) endX = rect.left; else if (label.anchor_x > rect.right) endX = rect.right;
    const distance = Math.abs(endX - label.anchor_x);
    if (distance <= threshold + EPSILON) return null;
    return Object.freeze({ x1: label.anchor_x, y1: label.anchor_y, x2: endX, y2: label.anchor_y, length: distance });
  }
  function recoverFragmentedNames(placed,deferred,reserved,viewport,gap,options) {
    const recoverable=deferred.filter(l=>l.reason==="collision_capacity");
    if (!recoverable.length) return;
    // Independent vertical conflict components: reflow annotation X only.
    const pending=[...placed,...recoverable].sort((a,b)=>
      (a.anchor_y-a.height/2)-(b.anchor_y-b.height/2) || a.person_id.localeCompare(b.person_id));
    const components=[];
    let group=[],end=-Infinity;
    for (const label of pending) {
      const top=label.anchor_y-label.height/2;
      if (group.length && top>=end+gap-EPSILON) {
        components.push(group); group=[]; end=-Infinity;
      }
      group.push(label);
      end=Math.max(end,top+label.height);
    }
    if (group.length) components.push(group);
    const compare=(a,b)=>a.person_id.localeCompare(b.person_id);
    for (const component of components) {
      // Keep extra work bounded during interactive exploration.
      if (component.length>32 || !component.some(l=>recoverable.includes(l))) continue;
      const ids=new Set(component.map(l=>l.person_id));
      const original=placed.filter(l=>ids.has(l.person_id));
      const fixed=original.filter(l=>l.forced);
      const fixedIds=new Set(fixed.map(l=>l.person_id));
      const oldIds=new Set(original.map(l=>l.person_id));
      const obstacles=[...reserved,...placed.filter(l=>!ids.has(l.person_id)),...fixed];
      const movable=component.filter(l=>!fixedIds.has(l.person_id));
      const byX=(a,b)=>a.anchor_x-b.anchor_x || compare(a,b);
      const byY=(a,b)=>a.anchor_y-b.anchor_y || byX(a,b);
      const orders=[byX,(a,b)=>byX(b,a),byY,(a,b)=>byY(b,a),
        (a,b)=>b.width-a.width||byY(a,b),(a,b)=>a.width-b.width||byY(a,b)];
      let best=null;
      for (const order of orders) {
        for (const direction of ["left","right"]) {
          const used=[...obstacles], next=[...fixed];
          for (const label of [...movable].sort((a,b)=>Number(oldIds.has(b.person_id))-Number(oldIds.has(a.person_id)) || order(a,b))) {
            const intervals=freeIntervals(label,used,{left:0,right:viewport.width},gap);
            if (!intervals.length) continue;
            const interval=direction==="left"?intervals[0]:intervals.at(-1);
            const x=direction==="left"?interval.left:interval.right-label.width;
            const rect=rectFor(label,x);
            const connector=connectorFor(label,rect,{...options,connectorThreshold:0});
            const homeLeft=Number.isFinite(label.home_min_left)?label.home_min_left:label.min_left;
            const homeRight=Number.isFinite(label.home_max_right)?label.home_max_right:label.max_right;
            const outside=rect.left<homeLeft-EPSILON||rect.right>homeRight+EPSILON;
            const accepted=Object.freeze({...label,label_x:x,label_y:label.anchor_y,rect,
              horizontal_shift:x+label.width/2-label.anchor_x,connector,
              recovered_with_connected_borrow:outside&&Boolean(connector)});
            next.push(accepted); used.push(accepted);
          }
          const nextIds=new Set(next.map(l=>l.person_id));
          if (next.length<=original.length || !original.every(l=>nextIds.has(l.person_id))) continue;
          const oldById=new Map(original.map(l=>[l.person_id,l]));
          const cost=next.reduce((sum,l)=>sum+Math.abs(l.horizontal_shift)
            +(oldById.has(l.person_id)?Math.abs(l.label_x-oldById.get(l.person_id).label_x):0),0);
          if (!best||next.length>best.rows.length||(next.length===best.rows.length&&cost<best.cost)) best={rows:next,cost};
        }
      }
      if (!best) continue;
      const retained=placed.filter(l=>!ids.has(l.person_id));
      placed.length=0; placed.push(...retained,...best.rows);
      const restored=new Set(best.rows.map(l=>l.person_id));
      const remaining=deferred.filter(l=>!restored.has(l.person_id));
      deferred.length=0; deferred.push(...remaining);
    }
  }
  function packLabels(labels, viewportInput, options = {}) {
    const viewport = Object.freeze({ width: positive(viewportInput?.width, "viewport.width"), height: positive(viewportInput?.height, "viewport.height") });
    const gap = Math.max(0, Number(options.gap ?? DEFAULT_HORIZONTAL_GAP) || 0);
    const normalized = (Array.isArray(labels) ? labels : []).map((label) => normalizeLabel(label, options));
    normalized.sort((a, b) => (a.forced !== b.forced ? (a.forced ? -1 : 1) : a.anchor_y - b.anchor_y || a.anchor_x - b.anchor_x || a.person_id.localeCompare(b.person_id)));
    const placed = [], deferred = [];
    const occupied = (options.reservedRects || []).filter(r=>r && [r.left,r.right,r.top,r.bottom].every(Number.isFinite) && r.right>r.left && r.bottom>r.top).map(rect=>({rect}));
    for (const label of normalized) {
      const preferredTop = label.anchor_y - label.height / 2;
      const preferredLeft = clamp(Number.isFinite(label.min_left) ? label.min_left : 0, 0, viewport.width);
      const preferredRight = clamp(Number.isFinite(label.max_right) ? label.max_right : viewport.width, preferredLeft, viewport.width);
      const preferredWidth = preferredRight - preferredLeft;
      const horizontalCapacity = horizontalBorrowEnabled(label, viewport.width, options) ? viewport.width : preferredWidth;
      if (preferredTop < -EPSILON || preferredTop + label.height > viewport.height + EPSILON || label.width > horizontalCapacity + EPSILON) { deferred.push(Object.freeze({ ...label, reason: "viewport_capacity" })); continue; }
      let accepted = null;
      const left = freeLeftPosition(label, occupied, viewport.width, gap, options);
      if (left != null) {
        const rect = rectFor(label, left);
        accepted = Object.freeze({ ...label, label_x: left, label_y: label.anchor_y, rect, horizontal_shift: left + label.width / 2 - label.anchor_x, connector: connectorFor(label, rect, options) });
      }
      if (accepted) { placed.push(accepted); occupied.push(accepted); } else deferred.push(Object.freeze({ ...label, reason: "collision_capacity" }));
    }
    // Only after trying every home-centred label, use remaining shared canvas
    // capacity for deferred names. Preserve all accepted labels and historical
    // Y, reserved rectangles, complete text, and real rail origin.
    if (options.recoverDeferredWithConnectedBorrow === true && options.keepBorrowedCenterInHome === true) {
      const remaining = [];
      for (const label of deferred) {
        if (label.reason !== "collision_capacity") { remaining.push(label); continue; }
        const left = freeLeftPosition(label, occupied, viewport.width, gap, {
          ...options, keepBorrowedCenterInHome:false, borrowHorizontalSpace:true
        });
        if (left == null) { remaining.push(label); continue; }
        const rect = rectFor(label,left);
        const connector = connectorFor(label,rect,{...options,connectorThreshold:0});
        // A cross-band inscription without a real connector is not a valid
        // recovery. Keep it accessible in the existing overflow instead.
        if (!connector) { remaining.push(label); continue; }
        const accepted=Object.freeze({...label,label_x:left,label_y:label.anchor_y,rect,horizontal_shift:left+label.width/2-label.anchor_x,connector,recovered_with_connected_borrow:true});
        placed.push(accepted); occupied.push(accepted);
      }
      deferred.length=0; deferred.push(...remaining);
    }
    if (options.recoverFragmentedNames===true && options.borrowHorizontalSpace===true) {
      const reserved=(options.reservedRects||[]).filter(r=>r&&[r.left,r.right,r.top,r.bottom].every(Number.isFinite)&&r.right>r.left&&r.bottom>r.top).map(rect=>({rect}));
      recoverFragmentedNames(placed,deferred,reserved,viewport,gap,options);
    }
    return Object.freeze({ placed: Object.freeze(placed), deferred: Object.freeze(deferred), viewport });
  }
  return Object.freeze({ DEFAULT_LABEL_HEIGHT, DEFAULT_MIN_LABEL_WIDTH, DEFAULT_MAX_LABEL_WIDTH, DEFAULT_CHAR_WIDTH, DEFAULT_CJK_CHAR_WIDTH, DEFAULT_LABEL_CHROME_WIDTH, DEFAULT_LABEL_WIDTH_SAFETY, DEFAULT_HORIZONTAL_GAP, DEFAULT_MAX_HORIZONTAL_SHIFT, isWideCodePoint, estimatedTextWidth, naturalWidth, estimateWidth, hasPresentationZone, preservesFullText, horizontalBorrowEnabled, normalizeLabel, rectFor, rectanglesOverlap, candidateLeftPositions, verticalRangeOverlaps, placementRanges, freeIntervals, freeLeftPosition, connectorFor, packLabels });
});