(() => {
  "use strict";

  const dataStore = window.ATLAS_CLIENT_DATA_STORE;
  const model = window.ATLAS_PERSON_SPACETIME_MODEL;
  const eraModel = window.ATLAS_PERSON_ERA_MODEL;
  const AXIS_WIDTH = 140;
  const ERA_AXIS_WIDTH = 68;
  const DEFAULT_TIMELINE_HEIGHT = 4200;
  // Shared actual name-rectangle height for clipping and packing (22px on every viewport).
  const PERSON_NAME_LABEL_PACK_HEIGHT = 22;
  const CAMERA_HEADER_HEIGHT = 36;
  const CAMERA_MIN_ZOOM = 0.5;
  const CAMERA_DEFAULT_ZOOM = 5;
  const CAMERA_MAX_ZOOM = 15;
  const CAMERA_ZOOM_STEP = 1.25;
  const GLOBAL_EXTENT_COMPRESSION = 0.748;
  const MOBILE_VIEWPORT_MAX_WIDTH = 760;
  const MOBILE_AXIS_WIDTH = 80;
  const MOBILE_ERA_AXIS_WIDTH = 36;
  const MOBILE_HEADER_HEIGHT = 34;
  const MOBILE_PRESENTATION_SCALE = 0.46;
  const FOCUS_DETAIL_ZOOM = 6.5;
  const RUNTIME_CORE_INDEPENDENT_ASSETS = Object.freeze([
    ["./atlas-person-spacetime-time-projection.js?v=20260920-exact-fit-floor", "ATLAS_PERSON_SPACETIME_TIME_PROJECTION"],
    ["./atlas-person-spacetime-space-axis.js?v=20261001-east-asia-v4", "ATLAS_PERSON_SPACETIME_SPACE_AXIS"],
    ["./atlas-person-spacetime-presentation-layout.js?v=20260903-south-asia-r3", "ATLAS_PERSON_SPACETIME_PRESENTATION_LAYOUT"],
    ["./atlas-person-spacetime-semantic-axis.js?v=20260920-exact-fit-floor&ui03p2=header-v1&ui03p3=place-groups-v1", "ATLAS_PERSON_SPACETIME_SEMANTIC_AXIS"],
    ["./atlas-person-spacetime-uncertainty.js?v=20260903-c6", "ATLAS_PERSON_SPACETIME_UNCERTAINTY"],
    ["./atlas-person-spacetime-temporal-certainty.js?v=20260906-boundary-certainty", "ATLAS_PERSON_SPACETIME_TEMPORAL_CERTAINTY"],
    ["./atlas-person-spacetime-control-state.js?v=20260923-spacetime-owner-v1", "ATLAS_PERSON_SPACETIME_CONTROL_STATE"],
    ["./atlas-person-spacetime-exploration.js?v=20260826-p11", "ATLAS_PERSON_SPACETIME_EXPLORATION"],
    ["./atlas-person-spacetime-data-parity.js?v=20260902-final-parity", "ATLAS_PERSON_SPACETIME_DATA_PARITY"],
    ["./atlas-person-spacetime-performance.js?v=20260826-p13", "ATLAS_PERSON_SPACETIME_PERFORMANCE"],
    ["./atlas-person-spacetime-person-tracks.js?v=20260902-inspector-evidence", "ATLAS_PERSON_SPACETIME_PERSON_TRACKS"],
    ["./atlas-person-spacetime-political-placement.js?v=20260918-opposition-context", "ATLAS_PERSON_SPACETIME_POLITICAL_PLACEMENT"],
    ["./atlas-person-spacetime-lod.js?v=20260920-exact-fit-floor", "ATLAS_PERSON_SPACETIME_LOD"],
    ["./atlas-person-spacetime-label-engine.js?v=20260920-global-name-overlay&homeband=20261121-centered-rail-origin-v1&homecenter=20261226-v1&joint=20261226-v1&coherence=20261226-v2&denseRecovery=20261226-v1&fragmentation=20261227-v1", "ATLAS_PERSON_SPACETIME_LABEL_ENGINE"]
  ]);
  const RUNTIME_OPTIONAL_ASSETS = Object.freeze({
    inspector: Object.freeze(["./atlas-person-spacetime-inspector.js?v=20260903-c8", "ATLAS_PERSON_SPACETIME_INSPECTOR"]),
    minimap: Object.freeze(["./atlas-person-spacetime-minimap.js?v=20260826-p12", "ATLAS_PERSON_SPACETIME_MINIMAP"])
  });
  const RUNTIME_SPACE_AXIS_DEPENDENT_ASSETS = Object.freeze([
    ["./atlas-person-spacetime-spatial-compile.js?v=20260903-taxonomy-r2", "ATLAS_PERSON_SPACETIME_SPATIAL_COMPILE"]
  ]);
  const RUNTIME_MEANWHILE_ASSET = Object.freeze([
    "./atlas-person-spacetime-meanwhile.js?v=20260902-active-activity&guard=20261121-valid-ordinal-v1",
    "ATLAS_PERSON_SPACETIME_MEANWHILE"
  ]);

  if (!dataStore || !model || !eraModel) {
    console.error("ATLAS spacetime view could not initialize required dependencies");
    return;
  }

  let runtimePromise = null;
  const optionalRuntimePromises = new Map();
  let meanwhileRuntimePromise = null;
  let meanwhileInteractionSerial = 0;
  let loadPromise = null;
  let dataLoadGeneration = 0;
  let persons = [];
  let spatialIndex = null;
  let compiledAtlasCache = null;
  let timelineCache = null;
  let searchTextCache = new Map();
  let query = "";
  let collapsedSearchQuery = null;
  let selectedPersonId = null;
  let externalFocusPersonId = null; // direct Person link stays visible while prior search remains intact
  let explorationOrigin = null; // transient evidence-backed Activity exploration scene
  let pendingActivityFocus = null; // focus the selected primary Activity, not the Person representative
  let selectedActivityId = null;
  let selectedTimeOrdinal = null;
  let pendingFocusPersonId = null;
  let resizeBound = false;
  let resizeFrame = 0;
  let cameraZoom = CAMERA_DEFAULT_ZOOM;
  let cameraScrollTop = 0;
  let cameraScrollLeft = 0;
  let cameraHorizontalGeometry = null;
  let pendingViewportHorizontalRatio = null;
  let pendingViewportCameraOrdinal = null;
  let cameraCenterOrdinal = null;
  let currentTimelineProjection = null;
  let pendingCameraAnchor = null;
  let meanwhileSelectedOrdinal = null;
  let meanwhileSelectionSource = null;
  let meanwhileRegionCode = "";
  let meanwhilePolityId = "";
  let resumeExplorationAfterDetail = false;
  let explorationHistorySnapshotTimer = null;

  function escapeHtml(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function text(value) {
    return value == null ? "" : String(value).trim();
  }

  function personLabel(person) {
    return text(person?.display_name) || text(person?.preferred_name_ko) || text(person?.canonical_name_en) || "이름 미상";
  }

  function polityLabel(activity) {
    return text(activity?.polity?.display_name) || text(activity?.polity?.preferred_name_ko) || text(activity?.polity?.canonical_name_en) || "정치체 미상";
  }

  function periodLabel(activity) {
    const temporalCertainty = window.ATLAS_PERSON_SPACETIME_TEMPORAL_CERTAINTY;
    if (!temporalCertainty?.periodLabel) throw new Error("ATLAS_SPACETIME_TEMPORAL_CERTAINTY_RUNTIME_MISSING");
    return temporalCertainty.periodLabel(activity, model.yearLabel);
  }

  function placementBasisLabel(segment) {
    if (segment?.historical_placement_basis !== "polity_place_function") return "검토된 정치체 권역";
    const typeLabel = ({ capital: "수도", royal_court: "왕정 중심", royal_residence: "왕실 거점", imperial_court_core: "제국 궁정 중심", political_center: "정치 중심", administrative_center: "행정 중심" })[segment?.place_function_type] || "정치체 장소 기능";
    return `${typeLabel}: ${segment.location_label || segment.place_name || "미상"}`;
  }

  function spatialPrecisionLabel(segment) {
    return ({ place: "장소", subregion: "하위 권역", macroregion: "대권역", unresolved: "미확정" })[text(segment?.spatial_precision)] || text(segment?.spatial_precision) || "미확정";
  }

  function normalizedEvidenceRefs(refs) {
    return [...new Set((Array.isArray(refs) ? refs : []).map(text).filter(Boolean))];
  }

  function placeFunctionEvidence(segment) {
    return (Array.isArray(segment?.active_place_functions) ? segment.active_place_functions : []).map((fn) => {
      const typeLabel = ({ capital: "수도", royal_court: "왕정 중심", royal_residence: "왕실 거점", imperial_court_core: "제국 궁정 중심", political_center: "정치 중심", administrative_center: "행정 중심" })[text(fn?.function_type)] || text(fn?.function_type) || "장소 기능";
      const confidence = text(fn?.confidence);
      return `${typeLabel}: ${text(fn?.place_name) || "미상"}${confidence ? ` · ${confidence}` : ""}`;
    });
  }

  function evidenceRefsHtml(label, refs) {
    const normalized = normalizedEvidenceRefs(refs);
    return `<div class="spacetime-selection-evidence-sources"><b>${escapeHtml(label)}</b><span>${normalized.length ? normalized.map((ref) => escapeHtml(ref)).join(" · ") : "없음"}</span></div>`;
  }

  function renderSelectionEvidence(segment) {
    const placeFunctions = placeFunctionEvidence(segment);
    const historicalRefs = normalizedEvidenceRefs(segment?.historical_source_refs);
    const displayRefs = normalizedEvidenceRefs(segment?.display_source_refs);
    return `<article class="spacetime-selection-evidence-row">
      <div class="spacetime-selection-evidence-head"><strong>${escapeHtml(polityLabel(segment.activity))}</strong><span>${escapeHtml(periodLabel(segment.activity))}</span></div>
      <div class="spacetime-selection-evidence-meta"><span>공간 정밀도: <b>${escapeHtml(spatialPrecisionLabel(segment))}</b></span><span>배치 근거: <b>${escapeHtml(placementBasisLabel(segment))}</b></span></div>
      <div class="spacetime-selection-evidence-meta"><span>장소·권역: <b>${escapeHtml(text(segment.place_name) || text(segment.subregion_code) || text(segment.macroregion_code) || "미확정")}</b></span><span>신뢰도: <b>${escapeHtml([text(segment.historical_confidence), text(segment.display_confidence)].filter(Boolean).join(" / ") || "미상")}</b></span></div>
      <div class="spacetime-selection-evidence-place"><b>장소 근거</b><span>${placeFunctions.length ? placeFunctions.map((value) => escapeHtml(value)).join(" · ") : "검토된 장소 기능 없음"}</span></div>
      ${evidenceRefsHtml("역사 배치 근거", historicalRefs)}
      ${evidenceRefsHtml("표시 정밀도 근거", displayRefs)}
      <div class="spacetime-selection-evidence-note">ATLAS 시공간 배치 기준이며 실제 거주 위치·활동 영역·이동 경로를 뜻하지 않습니다.</div>
    </article>`;
  }

  function loadScriptOnce(src, globalName) {
    if (window[globalName]) return Promise.resolve(window[globalName]);

    let script = document.querySelector(`script[data-atlas-spacetime-runtime="${src}"]`);
    const created = !script;
    if (!script) {
      script = document.createElement("script");
      script.src = src;
      script.async = true;
      script.dataset.atlasSpacetimeRuntime = src;
    }

    const promise = new Promise((resolve, reject) => {
      if (window[globalName]) {
        resolve(window[globalName]);
        return;
      }
      script.addEventListener("load", () => {
        if (window[globalName]) {
          resolve(window[globalName]);
          return;
        }
        script.remove?.();
        reject(new Error(`ATLAS_SPACETIME_RUNTIME_MISSING: ${globalName}`));
      }, { once: true });
      script.addEventListener("error", () => {
        script.remove?.();
        reject(new Error(`ATLAS_SPACETIME_RUNTIME_LOAD_FAILED: ${src}`));
      }, { once: true });
    });

    if (created) document.body.appendChild(script);
    return promise;
  }

  function ensureOptionalRuntime(key) {
    const asset = RUNTIME_OPTIONAL_ASSETS[key];
    if (!asset) return Promise.reject(new Error(`ATLAS_SPACETIME_OPTIONAL_RUNTIME_UNKNOWN: ${key}`));
    const [src, globalName] = asset;
    if (window[globalName]) return Promise.resolve(window[globalName]);
    if (optionalRuntimePromises.has(key)) return optionalRuntimePromises.get(key);

    const promise = loadScriptOnce(src, globalName)
      .catch((error) => {
        optionalRuntimePromises.delete(key);
        throw error;
      });
    optionalRuntimePromises.set(key, promise);
    return promise;
  }

  function ensureInspectorModule() {
    return ensureOptionalRuntime("inspector");
  }

  function ensureMinimapModule() {
    return ensureOptionalRuntime("minimap");
  }

  function scheduleOptionalRuntimePrefetch(key, onReady = null) {
    const load = () => ensureOptionalRuntime(key)
      .then((api) => {
        if (typeof onReady === "function") onReady(api);
        return api;
      })
      .catch((error) => console.error(`ATLAS spacetime optional runtime failed: ${key}`, error));
    if (typeof window.requestIdleCallback === "function") {
      window.requestIdleCallback(load, { timeout: 1200 });
    } else {
      window.setTimeout(load, 0);
    }
  }

  function ensureRuntimeModules() {
    if (runtimePromise) return runtimePromise;

    const independentLoads = new Map(RUNTIME_CORE_INDEPENDENT_ASSETS.map(([src, globalName]) => [
      globalName,
      loadScriptOnce(src, globalName)
    ]));
    const spaceAxisReady = independentLoads.get("ATLAS_PERSON_SPACETIME_SPACE_AXIS");
    const dependentLoad = spaceAxisReady.then(() =>
      Promise.all(RUNTIME_SPACE_AXIS_DEPENDENT_ASSETS.map(([src, globalName]) => loadScriptOnce(src, globalName)))
    );

    runtimePromise = Promise.all([...independentLoads.values(), dependentLoad])
      .then(() => runtime())
      .catch((error) => {
        runtimePromise = null;
        throw error;
      });
    return runtimePromise;
  }

  function ensureMeanwhileModule() {
    const [src, globalName] = RUNTIME_MEANWHILE_ASSET;
    if (window[globalName]) return Promise.resolve(window[globalName]);
    if (meanwhileRuntimePromise) return meanwhileRuntimePromise;

    meanwhileRuntimePromise = loadScriptOnce(src, globalName)
      .catch((error) => {
        meanwhileRuntimePromise = null;
        throw error;
      });
    return meanwhileRuntimePromise;
  }

  function meanwhileRuntime() {
    const api = window.ATLAS_PERSON_SPACETIME_MEANWHILE;
    if (!api?.summarize) throw new Error("ATLAS_SPACETIME_MEANWHILE_RUNTIME_MISSING");
    return api;
  }

  function runtime() {
    const api = {
      timeProjection: window.ATLAS_PERSON_SPACETIME_TIME_PROJECTION,
      spaceAxis: window.ATLAS_PERSON_SPACETIME_SPACE_AXIS,
      presentationLayout: window.ATLAS_PERSON_SPACETIME_PRESENTATION_LAYOUT,
      semanticAxis: window.ATLAS_PERSON_SPACETIME_SEMANTIC_AXIS,
      uncertainty: window.ATLAS_PERSON_SPACETIME_UNCERTAINTY,
      temporalCertainty: window.ATLAS_PERSON_SPACETIME_TEMPORAL_CERTAINTY,
      exploration: window.ATLAS_PERSON_SPACETIME_EXPLORATION,
      dataParity: window.ATLAS_PERSON_SPACETIME_DATA_PARITY,
      performance: window.ATLAS_PERSON_SPACETIME_PERFORMANCE,
      spatialCompile: window.ATLAS_PERSON_SPACETIME_SPATIAL_COMPILE,
      personTracks: window.ATLAS_PERSON_SPACETIME_PERSON_TRACKS,
      politicalPlacement: window.ATLAS_PERSON_SPACETIME_POLITICAL_PLACEMENT,
      lod: window.ATLAS_PERSON_SPACETIME_LOD,
      labelEngine: window.ATLAS_PERSON_SPACETIME_LABEL_ENGINE
    };
    if (Object.values(api).some((value) => !value)) throw new Error("ATLAS_SPACETIME_RUNTIME_INCOMPLETE");
    return api;
  }

  function inspectorRuntime() {
    const api = window.ATLAS_PERSON_SPACETIME_INSPECTOR;
    if (!api?.groupActivities || !api?.selectedActivity) throw new Error("ATLAS_SPACETIME_INSPECTOR_RUNTIME_MISSING");
    return api;
  }

  function minimapRuntime() {
    const api = window.ATLAS_PERSON_SPACETIME_MINIMAP;
    if (!api?.viewportRect || !api?.projectItems) throw new Error("ATLAS_SPACETIME_MINIMAP_RUNTIME_MISSING");
    return api;
  }

  function viewportFitMinimumZoom(scroll, referenceZoom = cameraZoom) {
    const geometry = horizontalCameraGeometry(scroll);
    const reference = Number(referenceZoom);
    if (!geometry || !(reference > 0)) return CAMERA_MIN_ZOOM;
    const usableWidth = Math.max(1, geometry.viewport_width - geometry.axis_width);
    const worldWidthAtOne = geometry.world_width / reference;
    if (!(worldWidthAtOne > 0)) return CAMERA_MIN_ZOOM;
    return Math.min(CAMERA_MAX_ZOOM, Math.max(CAMERA_MIN_ZOOM, usableWidth / worldWidthAtOne));
  }

  function clampCameraZoom(value, scroll = null) {
    const numeric = Number(value);
    const minimum = scroll ? viewportFitMinimumZoom(scroll, cameraZoom) : CAMERA_MIN_ZOOM;
    if (!Number.isFinite(numeric)) return minimum;
    return Math.min(CAMERA_MAX_ZOOM, Math.max(minimum, numeric));
  }

  function syncViewportFitMinimum(mount, scroll) {
    const minimum = viewportFitMinimumZoom(scroll, cameraZoom);
    mount.dataset.spacetimeMinimumZoomPercent = String(Math.round(minimum * 100));
    window.ATLAS_PERSON_SPACETIME_CONTROL_STATE?.syncZoomControlState?.(mount);
    return minimum;
  }

  function cameraZoomLabel() {
    return `${Math.round(cameraZoom * 100)}%`;
  }

  function responsivePresentationMetrics(viewportWidth) {
    const viewport = Number(viewportWidth);
    const mobile = Number.isFinite(viewport) && viewport <= MOBILE_VIEWPORT_MAX_WIDTH;
    return Object.freeze({
      mobile,
      axisWidth: mobile ? MOBILE_AXIS_WIDTH : AXIS_WIDTH,
      eraAxisWidth: mobile ? MOBILE_ERA_AXIS_WIDTH : ERA_AXIS_WIDTH,
      headerHeight: mobile ? MOBILE_HEADER_HEIGHT : CAMERA_HEADER_HEIGHT,
      extentScale: mobile ? MOBILE_PRESENTATION_SCALE : 1
    });
  }

  function cameraHeaderHeight(scroll) {
    const canvas = scroll?.querySelector?.(".spacetime-canvas");
    const offsetTop = Number(canvas?.offsetTop);
    if (offsetTop > 0) return offsetTop;
    const styleTop = Number.parseFloat(canvas?.style?.top || "");
    return styleTop > 0 ? styleTop : CAMERA_HEADER_HEIGHT;
  }

  function cameraInsets(scroll) {
    const geometry = horizontalCameraGeometry(scroll);
    return Object.freeze({
      left: geometry?.axis_width ?? AXIS_WIDTH,
      top: cameraHeaderHeight(scroll)
    });
  }

  function cameraViewportCenterY(scroll) {
    const headerHeight = cameraHeaderHeight(scroll);
    const usableHeight = Math.max(1, scroll.clientHeight - headerHeight);
    return headerHeight + usableHeight / 2;
  }

  // History-scoped exploration snapshot: no database, account profile, or cross-tab persistence.
  // The canonical route must match before a snapshot can affect a newly loaded view.
  // Never infer a polity from a similar label. All choices are bound to
  // primary Activities with reviewed historical time and world placement.
  function isReviewedPolityAtMoment(polityId, ordinal, regionCode = "") {
    if (!text(polityId) || !Number.isInteger(ordinal)) return false;
    return compileAtlas().partitioned.tracks.some((track) =>
      (track.primary_segments || []).some((segment) =>
        text(segment.activity?.polity?.id) === polityId
        && Number.isInteger(segment.start_ordinal) && Number.isInteger(segment.end_ordinal)
        && segment.start_ordinal <= ordinal && ordinal <= segment.end_ordinal
        && (!regionCode || segment.macroregion_code === regionCode)
      )
    );
  }

  function captureExplorationState() {
    const route = window.ATLAS_ENTITY_ROUTE?.parseHash?.(window.location.hash);
    if (route?.domain !== "spacetime") return null;
    const scroll = document.getElementById("personSpacetimeMount")?.querySelector?.(".spacetime-scroll");
    if (scroll && currentTimelineProjection) {
      updateCameraPosition(scroll, currentTimelineProjection);
      rememberHorizontalCameraGeometry(scroll);
    }
    return {
      version: 1,
      routeHash: route.canonical_hash,
      selectedPersonId, selectedActivityId, selectedTimeOrdinal,
      query: query.slice(0, 240),
      zoom: cameraZoom,
      scrollLeft: cameraScrollLeft,
      scrollTop: cameraScrollTop,
      centerOrdinal: Number.isFinite(cameraCenterOrdinal) ? cameraCenterOrdinal : null,
      horizontalRatio: horizontalCameraRatioFromStoredGeometry(),
      meanwhileOrdinal: Number.isInteger(meanwhileSelectedOrdinal) ? meanwhileSelectedOrdinal : null,
      meanwhileSource: meanwhileSelectionSource,
      regionCode: meanwhileRegionCode,
      polityId: meanwhilePolityId,
      activityOrigin: explorationOrigin ? { ...explorationOrigin } : null
    };
  }

  function persistExplorationState() {
    const snapshot = captureExplorationState();
    if (!snapshot) return false;
    const base = history.state && typeof history.state === "object" && !Array.isArray(history.state) ? history.state : {};
    try {
      history.replaceState({ ...base, atlasSpacetimeExplorationV1: snapshot }, "", window.location.href);
      return true;
    } catch (error) {
      console.warn("ATLAS exploration history snapshot unavailable", error);
      return false;
    }
  }

  function scheduleExplorationSnapshot() {
    if (explorationHistorySnapshotTimer != null) clearTimeout(explorationHistorySnapshotTimer);
    explorationHistorySnapshotTimer = setTimeout(() => {
      explorationHistorySnapshotTimer = null;
      persistExplorationState();
    }, 220);
  }

  function restoreExplorationState(snapshot, requestedPersonId, requestedActivityId) {
    const route = window.ATLAS_ENTITY_ROUTE?.parseHash?.(window.location.hash);
    if (!snapshot || snapshot.version !== 1 || route?.domain !== "spacetime"
      || snapshot.routeHash !== route.canonical_hash) return false;
    const id = window.ATLAS_ENTITY_ROUTE?.normalizeUuid?.(snapshot.selectedPersonId) || null;
    const activityId = window.ATLAS_ENTITY_ROUTE?.normalizeUuid?.(snapshot.selectedActivityId) || null;
    if (id !== requestedPersonId || (requestedActivityId && activityId !== requestedActivityId)) return false;
    const range = timelineRange();
    const start = model.historicalYearToOrdinal(range.start_year);
    const end = model.historicalYearToOrdinal(range.end_year);
    if (!Number.isInteger(start) || !Number.isInteger(end)) return false;
    const within = (number) => Number.isFinite(number) && number >= start && number <= end;
    const track = id ? compileAtlas().partitioned.tracks.find((item) => item.person_id === id) : null;
    if (id && !track) return false;
    if (activityId && (!track || !inspectorRuntime().selectedActivity(track, activityId))) return false;

    query = typeof snapshot.query === "string" ? snapshot.query.slice(0, 240) : "";
    cameraZoom = Number.isFinite(snapshot.zoom)
      ? Math.min(CAMERA_MAX_ZOOM, Math.max(CAMERA_MIN_ZOOM, snapshot.zoom))
      : CAMERA_DEFAULT_ZOOM;
    cameraScrollLeft = Number.isFinite(snapshot.scrollLeft) ? Math.max(0, snapshot.scrollLeft) : 0;
    cameraScrollTop = Number.isFinite(snapshot.scrollTop) ? Math.max(0, snapshot.scrollTop) : 0;
    pendingViewportHorizontalRatio = Number.isFinite(snapshot.horizontalRatio)
      && snapshot.horizontalRatio >= 0 && snapshot.horizontalRatio <= 1 ? snapshot.horizontalRatio : null;
    pendingViewportCameraOrdinal = within(snapshot.centerOrdinal) ? snapshot.centerOrdinal : null;
    cameraCenterOrdinal = pendingViewportCameraOrdinal;
    selectedPersonId = id;
    externalFocusPersonId = id;
    selectedActivityId = activityId;
    selectedTimeOrdinal = Number.isInteger(snapshot.selectedTimeOrdinal) && within(snapshot.selectedTimeOrdinal)
      ? snapshot.selectedTimeOrdinal : null;
    meanwhileSelectedOrdinal = Number.isInteger(snapshot.meanwhileOrdinal)
      && within(snapshot.meanwhileOrdinal) && window.ATLAS_PERSON_SPACETIME_MEANWHILE?.summarize
      ? snapshot.meanwhileOrdinal : null;
    meanwhileSelectionSource = meanwhileSelectedOrdinal != null
      && ["manual", "activity", "exploration"].includes(snapshot.meanwhileSource) ? snapshot.meanwhileSource : null;
    meanwhileRegionCode = meanwhileSelectedOrdinal != null
      && model.REGION_DEFINITIONS.some((region) => region.code === snapshot.regionCode)
      ? snapshot.regionCode : "";
    meanwhilePolityId = isReviewedPolityAtMoment(snapshot.polityId, meanwhileSelectedOrdinal, meanwhileRegionCode)
      ? snapshot.polityId : "";
    pendingFocusPersonId = null;
    const prior = snapshot.activityOrigin;
    const priorPersonId = window.ATLAS_ENTITY_ROUTE?.normalizeUuid?.(prior?.personId) || null;
    const priorActivityId = window.ATLAS_ENTITY_ROUTE?.normalizeUuid?.(prior?.activityId) || null;
    const priorTrack = priorPersonId
      ? compileAtlas().partitioned.tracks.find((item) => item.person_id === priorPersonId) : null;
    const validOrigin = priorActivityId && priorTrack?.primary_segments?.some(
      (segment) => segment.activity_id === priorActivityId
    );
    explorationOrigin = validOrigin ? Object.freeze({
      personId: priorPersonId,
      activityId: priorActivityId,
      query: typeof prior.query === "string" ? prior.query.slice(0, 240) : "",
      zoom: Number.isFinite(prior.zoom)
        ? Math.min(CAMERA_MAX_ZOOM, Math.max(CAMERA_MIN_ZOOM, prior.zoom)) : CAMERA_DEFAULT_ZOOM,
      scrollLeft: Number.isFinite(prior.scrollLeft) ? Math.max(0, prior.scrollLeft) : 0,
      scrollTop: Number.isFinite(prior.scrollTop) ? Math.max(0, prior.scrollTop) : 0,
      centerOrdinal: within(prior.centerOrdinal) ? prior.centerOrdinal : null,
      horizontalRatio: Number.isFinite(prior.horizontalRatio)
        && prior.horizontalRatio >= 0 && prior.horizontalRatio <= 1 ? prior.horizontalRatio : null,
      meanwhileOrdinal: Number.isInteger(prior.meanwhileOrdinal) && within(prior.meanwhileOrdinal)
        ? prior.meanwhileOrdinal : null,
      meanwhileSource: ["manual", "activity", "exploration"].includes(prior.meanwhileSource)
        ? prior.meanwhileSource : null,
      regionCode: model.REGION_DEFINITIONS.some((region) => region.code === prior.regionCode) ? prior.regionCode : "",
      polityId: isReviewedPolityAtMoment(prior.polityId, prior.meanwhileOrdinal, prior.regionCode)
        ? prior.polityId : ""
    }) : null;
    pendingActivityFocus = null;
    pendingCameraAnchor = null;
    return true;
  }

  function captureRenderFocus(mount) {
    const active = document.activeElement;
    if (!active || !mount?.contains?.(active)) return null;
    if (active.id) return Object.freeze({ id: active.id, viewport: false });
    // Dense overflow buttons are replaced by renderInto(); track the
    // canonical Person, not a recycled list position or DOM id.
    const viewportPolityKey = active.dataset?.spacetimeIndexPolity;
    if (viewportPolityKey) return Object.freeze({ viewportPolityKey });
    const overflowPersonId = active.dataset?.spacetimeOverflowPerson;
    if (overflowPersonId) return Object.freeze({ overflowPersonId });
    const { spacetimeInspectorActivity, spacetimePerson } = active.dataset || {};
    if (spacetimeInspectorActivity && spacetimePerson) {
      return Object.freeze({ activityId: spacetimeInspectorActivity, personId: spacetimePerson });
    }
    const canvasKind = active.classList?.contains?.("spacetime-track-label") ? "label"
      : active.classList?.contains?.("spacetime-track-rail") ? "rail"
      : active.classList?.contains?.("spacetime-activity-glyph") ? "glyph"
      : active.classList?.contains?.("spacetime-spatial-uncertainty") ? "uncertainty" : null;
    const canvasActivityId = active.dataset?.spacetimeActivity;
    if (canvasKind && spacetimePerson && (canvasKind === "label" || canvasActivityId)) {
      // These buttons have no DOM id, and the canvas is rebuilt after a
      // keyboard click. Preserve the actual Person+Activity identity, not a
      // recycled list position or a spatial/geographic label.
      return Object.freeze({
        canvasKind, canvasPersonId: spacetimePerson,
        canvasActivityId: canvasKind === "label" ? null : canvasActivityId
      });
    }
    if (active.classList?.contains?.("spacetime-scroll")) return Object.freeze({ id: null, viewport: true });
    return null;
  }

  function restoreRenderFocus(mount, snapshot) {
    if (!snapshot) return false;
    let target = snapshot.id ? document.getElementById(snapshot.id) : null;
    if (snapshot.viewport) target = mount?.querySelector?.(".spacetime-scroll");
    if (snapshot.viewportPolityKey) target = [...mount.querySelectorAll("[data-spacetime-index-polity]")].find(node=>node.dataset.spacetimeIndexPolity===snapshot.viewportPolityKey);
    if (snapshot.overflowPersonId) {
      const personId = snapshot.overflowPersonId;
      const heading = mount?.querySelector?.("[data-spacetime-inspector-name]");
      if (selectedPersonId === personId && heading?.dataset?.spacetimeInspectorName === personId) {
        // A chosen Person usually leaves the deferred-name list. Move focus
        // to that same Person's Inspector, never to a different Person.
        target = heading;
      } else {
        target = Array.from(mount?.querySelectorAll?.("[data-spacetime-overflow-person]") || []).find(
          (button) => button.dataset.spacetimeOverflowPerson === personId
        );
      }
    }
    if (snapshot.activityId) {
      target = Array.from(mount?.querySelectorAll?.("[data-spacetime-inspector-activity]") || []).find(
        (button) => button.dataset.spacetimeInspectorActivity === snapshot.activityId
          && button.dataset.spacetimePerson === snapshot.personId
      );
    }
    if (snapshot.canvasKind) {
      const selector = snapshot.canvasKind === "label" ? ".spacetime-track-label"
        : snapshot.canvasKind === "rail" ? ".spacetime-track-rail"
        : snapshot.canvasKind === "glyph" ? ".spacetime-activity-glyph"
        : snapshot.canvasKind === "uncertainty" ? ".spacetime-spatial-uncertainty" : null;
      target = selector ? Array.from(mount?.querySelectorAll?.(selector) || []).find(
        (button) => button.dataset.spacetimePerson === snapshot.canvasPersonId
          && (snapshot.canvasKind === "label"
            || button.dataset.spacetimeActivity === snapshot.canvasActivityId)
      ) : null;
    }
    if (!target || !mount?.contains?.(target) || typeof target.focus !== "function") return false;
    try { target.focus({ preventScroll: true }); }
    catch { target.focus(); }
    return true;
  }

  function horizontalCameraGeometry(scroll) {
    const canvas = scroll?.querySelector?.(".spacetime-canvas");
    if (!scroll || !canvas) return null;
    const offsetWidth = Number(canvas.offsetWidth);
    const styleWidth = Number.parseFloat(canvas.style?.width || "");
    const worldWidth = offsetWidth > 0 ? offsetWidth : styleWidth;
    if (!(worldWidth > 0)) return null;
    const offsetLeft = Number(canvas.offsetLeft);
    return {
      viewport_width: Math.max(1, Number(scroll.clientWidth) || 0),
      axis_width: offsetLeft > 0 ? offsetLeft : AXIS_WIDTH,
      world_width: worldWidth
    };
  }

  function rememberHorizontalCameraGeometry(scroll) {
    const geometry = horizontalCameraGeometry(scroll);
    if (geometry) cameraHorizontalGeometry = geometry;
  }

  function horizontalCameraRatioFromStoredGeometry() {
    const controlState = window.ATLAS_PERSON_SPACETIME_CONTROL_STATE;
    if (!cameraHorizontalGeometry || !controlState?.horizontalCenterRatio) return null;
    return controlState.horizontalCenterRatio(
      cameraScrollLeft,
      cameraHorizontalGeometry.viewport_width,
      cameraHorizontalGeometry.axis_width,
      cameraHorizontalGeometry.world_width
    );
  }

  function scrollLeftForHorizontalCameraRatio(scroll, ratio) {
    const controlState = window.ATLAS_PERSON_SPACETIME_CONTROL_STATE;
    const geometry = horizontalCameraGeometry(scroll);
    if (!geometry || ratio == null || !controlState?.scrollLeftForHorizontalCenter) return null;
    return controlState.scrollLeftForHorizontalCenter(
      ratio,
      geometry.viewport_width,
      geometry.axis_width,
      geometry.world_width
    );
  }

  function updateCameraPosition(scroll, projection) {
    cameraScrollTop = scroll.scrollTop;
    cameraScrollLeft = scroll.scrollLeft;
    if (!projection?.screenToWorldOrdinal) return;
    const canvasY = Math.max(0, scroll.scrollTop + cameraViewportCenterY(scroll) - cameraHeaderHeight(scroll));
    cameraCenterOrdinal = projection.screenToWorldOrdinal(canvasY);
  }

  function cameraViewportCenterX(scroll) {
    const axisWidth = horizontalCameraGeometry(scroll)?.axis_width ?? AXIS_WIDTH;
    const usableWidth = Math.max(1, scroll.clientWidth - axisWidth);
    return axisWidth + usableWidth / 2;
  }

  function horizontalPointerRatio(scroll, viewportX) {
    const geometry = horizontalCameraGeometry(scroll);
    if (!geometry) return null;
    const raw = viewportX != null && Number.isFinite(Number(viewportX)) ? Number(viewportX) : cameraViewportCenterX(scroll);
    const safe = Math.min(geometry.viewport_width, Math.max(geometry.axis_width, raw));
    const localX = Math.max(0, safe - geometry.axis_width);
    return Math.min(1, Math.max(0, (scroll.scrollLeft + localX) / geometry.world_width));
  }

  function scrollLeftForHorizontalPointerRatio(scroll, ratio, viewportX) {
    const geometry = horizontalCameraGeometry(scroll);
    if (!geometry || ratio == null) return null;
    const raw = viewportX != null && Number.isFinite(Number(viewportX)) ? Number(viewportX) : cameraViewportCenterX(scroll);
    const safe = Math.min(geometry.viewport_width, Math.max(geometry.axis_width, raw));
    const localX = Math.max(0, safe - geometry.axis_width);
    const usableWidth = Math.max(1, geometry.viewport_width - geometry.axis_width);
    const maxScroll = Math.max(0, geometry.world_width - usableWidth);
    const target = Math.min(1, Math.max(0, Number(ratio))) * geometry.world_width - localX;
    return Math.min(maxScroll, Math.max(0, target));
  }

  function requestCameraZoom(mount, nextZoom, viewportX = null, viewportY = null) {
    const scroll = mount.querySelector(".spacetime-scroll");
    if (!scroll || !currentTimelineProjection?.screenToWorldOrdinal) return;
    const clampedZoom = clampCameraZoom(nextZoom, scroll);
    if (Math.abs(clampedZoom - cameraZoom) < 1e-9) return;
    const rawViewportX = viewportX != null && Number.isFinite(Number(viewportX)) ? Number(viewportX) : cameraViewportCenterX(scroll);
    const rawViewportY = viewportY != null && Number.isFinite(Number(viewportY)) ? Number(viewportY) : cameraViewportCenterY(scroll);
    const insets = cameraInsets(scroll);
    const safeViewportX = Math.min(scroll.clientWidth, Math.max(insets.left, rawViewportX));
    const safeViewportY = Math.min(scroll.clientHeight, Math.max(insets.top, rawViewportY));
    const currentCanvasY = Math.max(0, scroll.scrollTop + safeViewportY - insets.top);
    pendingCameraAnchor = {
      ordinal: currentTimelineProjection.screenToWorldOrdinal(currentCanvasY),
      viewport_y: safeViewportY,
      horizontal_ratio: horizontalPointerRatio(scroll, safeViewportX),
      viewport_x: safeViewportX
    };
    cameraZoom = clampedZoom;
    renderInto(mount);
  }

  function invalidateMeanwhileInteraction() {
    meanwhileInteractionSerial += 1;
    return meanwhileInteractionSerial;
  }

  function clearActivityLinkedMeanwhile() {
    if (meanwhileSelectionSource === "activity") {
      meanwhileSelectedOrdinal = null;
      meanwhileSelectionSource = null;
      meanwhileRegionCode = "";
      meanwhilePolityId = "";
    }
  }

  async function selectPerson(mount, personId, options = {}) {
    const interactionSerial = invalidateMeanwhileInteraction();
    const nextPersonId = personId || null;
    if (nextPersonId) {
      try {
        await ensureInspectorModule();
      } catch (error) {
        console.error("ATLAS inspector runtime failed", error);
        return false;
      }
      if (interactionSerial !== meanwhileInteractionSerial || !mount?.isConnected) return false;
    }
    if (options.preserveActivity !== true || nextPersonId !== selectedPersonId) {
      if (explorationOrigin && meanwhileSelectionSource === "activity") meanwhileSelectionSource = "exploration";
      else clearActivityLinkedMeanwhile();
      selectedActivityId = null;
      selectedTimeOrdinal = null;
    }
    selectedPersonId = nextPersonId;
    externalFocusPersonId = nextPersonId; // explicit choice stays visible with existing search
    if (selectedPersonId) window.dispatchEvent(new CustomEvent("atlas-spacetime-person-selected", { detail: { personId:selectedPersonId } }));
    pendingFocusPersonId = options.focus === false ? null : selectedPersonId;
    if (options.fromSearch && selectedPersonId) collapsedSearchQuery = query;
    if (selectedPersonId && options.detail) {
      cameraZoom = Math.max(cameraZoom, FOCUS_DETAIL_ZOOM);
      pendingCameraAnchor = null;
    }
    renderInto(mount);
    if (options.fromSearch && selectedPersonId) mount.querySelector(".spacetime-scroll")?.focus({preventScroll:true});
    return true;
  }

  async function selectActivity(mount, personId, activityId, options = {}) {
    const interactionSerial = invalidateMeanwhileInteraction();
    try {
      await ensureInspectorModule();
    } catch (error) {
      console.error("ATLAS inspector runtime failed", error);
      return false;
    }
    if (interactionSerial !== meanwhileInteractionSerial || !mount?.isConnected) return false;
    const inspector = inspectorRuntime();
    const track = compileAtlas().partitioned.tracks.find((item) => item.person_id === personId) || null;
    const activity = inspector.selectedActivity(track, activityId);
    if (!track || !activity) return false;

    const nextTimeOrdinal = activity.midpoint_ordinal;
    let meanwhileReady = false;
    if (Number.isInteger(nextTimeOrdinal)) {
      try {
        await ensureMeanwhileModule();
        meanwhileReady = true;
      } catch (error) {
        console.error("ATLAS Meanwhile runtime failed", error);
      }
      if (interactionSerial !== meanwhileInteractionSerial || !mount?.isConnected) return false;
    }

    selectedPersonId = track.person_id;
    selectedActivityId = activity.activity_id;
    selectedTimeOrdinal = nextTimeOrdinal;
    meanwhileRegionCode = "";
    meanwhilePolityId = "";
    if (Number.isInteger(selectedTimeOrdinal) && meanwhileReady) {
      meanwhileSelectedOrdinal = selectedTimeOrdinal;
      meanwhileSelectionSource = "activity";
    } else {
      clearActivityLinkedMeanwhile();
    }
    pendingFocusPersonId = null;
    pendingActivityFocus = options.focus === true && Number.isInteger(selectedTimeOrdinal)
      ? { personId:track.person_id, activityId:activity.activity_id, ordinal:selectedTimeOrdinal } : null;
    externalFocusPersonId = track.person_id;
    renderInto(mount);
    window.dispatchEvent(new CustomEvent("atlas-spacetime-activity-selected", {
      detail: { personId: track.person_id, activityId: activity.activity_id }
    }));
    return true;
  }

  function rememberActivityOrigin(mount, personId, activityId) {
    const scroll = mount?.querySelector?.(".spacetime-scroll");
    if (scroll && currentTimelineProjection) {
      updateCameraPosition(scroll, currentTimelineProjection);
      rememberHorizontalCameraGeometry(scroll);
    }
    explorationOrigin = Object.freeze({
      personId, activityId, query, zoom: cameraZoom,
      scrollLeft: scroll?.scrollLeft ?? cameraScrollLeft,
      scrollTop: scroll?.scrollTop ?? cameraScrollTop,
      centerOrdinal: cameraCenterOrdinal,
      horizontalRatio: horizontalCameraRatioFromStoredGeometry(),
      meanwhileOrdinal: meanwhileSelectedOrdinal,
      meanwhileSource: meanwhileSelectionSource,
      regionCode: meanwhileRegionCode,
      polityId: meanwhilePolityId
    });
    // The first Activity selection rendered before the origin was recorded.
    // Insert the live return control without redrawing the expensive world canvas.
    const toolbar = mount?.querySelector?.(".spacetime-toolbar");
    if (toolbar && !toolbar.querySelector("#spacetimeReturnToActivity")) {
      const button = document.createElement("button");
      button.id = "spacetimeReturnToActivity";
      button.type = "button";
      button.className = "spacetime-return-activity";
      button.textContent = "↶ 시작 활동 시점으로";
      button.title = "처음 선택한 활동과 동시대 시점·카메라·검색으로 복귀";
      toolbar.insertBefore(button, toolbar.firstChild);
      button.addEventListener("click", () => void returnToActivityOrigin(mount));
    }
  }

  async function beginActivityExploration(mount, personId, activityId, options = {}) {
    const selected = await selectActivity(mount, personId, activityId, options);
    if (selected) rememberActivityOrigin(mount, personId, activityId);
    return selected;
  }

  async function returnToActivityOrigin(mount) {
    const origin = explorationOrigin;
    if (!origin) return false;
    query = origin.query;
    cameraZoom = origin.zoom;
    cameraScrollLeft = origin.scrollLeft;
    cameraScrollTop = origin.scrollTop;
    pendingViewportHorizontalRatio = origin.horizontalRatio;
    pendingViewportCameraOrdinal = origin.centerOrdinal;
    externalFocusPersonId = origin.personId;
    const selected = await selectActivity(mount, origin.personId, origin.activityId, { focus:false });
    if (!selected) return false;
    meanwhileSelectedOrdinal = origin.meanwhileOrdinal;
    meanwhileSelectionSource = origin.meanwhileSource;
    meanwhileRegionCode = origin.regionCode;
    meanwhilePolityId = origin.polityId || "";
    if (origin.regionCode || origin.polityId) renderInto(mount);
    mount.querySelector("#spacetimeReturnToActivity")?.focus({ preventScroll:true });
    return true;
  }

  function clearSelection(mount) {
    invalidateMeanwhileInteraction();
    clearActivityLinkedMeanwhile();
    selectedPersonId = null;
    externalFocusPersonId = null;
    selectedActivityId = null;
    selectedTimeOrdinal = null;
    pendingFocusPersonId = null;
    window.dispatchEvent(new CustomEvent("atlas-spacetime-person-cleared"));
    renderInto(mount);
  }


  // Convert human historical years without inventing a year zero or changing
  // the shared signed BCE/CE ordinal semantics.
  function parseMeanwhileYearInput(value, range) {
    const raw = String(value ?? "").trim();
    const bce = raw.match(/^(?:기원전|BCE?)\s*(\d+)$/i);
    const ce = raw.match(/^(?:서기|AD|CE)\s*(\d+)$/i);
    const signed = raw.match(/^([+-]?)(\d+)$/);
    const magnitude = bce ? Number(bce[1]) : ce ? Number(ce[1]) : signed ? Number(signed[2]) : NaN;
    const year = bce || signed?.[1] === "-" ? -magnitude : magnitude;
    if (!Number.isSafeInteger(year) || year === 0 || !Number.isInteger(model.historicalYearToOrdinal(year))) {
      return { year: null, error: "연도는 0년 없이 정수로 입력하세요. 예: 기원전 500, -500, 1592." };
    }
    const start = model.historicalYearToOrdinal(range?.start_year);
    const end = model.historicalYearToOrdinal(range?.end_year);
    const ordinal = model.historicalYearToOrdinal(year);
    if (!Number.isInteger(start) || !Number.isInteger(end) || ordinal < start || ordinal > end) {
      return { year: null, error: "현재 시공간 범위(" + model.yearLabel(range?.start_year) + " ~ " + model.yearLabel(range?.end_year) + ") 안에서 입력하세요." };
    }
    return { year, error: "" };
  }

  async function setMeanwhileYear(mount, year, { focusCamera = false } = {}) {
    const ordinal = model.historicalYearToOrdinal(Number(year));
    if (ordinal == null) return false;

    const interactionSerial = ++meanwhileInteractionSerial;
    try {
      await ensureMeanwhileModule();
    } catch (error) {
      console.error("ATLAS Meanwhile runtime failed", error);
      return false;
    }
    if (interactionSerial !== meanwhileInteractionSerial || !mount?.isConnected) return false;

    meanwhileSelectedOrdinal = ordinal;
    meanwhileSelectionSource = "manual";
    meanwhileRegionCode = "";
    meanwhilePolityId = "";
    // Explicit year entry moves the camera; selecting the axis does not.
    if (focusCamera) pendingViewportCameraOrdinal = ordinal;
    renderInto(mount);
    return true;
  }

  function clearMeanwhile(mount) {
    invalidateMeanwhileInteraction();
    meanwhileSelectedOrdinal = null;
    meanwhileSelectionSource = null;
    meanwhileRegionCode = "";
    meanwhilePolityId = "";
    renderInto(mount);
  }

  function meanwhileRegionLabel(code) {
    return model.REGION_DEFINITIONS.find((region) => region.code === code)?.label || code || "미확정";
  }

  function meanwhileMomentLabel() {
    if (!Number.isInteger(meanwhileSelectedOrdinal)) return "시점 미상";
    const year = model.ordinalToHistoricalYear(meanwhileSelectedOrdinal);
    return year == null ? "시점 미상" : model.yearLabel(year);
  }

  function renderMeanwhile(summary, regionCode = "", polityId = "") {
    if (!summary || meanwhileSelectedOrdinal == null) {
      return '<section class="spacetime-meanwhile is-empty" aria-label="동시대 탐색"><div><small>동시대 탐색</small><strong>동시대 보기</strong><span>활동·연도·빈 시공간을 선택해 동시대 인물을 봅니다.</span></div></section>';
    }
    const momentLabel = meanwhileMomentLabel();
    const sourceLabel = meanwhileSelectionSource === "activity" ? "선택 Activity 중간 시점"
      : meanwhileSelectionSource === "exploration" ? "활동에서 이어진 동시대 시점" : "직접 선택 시점";
    const regionCounts = [
      `<button type="button" class="spacetime-meanwhile-region-filter${regionCode ? "" : " is-active"}" data-spacetime-meanwhile-region="" aria-pressed="${regionCode ? "false" : "true"}">전체 <b>${summary.unique_person_count}</b>명</button>`,
      ...(summary.region_counts || []).filter((item) => item.unique_person_count > 0).map((item) =>
        `<button type="button" class="spacetime-meanwhile-region-filter${regionCode === item.code ? " is-active" : ""}" data-spacetime-meanwhile-region="${escapeHtml(item.code)}" aria-pressed="${regionCode === item.code ? "true" : "false"}"><b>${escapeHtml(meanwhileRegionLabel(item.code))}</b> ${item.unique_person_count}명</button>`)
    ].join("");
    const regionEntries = (summary.entries || []).filter((entry) => !regionCode || entry.macroregion_code === regionCode);
    const polityChoices = new Map();
    for (const entry of regionEntries) {
      const polityIdForActivity = text(entry.activity?.polity?.id);
      if (!polityIdForActivity) continue;
      if (!polityChoices.has(polityIdForActivity)) {
        polityChoices.set(polityIdForActivity, { label:polityLabel(entry.activity), persons:new Set() });
      }
      polityChoices.get(polityIdForActivity).persons.add(entry.person_id);
    }
    const sortedPolities = [...polityChoices.entries()].sort((a, b) =>
      a[1].label.localeCompare(b[1].label, "ko") || a[0].localeCompare(b[0])
    );
    const selectedPolityId = polityChoices.has(polityId) ? polityId : "";
    const entries = regionEntries.filter((entry) =>
      !selectedPolityId || text(entry.activity?.polity?.id) === selectedPolityId
    );
    const filteredUniquePersonCount = new Set(entries.map((entry) => entry.person_id)).size;
    const currentScopeLabel = [
      regionCode ? meanwhileRegionLabel(regionCode) : "",
      selectedPolityId ? polityChoices.get(selectedPolityId).label : ""
    ].filter(Boolean).join(" · ");
    const activeRegionSummary = currentScopeLabel
      ? `${escapeHtml(currentScopeLabel)} ${filteredUniquePersonCount}명 · 활동 ${entries.length}건` : "";
    const polityOptions = sortedPolities.map(([id, info]) =>
      `<option value="${escapeHtml(id)}"${id === selectedPolityId ? " selected" : ""}>${escapeHtml(info.label)} · ${info.persons.size}명</option>`
    ).join("");
    const visibleEntries = entries.slice(0, 24);
    const remainingEntries = entries.slice(visibleEntries.length);
    const selectedActiveAtMoment = (summary.entries || []).some((entry) => entry.person_id === selectedPersonId);
    const renderRows = (rows) => `<div class="spacetime-meanwhile-activities">${rows.map((entry) => {
      const canCompare = selectedActiveAtMoment && window.ATLAS_ENTITY_ROUTE?.normalizeUuid?.(selectedPersonId)
        && window.ATLAS_ENTITY_ROUTE?.normalizeUuid?.(entry.person_id) && selectedPersonId !== entry.person_id;
      const compareAction = canCompare
        ? `<button type="button" class="spacetime-meanwhile-compare" data-spacetime-meanwhile-compare="${escapeHtml(entry.person_id)}" aria-label="${escapeHtml(entry.display_name)}과 선택한 인물 비교" title="두 인물의 활동·출처를 나란히 비교">비교</button>` : "";
      return `<div class="spacetime-meanwhile-compare-row"><button type="button" data-spacetime-meanwhile-person="${escapeHtml(entry.person_id)}"><strong>${escapeHtml(entry.display_name)}</strong><span>${escapeHtml(polityLabel(entry.activity))}</span><small>${escapeHtml(periodLabel(entry.activity))}</small></button>${compareAction}</div>`;
    }).join("")}</div>`;
    const activityRows = visibleEntries.length
      ? renderRows(visibleEntries)
      : '<p class="spacetime-empty-inline">이 시점·권역에 주 위치가 확정된 활성 활동이 없습니다.</p>';
    return `<section class="spacetime-meanwhile card" aria-label="${escapeHtml(momentLabel)} 동시대 탐색">
      <div class="spacetime-meanwhile-head"><div><small>동시대 탐색 · ${escapeHtml(sourceLabel)}</small><strong>${escapeHtml(momentLabel)}</strong><span>전체 인물 ${summary.unique_person_count}명 · 활동 ${summary.activity_count}건${activeRegionSummary ? ` / 현재 ${activeRegionSummary}` : ""}</span></div><button id="spacetimeMeanwhileClear" type="button">시점 해제</button></div>
      <div class="spacetime-meanwhile-regions" role="group" aria-label="동시대 권역 필터, 인물 수">${regionCounts}</div>
      <div class="spacetime-meanwhile-polity-filter"><label for="spacetimeMeanwhilePolity">정치체</label><select id="spacetimeMeanwhilePolity" aria-label="검토된 활동의 정치체 필터"><option value="">전체 정치체</option>${polityOptions}</select><small>검토된 주 위치 활동만 표시 · 정치체 미상은 전체에 포함</small></div>
      ${activityRows}
      ${remainingEntries.length ? `<details><summary class="spacetime-more">활동 기록 ${remainingEntries.length}건 더 보기</summary>${renderRows(remainingEntries)}</details>` : ""}
    </section>`;
  }

  async function fetchSpatialIndex({ force = false } = {}) {
    const payload = await dataStore.loadSpatialIndex({ force });
    const validation = model.validateSpatialIndex(payload);
    if (!validation.valid) {
      const error = new Error(`INVALID_SPATIAL_INDEX: ${validation.errors.join(" | ")}`);
      error.code = "INVALID_SPATIAL_INDEX";
      throw error;
    }
    return payload;
  }

  async function ensureData() {
    if (loadPromise) return loadPromise;
    const generation = dataLoadGeneration;
    loadPromise = Promise.all([dataStore.loadPersons(), fetchSpatialIndex()]).then(([personResult, placement]) => {
      if (generation !== dataLoadGeneration) return false;
      persons = personResult.persons || [];
      spatialIndex = placement;
      compiledAtlasCache = null;
      timelineCache = null;
      searchTextCache = new Map();
      return true;
    }).catch((error) => {
      if (generation === dataLoadGeneration) loadPromise = null;
      throw error;
    });
    return loadPromise;
  }

  function flattenActivities(list) {
    const entries = [];
    for (const person of list || []) {
      for (const activity of Array.isArray(person?.activity_summaries) ? person.activity_summaries : []) entries.push({ person, activity });
    }
    return entries;
  }

  function timelineRange() {
    if (timelineCache) return timelineCache;
    const allEntries = flattenActivities(persons);
    timelineCache = model.deriveTimelineRange(allEntries.map((entry) => entry.activity), new Date().getFullYear());
    return timelineCache;
  }

  function buildEraBands(range, scale) {
    const rangeStart = model.historicalYearToOrdinal(range.start_year);
    const rangeEnd = model.historicalYearToOrdinal(range.end_year);
    return eraModel.ERAS.map((era) => {
      const eraStart = era.start_year == null ? rangeStart : model.historicalYearToOrdinal(era.start_year);
      const eraEnd = era.end_year == null ? rangeEnd : model.historicalYearToOrdinal(era.end_year);
      if (eraStart == null || eraEnd == null) return null;
      const start = Math.max(rangeStart, eraStart);
      const end = Math.min(rangeEnd, eraEnd);
      if (start > end) return null;
      const top = scale.yForOrdinal(start);
      const bottom = end >= rangeEnd ? scale.height : scale.yForOrdinal(end + 1);
      return { ...era, top, height: Math.max(1, bottom - top) };
    }).filter(Boolean);
  }

  function compileAtlas() {
    if (compiledAtlasCache) return compiledAtlasCache;
    const { spaceAxis, spatialCompile, personTracks, politicalPlacement, dataParity } = runtime();
    const continuum = spaceAxis.createSpatialContinuum();
    const lookup = model.createSpatialLookup(spatialIndex);
    const placements = [];
    const unresolvedPosition = [];
    const unresolvedChronology = [];
    for (const entry of flattenActivities(persons)) {
      const raw = model.resolveActivityPlacement(entry.activity, lookup);
      if (raw.status === "chronology_unresolved") unresolvedChronology.push({ ...entry, reason: raw.chronology_reason || raw.status });
      else if (raw.status !== "placed") unresolvedPosition.push({ ...entry, reason: raw.status });
      const compiled = spatialCompile.compileActivityPlacement(raw, continuum);
      placements.push(compiled);
      if (raw.status === "placed" && compiled.status !== "placed") unresolvedPosition.push({ ...entry, reason: compiled.reason || compiled.status });
    }
    const compiledTracks = personTracks.compilePersonTracks(persons, placements);
    const parityReport = dataParity.verify(persons, compiledTracks);
    if (!parityReport.ok) {
      const error = new Error(`SPACETIME_DATA_PARITY_FAILED: ${dataParity.failureSummary(parityReport)}`);
      error.code = "SPACETIME_DATA_PARITY_FAILED";
      error.details = parityReport;
      throw error;
    }
    const partitioned = politicalPlacement.partitionTracks(compiledTracks);
    compiledAtlasCache = Object.freeze({ continuum, partitioned, unresolvedPosition, unresolvedChronology });
    return compiledAtlasCache;
  }

  function trackSearchable(track) {
    const key = track?.person_id || track?.track_id;
    if (key && searchTextCache.has(key)) return searchTextCache.get(key);
    const values = [track.display_name, track.canonical_name_en, track.preferred_name_ko];
    for (const segment of [...(track.primary_segments || []), ...(track.counterparty_segments || []), ...(track.unclassified_segments || [])]) {
      const activity = segment.activity;
      values.push(polityLabel(activity), activity?.relation?.display_name, activity?.relation?.code, activity?.role?.display_name, activity?.role?.source_label, periodLabel(activity));
    }
    const searchable = values.filter(Boolean).join("\n").toLocaleLowerCase("ko");
    if (key) searchTextCache.set(key, searchable);
    return searchable;
  }

  function visibleRailLabelItems(projectedTracks, segmentTracks, projection, presentation, contentWidth, cullRect) {
    const { exploration, presentationLayout } = runtime();
    const projectedByPerson = new Map((Array.isArray(projectedTracks) ? projectedTracks : []).map((item) => [item.person_id, item]));
    const visibleLeft = Number(cullRect?.visible_left) || 0;
    const visibleTop = Number(cullRect?.visible_top) || 0;
    const visibleRight = visibleLeft + Math.max(1, Number(cullRect?.visible_width) || 1);
    const visibleBottom = visibleTop + Math.max(1, Number(cullRect?.visible_height) || 1);
    const labelHalfHeight = PERSON_NAME_LABEL_PACK_HEIGHT / 2;
    const result = [];

    for (const track of Array.isArray(segmentTracks) ? segmentTracks : []) {
      let best = null;
      for (const segment of Array.isArray(track?.primary_segments) ? track.primary_segments : []) {
        const geometry = presentationLayout.geometryForSegment(presentation, segment);
        const historicalX = Number(segment?.x_anchor) * Number(contentWidth);
        const railX = Number(geometry?.rail_x);
        const x = Number.isFinite(railX) ? railX : historicalX;
        // A 4px rail is centered at x. Match the browser acceptance's
        // >0.5px *visible rail rectangle* test, not the older +/-2px
        // near-viewport tolerance that created a name for an invisible rail.
        const railHalfWidth = 2;
        if (!Number.isFinite(x)
          || x <= visibleLeft - railHalfWidth + 0.5
          || x >= visibleRight + railHalfWidth - 0.5) continue;

        const y1 = Number(projection?.yForOrdinal?.(segment.start_ordinal));
        const y2 = Number(projection?.yForOrdinal?.(segment.end_ordinal));
        if (!Number.isFinite(y1) || !Number.isFinite(y2)) continue;
        const top = Math.min(y1, y2);
        const bottom = top + Math.max(2, Math.abs(y2 - y1));
        const overlapTop = Math.max(top, visibleTop);
        const overlapBottom = Math.min(bottom, visibleBottom);
        const overlap = Math.max(0, overlapBottom - overlapTop);
        // A rail merely touching the top/bottom boundary has zero visible
        // screen area. The name must not be rendered for an invisible rail.
        if (overlap <= 0.5) continue;
        const viewportCenterY = visibleTop + (visibleBottom - visibleTop) / 2;
        const rawAnchorY = (overlapTop + overlapBottom) / 2;
        const anchorY = Math.min(
          Math.max(rawAnchorY, visibleTop + labelHalfHeight),
          Math.max(visibleTop + labelHalfHeight, visibleBottom - labelHalfHeight)
        );
        const score = [overlap, -Math.abs(anchorY - viewportCenterY)];
        if (!best || score[0] > best.score[0] || (score[0] === best.score[0] && score[1] > best.score[1])) {
          best = { segment, anchorY, score };
        }
      }

      if (!best) continue;
      const segmentOnlyTrack = Object.freeze({ ...track, primary_segments: Object.freeze([best.segment]) });
      const projected = exploration.projectTrack(segmentOnlyTrack, projection, contentWidth);
      const presented = projected ? presentationLayout.applyTrackPresentation(projected, presentation) : null;
      const fallback = projectedByPerson.get(track.person_id);
      const item = presented || fallback;
      if (!item) continue;
      result.push(Object.freeze({ ...item, y: best.anchorY, viewport_label_anchor: true }));
    }

    result.sort((a, b) =>
      Number(a?.y) - Number(b?.y)
      || Number(a?.x) - Number(b?.x)
      || String(a?.display_name || "").localeCompare(String(b?.display_name || ""), "ko")
      || String(a?.person_id || "").localeCompare(String(b?.person_id || ""))
    );
    return Object.freeze(result);
  }

  function packTrackLabels(projectedTracks, timelineHeight, contentWidth, forceAll, viewportRect = null, reservedRects = []) {
    const { labelEngine } = runtime();
    const worldWidth = Number(contentWidth);
    const viewportLeft = viewportRect ? Math.max(0, Number(viewportRect.visible_left) || 0) : 0;
    const viewportTop = viewportRect ? Math.max(0, Number(viewportRect.visible_top) || 0) : 0;
    const packingWidth = viewportRect ? Math.max(1, Number(viewportRect.visible_width) || 1) : worldWidth;
    const packingHeight = viewportRect ? Math.max(1, Number(viewportRect.visible_height) || 1) : Number(timelineHeight);
    const deferred = [];
    if (!(worldWidth > 0)) {
      return {
        placed: [],
        deferred: (Array.isArray(projectedTracks) ? projectedTracks : []).map((item) => Object.freeze({
          person_id:item?.track?.person_id || null,
          track_id:item?.track?.track_id || null,
          reason:"presentation_world_missing"
        }))
      };
    }

    const labels = [];
    for (const item of projectedTracks) {
      const anchorXWorld = Number(item?.x);
      const anchorYWorld = Number(item?.y);
      const anchorX = viewportRect ? anchorXWorld - viewportLeft : anchorXWorld;
      const anchorY = viewportRect ? anchorYWorld - viewportTop : anchorYWorld;
      if (!Number.isFinite(anchorXWorld) || !Number.isFinite(anchorYWorld) || !Number.isFinite(anchorX) || !Number.isFinite(anchorY)) {
        deferred.push(Object.freeze({
          person_id:item?.track?.person_id || null,
          track_id:item?.track?.track_id || null,
          reason:"presentation_anchor_missing"
        }));
        continue;
      }

      const bandCode = text(item?.presentation_band_code) || "world";
      const rawZoneLeft = Number(item?.label_zone_left);
      const rawZoneRight = Number(item?.label_zone_right);
      const hasZone = Number.isFinite(rawZoneLeft) && Number.isFinite(rawZoneRight) && rawZoneRight > rawZoneLeft;
      const zoneLeftWorld = hasZone ? Math.max(0, Math.min(worldWidth, rawZoneLeft)) : 0;
      const zoneRightWorld = hasZone ? Math.max(zoneLeftWorld, Math.min(worldWidth, rawZoneRight)) : worldWidth;
      const zoneLeft = viewportRect ? Math.max(0, Math.min(packingWidth, zoneLeftWorld - viewportLeft)) : zoneLeftWorld;
      const zoneRight = viewportRect ? Math.max(zoneLeft, Math.min(packingWidth, zoneRightWorld - viewportLeft)) : zoneRightWorld;

      // The preferred inscription zone excludes the rail corridor; it is
      // not the geographic home band. Keep both contracts independent.
      const rawHomeLeft = Number(item?.presentation_band_left);
      const rawHomeRight = Number(item?.presentation_band_right);
      const hasHomeBand = Number.isFinite(rawHomeLeft) && Number.isFinite(rawHomeRight) && rawHomeRight > rawHomeLeft;
      const homeLeftWorld = hasHomeBand ? Math.max(0, Math.min(worldWidth, rawHomeLeft)) : zoneLeftWorld;
      const homeRightWorld = hasHomeBand ? Math.max(homeLeftWorld, Math.min(worldWidth, rawHomeRight)) : zoneRightWorld;

      labels.push({
        person_id:item.track.person_id,
        track_id:item.track.track_id,
        text:item.track.display_name,
        anchor_x:anchorX,
        anchor_y:anchorY,
        previous_left:viewportRect?.previousLabels?.has(item.track.person_id) ? viewportRect.previousLabels.get(item.track.person_id)-viewportLeft : null,
        min_left:zoneLeft,
        max_right:zoneRight,
        home_left_world:homeLeftWorld,
        home_right_world:homeRightWorld,
        home_min_left:Math.max(0, Math.min(packingWidth, homeLeftWorld - viewportLeft)),
        home_max_right:Math.max(0, Math.min(packingWidth, homeRightWorld - viewportLeft)),
        region_code:bandCode,
        forced:forceAll || selectedPersonId === item.track.person_id
      });
    }

    const result = labelEngine.packLabels(
      labels,
      { width:packingWidth, height:packingHeight },
      {
        // Reserve the shared 14px inscription width on every viewport.
        // The label engine never adjusts historical Y or the world/camera.
        labelHeight:PERSON_NAME_LABEL_PACK_HEIGHT,
        charWidth:9.4,
        cjkCharWidth:14,
        labelChromeWidth:13,
        labelWidthSafety:6,
        maxHorizontalShift:packingWidth,
        borrowHorizontalSpace:true,
        keepBorrowedCenterInHome:true,
        recoverDeferredWithConnectedBorrow:true,
        recoverFragmentedNames:true,
        reservedRects:reservedRects.map(r=>({left:r.left-viewportLeft,right:r.right-viewportLeft,top:r.top-viewportTop,bottom:r.bottom-viewportTop})),
        preserveFullTextWidth:true,
        gap:labelEngine.DEFAULT_HORIZONTAL_GAP
      }
    );

    return {
      placed:result.placed.map((label) => ({
        ...label,
        label_x:label.label_x + viewportLeft,
        label_y:label.label_y + viewportTop,
        anchor_x:label.anchor_x + viewportLeft,
        anchor_y:label.anchor_y + viewportTop,
        rect:Object.freeze({
          ...label.rect,
          left:label.rect.left + viewportLeft,
          right:label.rect.right + viewportLeft,
          top:label.rect.top + viewportTop,
          bottom:label.rect.bottom + viewportTop
        }),
        connector:label.connector ? Object.freeze({
          ...label.connector,
          x1:label.connector.x1 + viewportLeft,
          x2:label.connector.x2 + viewportLeft,
          y1:label.connector.y1 + viewportTop,
          y2:label.connector.y2 + viewportTop
        }) : null,
        region_code:label.region_code || "world",
        // Label text is never shortened. Borrowing width is presentational;
        // the historical rail stays at the original X and receives a home tick.
        borrowed_from_home_band:label.rect.left + viewportLeft < label.home_left_world - 0.5
          || label.rect.right + viewportLeft > label.home_right_world + 0.5,
        region_left:0,
        region_right:worldWidth
      })),
      deferred:[...deferred, ...result.deferred]
    };
  }

  function reasonLabel(reason) {
    return ({
      spatial_unresolved: "검토된 정치체 권역·장소 기능 기준 없음",
      spatial_compile_unresolved: "안정 공간축으로 Compile 불가",
      invalid_macroregion: "공간 권역 코드 오류",
      place_function_period_gap: "활동기간 전체를 덮는 검토된 정치체 장소 기능이 없음",
      place_function_region_conflict: "동시기 검토된 정치체 장소 기능이 여러 권역으로 갈림",
      polity_unresolved: "정치체 identity 미확정",
      missing_boundaries: "활동 시작·종료 연도 모두 미확정",
      incomplete_boundary: "활동 시작·종료 중 한쪽 연도 미확정",
      reversed_boundaries: "활동 시작·종료 연도 순서 검토 필요",
      chronology_unresolved: "활동연대 미확정"
    })[reason] || String(reason || "미확정");
  }

  function unresolvedRows(rows, max = 40) {
    if (!rows.length) return '<p class="spacetime-empty-inline">없음</p>';
    const visible = rows.slice(0, max);
    return `<div class="spacetime-unresolved-list">${visible.map((entry) => `<div class="spacetime-unresolved-row"><strong>${escapeHtml(personLabel(entry.person))}</strong><span>${escapeHtml(polityLabel(entry.activity))}</span><span>${escapeHtml(periodLabel(entry.activity))}</span><small>${escapeHtml(reasonLabel(entry.reason))}</small></div>`).join("")}${rows.length > max ? `<p class="spacetime-more">외 ${rows.length - max}건</p>` : ""}</div>`;
  }

  function renderSearchResults(items, needle, collapsed = false) {
    if (!needle) return "";
    const visible = items.slice(0, 8);
    return `<details id="spacetimeSearchResults" class="spacetime-search-results card" aria-label="검색 결과"${collapsed ? "" : " open"}><summary class="spacetime-search-results-head"><strong>검색 결과 · 필터 적용 중</strong><span>${items.length}명${items.length > visible.length ? ` · 상위 ${visible.length}명 표시` : ""}</span></summary>${visible.length ? `<div class="spacetime-search-result-list">${visible.map((item) => `<button id="spacetimeSearchResult-${escapeHtml(item.person_id)}" type="button" data-spacetime-search-result="${escapeHtml(item.person_id)}"><strong>${escapeHtml(item.display_name)}</strong><span>${escapeHtml(polityLabel(item.representative?.activity))}</span><small>${escapeHtml(periodLabel(item.representative?.activity))}</small></button>`).join("")}</div>` : '<p class="spacetime-empty-inline">일치하는 위치 확정 인물이 없습니다.</p>'}</details>`;
  }

  function ordinalLabel(ordinal) {
    if (!Number.isInteger(ordinal)) return "시점 미상";
    const year = model.ordinalToHistoricalYear(ordinal);
    return year == null ? "시점 미상" : model.yearLabel(year);
  }

  function ordinalRangeLabel(startOrdinal, endOrdinal) {
    if (!Number.isInteger(startOrdinal) || !Number.isInteger(endOrdinal)) return "기간 미상";
    return `${ordinalLabel(startOrdinal)} – ${ordinalLabel(endOrdinal)}`;
  }

  function activityClassificationLabel(group) {
    const classes = Array.isArray(group?.classifications) ? group.classifications : [];
    if (classes.includes("primary")) return classes.length > 1 ? "주 위치 + 관계 참조" : "주 위치";
    if (classes.includes("counterparty")) return "counterparty · 자기 위치 계산 제외";
    if (classes.includes("unresolved")) return "위치/연대 미확정";
    return "공간 관계 검토";
  }

  function renderInspectorActivity(group) {
    const activity = group.activity || {};
    const selected = selectedActivityId === group.activity_id;
    const relation = text(activity?.relation?.display_name) || text(activity?.relation?.code) || "관계 미상";
    const role = text(activity?.role?.display_name) || text(activity?.role?.source_label) || text(activity?.role?.code) || "역할 미상";
    const placements = (group.segments || []).map((segment) => renderSelectionEvidence(segment)).join("");
    return `<article class="spacetime-inspector-activity${selected ? " is-selected" : ""}">
      <button type="button" class="spacetime-inspector-activity-select" data-spacetime-inspector-activity="${escapeHtml(group.activity_id)}" data-spacetime-person="${escapeHtml(selectedPersonId)}" data-spacetime-activity="${escapeHtml(group.activity_id)}" aria-pressed="${selected ? "true" : "false"}">
        <span><strong>${escapeHtml(polityLabel(activity))}</strong><small>${escapeHtml(periodLabel(activity))}</small></span>
        <span>${escapeHtml(relation)} · ${escapeHtml(role)}</span>
        <em>${escapeHtml(activityClassificationLabel(group))}</em>
      </button>
      <div class="spacetime-inspector-activity-evidence">${placements || `<p class="spacetime-empty-inline">공간 배치 구간 없음${group.unresolved_reason ? ` · ${escapeHtml(reasonLabel(group.unresolved_reason))}` : ""}</p>`}</div>
    </article>`;
  }

  function renderStickyInspector(track, navigationCount = 0) {
    if (!track) {
      return `<aside class="spacetime-sticky-inspector card is-empty" id="spacetimeInspector" aria-label="인물 활동 정보"><div><small>인물 정보</small><strong>인물을 선택하세요</strong><p>인물을 선택하면 전체 활동 기록과 ATLAS 시공간 배치 근거·출처를 확인할 수 있습니다.</p></div></aside>`;
    }
    const inspector = inspectorRuntime();
    const activities = inspector.groupActivities(track);
    const extent = inspector.personExtent(track);
    const canCycle = Number(navigationCount) > 1;
    const cycleDisabled = canCycle ? "" : ' disabled aria-disabled="true"';
    const koName = text(track.preferred_name_ko) || text(track.display_name) || "이름 미상";
    const secondaryName = text(track.canonical_name_en) && text(track.canonical_name_en) !== koName ? text(track.canonical_name_en) : "";
    const selectedActivity = inspector.selectedActivity(track, selectedActivityId);
    return `<aside class="spacetime-sticky-inspector card" id="spacetimeInspector" aria-label="${escapeHtml(track.display_name)} 인물 활동 정보">
      <header class="spacetime-inspector-person">
        <small>인물 정보</small>
        <strong tabindex="-1" data-spacetime-inspector-name="${escapeHtml(track.person_id)}">${escapeHtml(koName)}</strong>
        ${secondaryName ? `<span>${escapeHtml(secondaryName)}</span>` : ""}
        <p>${escapeHtml(extent ? ordinalRangeLabel(extent.start_ordinal, extent.end_ordinal) : "활동 기간 미상")}</p>
        ${selectedActivity && Number.isInteger(selectedTimeOrdinal) ? `<output>선택 Activity 중간 시점 · ${escapeHtml(ordinalLabel(selectedTimeOrdinal))}</output>` : ""}
      </header>
      <div class="spacetime-inspector-actions" role="group" aria-label="선택 인물 탐색"><button id="spacetimePrevPerson" type="button"${cycleDisabled}>이전</button><button id="spacetimeFocusPerson" type="button">위치로</button><button id="spacetimeDetailPerson" type="button">확대</button><button id="spacetimeOpenPersonRecord" type="button">인물 상세</button><button id="spacetimeNextPerson" type="button"${cycleDisabled}>다음</button><button id="spacetimeClearPerson" type="button">해제</button></div>
      <section class="spacetime-inspector-activities"><div class="spacetime-inspector-section-title"><strong>활동 내역</strong><span>${activities.length}</span></div>${activities.map(renderInspectorActivity).join("") || '<p class="spacetime-empty-inline">활동 없음</p>'}</section>
      <footer class="spacetime-inspector-disclaimer">공간 정보는 인물의 실제 거주지·활동 영역이 아니라 ATLAS의 검토된 시공간 배치 기준입니다.</footer>
    </aside>`;
  }

  function renderMinimap() {
    return `<aside class="spacetime-minimap" aria-label="전체 시공간 미니맵"><div class="spacetime-minimap-head"><strong>전체 시공간</strong><span>클릭·드래그·방향키 이동</span></div><div id="spacetimeMinimapSurface" class="spacetime-minimap-surface" role="group" tabindex="0" aria-label="현재 전체 시공간과 현재 표시 범위. 방향키로 카메라 이동"><canvas id="spacetimeMinimapCanvas" class="spacetime-minimap-canvas" aria-hidden="true"></canvas><div id="spacetimeMinimapViewport" class="spacetime-minimap-viewport" aria-hidden="true"></div><i id="spacetimeMinimapSelected" class="spacetime-minimap-selected" aria-hidden="true"></i></div><output id="spacetimeMinimapStatus" class="spacetime-minimap-status">현재 화면</output></aside>`;
  }

  function renderSpatialUncertainty(tracks, projection, contentWidth, activityOpacity) {
    const { uncertainty } = runtime();
    return tracks.flatMap((track) => (track.primary_segments || []).flatMap((segment) => {
      const selected = selectedPersonId === track.person_id;
      const activitySelected = selected && selectedActivityId === segment.activity_id;
      if (!uncertainty.visible(segment, activityOpacity, selected)) return [];
      const geometry = uncertainty.geometry(segment, contentWidth);
      const y1 = projection.yForOrdinal(segment.start_ordinal);
      const y2 = projection.yForOrdinal(segment.end_ordinal);
      const y = (y1 + y2) / 2;
      const precision = spatialPrecisionLabel(segment);
      if (geometry.kind === "range") {
        const title = `ATLAS 시공간 배치 정밀도 범위 · ${precision} · 활동 영역이나 실제 이동 경로가 아닙니다`;
        return [`<button type="button" class="spacetime-spatial-uncertainty ${escapeHtml(uncertainty.precisionClass(segment))}${selected ? " is-selected" : ""}${activitySelected ? " is-activity-selected" : ""}" data-spacetime-person="${escapeHtml(track.person_id)}" data-spacetime-activity="${escapeHtml(segment.activity_id)}" style="left:${geometry.left}px;top:${y}px;width:${geometry.width}px" title="${escapeHtml(title)}" aria-label="${escapeHtml(`${track.display_name} · ${title}`)}"><i></i></button>`];
      }
      if (geometry.kind === "multi-place") {
        const names = geometry.place_anchors.map((point) => point.place_name).filter(Boolean).join(" · ");
        const title = `복수 검토 Place 배치 기준: ${names || "복수 Place"} · 실제 이동 경로가 아닙니다`;
        const points = geometry.place_anchors.map((point) => `<i class="spacetime-multi-place-anchor" style="left:${point.x - geometry.left}px" title="${escapeHtml(point.place_name || "장소")}"></i>`).join("");
        return [`<button type="button" class="spacetime-spatial-uncertainty is-multi-place${selected ? " is-selected" : ""}${activitySelected ? " is-activity-selected" : ""}" data-spacetime-person="${escapeHtml(track.person_id)}" data-spacetime-activity="${escapeHtml(segment.activity_id)}" style="left:${geometry.left}px;top:${y}px;width:${geometry.width}px" title="${escapeHtml(title)}" aria-label="${escapeHtml(`${track.display_name} · ${title}`)}">${points}</button>`];
      }
      return [];
    })).join("");
  }

  function renderRails(tracks, projection, contentWidth, opacity, presentation, meanwhileOrdinal = null) {
    if (opacity <= 0.01) return "";
    const { uncertainty, presentationLayout } = runtime();
    return tracks.flatMap((track) => (track.primary_segments || []).map((segment) => {
      const y1 = projection.yForOrdinal(segment.start_ordinal);
      const y2 = projection.yForOrdinal(segment.end_ordinal);
      const top = Math.min(y1, y2);
      const height = Math.max(2, Math.abs(y2 - y1));
      const geometry = presentationLayout.geometryForSegment(presentation, segment);
      const x = Number.isFinite(Number(geometry?.rail_x)) ? Number(geometry.rail_x) : segment.x_anchor * contentWidth;
      const bandCode = text(geometry?.band_code) || text(segment.subregion_code) || text(segment.macroregion_code);
      const railBasis = text(geometry?.rail_basis) || "historical_fallback";
      const meanwhileActive = meanwhileOrdinal != null && segment.start_ordinal <= meanwhileOrdinal && meanwhileOrdinal <= segment.end_ordinal;
      return `<button type="button" class="spacetime-track-rail ${escapeHtml(uncertainty.precisionClass(segment))}${selectedPersonId === track.person_id ? " is-selected" : ""}${selectedPersonId === track.person_id && selectedActivityId === segment.activity_id ? " is-activity-selected" : ""}${meanwhileActive ? " is-meanwhile-active" : ""}" data-spacetime-person="${escapeHtml(track.person_id)}" data-spacetime-activity="${escapeHtml(segment.activity_id)}" data-spacetime-band="${escapeHtml(bandCode)}" data-spacetime-rail-basis="${escapeHtml(railBasis)}" data-spacetime-polity-key="${escapeHtml(polityViewportKey(segment,track.person_id))}" style="left:${x}px;top:${top}px;height:${height}px;opacity:${opacity}" title="${escapeHtml(`${track.display_name} · ${polityLabel(segment.activity)} · ${periodLabel(segment.activity)} · ${placementBasisLabel(segment)}`)}" aria-label="${escapeHtml(`${track.display_name} · ${polityLabel(segment.activity)} · ${periodLabel(segment.activity)} · ${placementBasisLabel(segment)}`)}"></button>`;
    })).join("");
  }

  function polityViewportKey(segment, personId) {
    const polityId = text(segment.activity?.polity?.id) || text(segment.polity_id);
    return polityId ? "polity:" + polityId : "activity:" + personId + ":" + segment.activity_id;
  }

  function visiblePolitySegments(tracks, projection, contentWidth, presentation, viewportRect, presentationLayout) {
    const rows = [];
    const left = viewportRect ? viewportRect.visible_left : 0;
    const right = viewportRect ? left + viewportRect.visible_width : contentWidth;
    const top = viewportRect ? viewportRect.visible_top : 0;
    const bottom = viewportRect ? top + viewportRect.visible_height : Number.POSITIVE_INFINITY;
    for (const track of tracks) {
      for (const segment of track.primary_segments || []) {
        const geometry = presentationLayout.geometryForSegment(presentation, segment);
        const railX = Number(geometry?.rail_x);
        const x = Number.isFinite(railX) ? railX : Number(segment.x_anchor) * contentWidth;
        const y1 = projection.yForOrdinal(segment.start_ordinal), y2 = projection.yForOrdinal(segment.end_ordinal);
        if (![x,y1,y2].every(Number.isFinite) || x <= left - 1.5 || x >= right + 1.5) continue;
        const visibleTop = Math.max(top, Math.min(y1,y2));
        const visibleBottom = Math.min(bottom, Math.min(y1,y2) + Math.max(2,Math.abs(y2-y1)));
        if (visibleBottom - visibleTop <= 0.5) continue;
        rows.push({track,segment,key:polityViewportKey(segment,track.person_id),visibleTop,visibleBottom});
      }
    }
    return rows;
  }

  function groupVisiblePolities(visibleSegments, shownKeys, currentPerson, currentActivity) {
    const groups = new Map();
    const score = (r) => (r.track.person_id === currentPerson && r.segment.activity_id === currentActivity ? 1e12 : r.track.person_id === currentPerson ? 1e9 : 0) + r.visibleBottom-r.visibleTop;
    for (const row of visibleSegments) {
      let group = groups.get(row.key);
      if (!group) {
        group = {key:row.key,label:polityLabel(row.segment.activity),persons:new Set(),activities:new Set(),representative:row,shown:shownKeys.has(row.key)};
        groups.set(row.key,group);
      }
      group.persons.add(row.track.person_id);
      group.activities.add(JSON.stringify([row.track.person_id,row.segment.activity_id]));
      if (score(row) > score(group.representative)) group.representative = row;
    }
    return [...groups.values()].sort((a,b)=>Number(a.shown)-Number(b.shown)||a.label.localeCompare(b.label,"ko")||a.key.localeCompare(b.key));
  }

  // Caption annotations may move along their own visible Activity interval,
  // never the rail, Person's historical anchor, or region boundary.
  function fitPolityCaption(item, occupied, bounds, labelEngine, borrow = false, targetY = null) {
    const original = item.rect;
    if (!item.placement) return original;
    const p = item.placement;
    const width = original.right - original.left;
    const half = (original.bottom-original.top)/2;
    // Borrow annotation space only after all home-band options are tried.
    const extension = borrow && bounds ? width + 4 : 0;
    const left = Math.max(p.bandLeft + 2 - extension, bounds?.left ?? 0);
    const right = Math.min(p.bandRight - 2 + extension, bounds?.right ?? p.bandRight);
    const low = Math.max(p.visibleTop, (bounds?.top ?? p.visibleTop) + half);
    const high = Math.min(p.visibleBottom, (bounds?.bottom ?? p.visibleBottom) - half);
    if (low > high || width > right-left) return null;
    const previous = item.previousRect;
    const previousY = previous ? (previous.top+previous.bottom)/2 : null;
    if (targetY == null && previous && previous.right-previous.left === width && previous.bottom-previous.top === half*2 && previous.left>=left && previous.right<=right && previousY>=low && previousY<=high && (previous.left>=p.railX+4 || previous.right<=p.railX-4) && !occupied.some(r=>labelEngine.rectanglesOverlap(previous,r,3))) return previous;
    const mid = targetY ?? (previousY != null && previousY>=low && previousY<=high ? previousY : (p.visibleTop+p.visibleBottom)/2);
    const clamp = y => Math.max(low,Math.min(high,y));
    // Search exact available gaps, not only a midpoint on one fixed side.
    const relevant = occupied.filter(r=>r.right+3>left && r.left-3<right && r.bottom+half+3>=low && r.top-half-3<=high);
    const occupiedRects = relevant.map(rect=>({rect}));
    const ys = [...new Set([clamp(mid),low,high,...relevant.flatMap(r=>[clamp(r.top-half-3),clamp(r.bottom+half+3)])])].sort((a,b)=>Math.abs(a-mid)-Math.abs(b-mid)||a-b);
    for (const y of ys) {
      const label = {anchor_y:y,height:half*2,width};
      const zones = [{left:Math.max(left,p.railX+4),right},{left,right:Math.min(right,p.railX-4)}];
      if (p.preferredSide === "left") zones.reverse();
      for (const zone of zones) {
        if (zone.right-zone.left<width) continue;
        const intervals = labelEngine.freeIntervals(label,occupiedRects,zone,3);
        if (!intervals.length) continue;
        const x = intervals.map(i=>p.railX<zone.left?i.left:i.right-width).sort((a,b)=>Math.abs(a+width/2-p.railX)-Math.abs(b+width/2-p.railX))[0];
        const rect = {left:x,right:x+width,top:y-half,bottom:y+half};
        if (!occupied.some(r=>labelEngine.rectanglesOverlap(rect,r,3))) return rect;
      }
    }
    return null;
  }

  function selectActivityCaptions(candidates, personRects, viewportRect, labelEngine) {
    const occupied = [...personRects];
    const accepted = [];
    const displayedPolities = new Set();
    const bounds = viewportRect ? {
      left:viewportRect.visible_left, right:viewportRect.visible_left + viewportRect.visible_width,
      top:viewportRect.visible_top, bottom:viewportRect.visible_top + viewportRect.visible_height
    } : null;
    // Repeated appearances give a polity alternative anchors, not priority
    // over other identities. Reserve scarce home positions first.
    const polityCandidates = new Map();
    const order = (a,b)=>a.priority-b.priority || a.rect.top-b.rect.top || a.rect.left-b.rect.left || String(a.activityId).localeCompare(String(b.activityId));
    const validRect = rect=>rect && Object.values(rect).every(Number.isFinite) && rect.right>rect.left && rect.bottom>rect.top
      && (!bounds || (rect.left>=bounds.left && rect.right<=bounds.right && rect.top>=bounds.top && rect.bottom<=bounds.bottom));
    const available = (item, used, borrow, targetY=null)=> {
      const rect = fitPolityCaption(item,used,bounds,labelEngine,borrow,targetY);
      return validRect(rect) && !used.some(other=>labelEngine.rectanglesOverlap(rect,other,3)) ? rect : null;
    };
    for (const item of candidates) {
      if (!item.polityKey) continue;
      if (!polityCandidates.has(item.polityKey)) polityCandidates.set(item.polityKey,[]);
      polityCandidates.get(item.polityKey).push(item);
    }
    const ranked = [...polityCandidates.entries()].map(([key,items])=>{
      items.sort(order);
      const possible = items.filter(item=>available(item,personRects,false));
      const anchorCount = new Set(possible.map(item=>item.placement ? JSON.stringify([item.placement.railX,item.placement.visibleTop,item.placement.visibleBottom]) : JSON.stringify(item.rect))).size;
      const flex = (possible.length?possible:items).reduce((min,item)=>Math.min(min,item.placement ? Math.max(0,item.placement.visibleBottom-item.placement.visibleTop)*Math.max(0,item.placement.bandRight-item.placement.bandLeft) : 0),Infinity);
      return {key,items,possible,anchorCount,flex,priority:items[0].priority};
    }).sort((a,b)=>a.priority-b.priority || a.anchorCount-b.anchorCount || a.flex-b.flex || order(a.items[0],b.items[0]) || a.key.localeCompare(b.key));
    for (const borrow of [false,true]) {
      for (const group of ranked) {
        if (displayedPolities.has(group.key)) continue;
        for (const item of borrow ? group.items : group.possible) {
          const rect = available(item,occupied,borrow);
          if (!rect) continue;
          accepted.push({...item,rect});
          occupied.push(rect);
          displayedPolities.add(group.key);
          break;
        }
      }
    }
    // Bounded local repair: when a missing polity could fit if one already
    // placed ordinary caption moved, try both ends of the actual Activity
    // interval. Never remove a displayed identity to add another one.
    for (const group of ranked) {
      if (displayedPolities.has(group.key)) continue;
      let recovered = false;
      for (const item of group.items.slice(0,8)) {
        const p = item.placement;
        if (!p) continue;
        const width = item.rect.right-item.rect.left;
        const nearby = accepted.map((a,i)=>({a,i})).filter(({a})=>a.priority>=2 && a.placement
          && a.rect.right>=p.bandLeft-width-4 && a.rect.left<=p.bandRight+width+4
          && a.rect.bottom>=p.visibleTop-13 && a.rect.top<=p.visibleBottom+13).slice(0,6);
        for (const {a,i} of nearby) {
          const others = [...personRects,...accepted.filter((_,j)=>i!==j).map(x=>x.rect)];
          for (const targetY of [p.visibleTop,p.visibleBottom]) {
            const rect = available(item,others,true,targetY);
            if (!rect) continue;
            const moved = available(a,[...others,rect],false) || available(a,[...others,rect],true);
            if (!moved) continue;
            accepted[i] = {...a,rect:moved};
            accepted.push({...item,rect});
            displayedPolities.add(group.key);
            recovered = true;
            break;
          }
          if (recovered) break;
        }
        if (recovered) break;
      }
    }
    return accepted;
  }

  function renderActivityGlyphs(tracks, projection, contentWidth, opacity, presentation, meanwhileOrdinal = null, labelPack = { placed: [] }, viewportRect = null) {
    const { uncertainty, presentationLayout, labelEngine } = runtime();
    // Political context is eligible at every zoom. The separate Activity
    // LOD still controls uncertainty decoration, not polity identity.
    const visibleSegments = visiblePolitySegments(tracks, projection, contentWidth, presentation, viewportRect, presentationLayout);
    const candidates = visibleSegments.flatMap(({track, segment, key, visibleTop, visibleBottom}) => {
      const personSelected = selectedPersonId === track.person_id;
      const segmentOpacity = 1;
      const y = (visibleTop + visibleBottom) / 2;
      const geometry = presentationLayout.geometryForSegment(presentation, segment);
      const labelText = polityLabel(segment.activity);
      const naturalWidth = labelEngine.naturalWidth(
        { text:labelText }, { minLabelWidth:28, charWidth:8.5, cjkCharWidth:12, labelChromeWidth:12, labelWidthSafety:6 }
      );
      // Use the full home band on either side of the true rail. Text must
      // fit fully; no fabricated polity identity or arbitrary geography.
      if (!geometry || !Number.isFinite(y) || (viewportRect && naturalWidth > viewportRect.visible_width)) return [];
      const left = geometry.label_left;
      const rect = { left, right:left + naturalWidth, top:y - 10, bottom:y + 10 };
      const bandCode = text(geometry.band_code) || text(segment.subregion_code) || text(segment.macroregion_code);
      const placement = {bandLeft:geometry.band_left,bandRight:geometry.band_right,railX:geometry.rail_x,preferredSide:geometry.label_side,visibleTop,visibleBottom};
      const previous = viewportRect?.previousCaptions?.get(key);
      const previousRect = previous?.personId===track.person_id && previous?.activityId===segment.activity_id && previous.placement?.railX===geometry.rail_x ? previous.rect : null;
      const meanwhileActive = meanwhileOrdinal != null && segment.start_ordinal <= meanwhileOrdinal && meanwhileOrdinal <= segment.end_ordinal;
      const render = (r) => `<i class="spacetime-polity-connector" aria-hidden="true" style="left:${Math.min(geometry.rail_x,r.left>geometry.rail_x?r.left:r.right)}px;top:${(r.top+r.bottom)/2}px;width:${Math.abs(geometry.rail_x-(r.left>geometry.rail_x?r.left:r.right))}px"></i><button type="button" class="spacetime-activity-glyph ${escapeHtml(uncertainty.precisionClass(segment))}${personSelected ? " is-selected" : ""}${personSelected && selectedActivityId === segment.activity_id ? " is-activity-selected" : ""}${meanwhileActive ? " is-meanwhile-active" : ""}" data-spacetime-person="${escapeHtml(track.person_id)}" data-spacetime-activity="${escapeHtml(segment.activity_id)}" data-spacetime-band="${escapeHtml(bandCode)}" data-spacetime-polity-key="${escapeHtml(key)}" data-spacetime-polity-borrowed="${r.left<geometry.band_left || r.right>geometry.band_right ? "true" : "false"}" style="left:${r.left}px;top:${(r.top+r.bottom)/2}px;width:${r.right-r.left}px;opacity:${segmentOpacity}" title="${escapeHtml(`${track.display_name} · ${labelText} · ${periodLabel(segment.activity)}`)}" aria-label="${escapeHtml(`${track.display_name} · ${labelText} · ${periodLabel(segment.activity)}`)}"><span>${escapeHtml(labelText)}</span></button>`;
      return [{ polityKey:key, personId:track.person_id, activityId:segment.activity_id, labelText, bandCode, selected:personSelected, priority:personSelected && selectedActivityId === segment.activity_id ? 0 : personSelected ? 1 : 2, rect, placement, previousRect, render }];
    });
    const captions = selectActivityCaptions(candidates, labelPack.placed.map((label) => label.rect), viewportRect, labelEngine);
    return { captions, html:captions.map((item) => item.render(item.rect)).join(""), rects:captions.map(item=>item.rect), rows:groupVisiblePolities(visibleSegments, new Set(captions.map((item) => item.polityKey)), selectedPersonId, selectedActivityId) };
  }

  function renderLabels(projectedTracks, labelPack, lodWeights, needle, meanwhilePersonIds = new Set()) {
    const labelsByPerson = new Map(labelPack.placed.map((label) => [label.person_id, label]));
    return projectedTracks.map((item) => {
      const label = labelsByPerson.get(item.track.person_id);
      if (!label) return "";
      const personSelected = selectedPersonId === item.track.person_id;
      const forced = Boolean(needle) || personSelected;
      const opacity = forced ? 1 : lodWeights.labels;
      const connector = label.connector ? `<i class="spacetime-label-connector${personSelected ? " is-selected" : ""}" data-spacetime-person="${escapeHtml(item.track.person_id)}" aria-hidden="true" style="left:${label.region_left + Math.min(label.connector.x1, label.connector.x2)}px;top:${label.connector.y1}px;width:${label.connector.length}px"></i>` : "";
      const homeAnchor = label.borrowed_from_home_band
        ? `<i class="spacetime-label-home-anchor${personSelected ? " is-selected" : ""}" aria-hidden="true" style="left:${label.anchor_x}px;top:${label.label_y + 11}px" data-spacetime-person="${escapeHtml(item.track.person_id)}"></i>`
        : "";
      const meanwhileActive = meanwhilePersonIds.has(item.track.person_id);
      const tooltip = label.borrowed_from_home_band
        ? `${item.track.display_name} · 이름표는 인접 지역 칸을 빌려 표시됩니다. 하단 표식이 원래 활동선의 위치입니다.`
        : item.track.display_name;
      return `${connector}${homeAnchor}<button type="button" class="spacetime-track-label${personSelected ? " is-selected" : ""}${meanwhileActive ? " is-meanwhile-active" : ""}" data-spacetime-person="${escapeHtml(item.track.person_id)}" data-spacetime-band="${escapeHtml(label.region_code)}" data-spacetime-label-borrowed="${label.borrowed_from_home_band ? "true" : "false"}" data-spacetime-anchor-x="${label.anchor_x}" data-spacetime-anchor-y="${label.label_y}" data-spacetime-home-left="${label.home_left_world}" data-spacetime-home-right="${label.home_right_world}" style="left:${label.label_x}px;top:${label.label_y}px;width:${label.width}px;opacity:${opacity}" title="${escapeHtml(tooltip)}">${escapeHtml(item.track.display_name)}</button>`;
    }).join("");
  }

  function restoreCameraViewport(scroll, projection) {
    if (pendingCameraAnchor?.ordinal != null && projection?.worldToScreenY) {
      const anchorY = projection.worldToScreenY(pendingCameraAnchor.ordinal);
      const restoredLeft = scrollLeftForHorizontalPointerRatio(scroll, pendingCameraAnchor.horizontal_ratio, pendingCameraAnchor.viewport_x);
      scroll.scrollLeft = restoredLeft == null ? cameraScrollLeft : restoredLeft;
      scroll.scrollTop = Math.max(0, cameraHeaderHeight(scroll) + anchorY - pendingCameraAnchor.viewport_y);
      pendingCameraAnchor = null;
    } else if (pendingViewportHorizontalRatio != null || pendingViewportCameraOrdinal != null) {
      const restoredScrollLeft = scrollLeftForHorizontalCameraRatio(scroll, pendingViewportHorizontalRatio);
      scroll.scrollLeft = restoredScrollLeft == null ? cameraScrollLeft : restoredScrollLeft;
      if (pendingViewportCameraOrdinal != null && projection?.worldToScreenY) {
        const centerY = projection.worldToScreenY(pendingViewportCameraOrdinal);
        scroll.scrollTop = Math.max(0, cameraHeaderHeight(scroll) + centerY - cameraViewportCenterY(scroll));
      } else {
        scroll.scrollTop = cameraScrollTop;
      }
      pendingViewportHorizontalRatio = null;
      pendingViewportCameraOrdinal = null;
    } else {
      scroll.scrollLeft = cameraScrollLeft;
      scroll.scrollTop = cameraScrollTop;
    }
    updateCameraPosition(scroll, projection);
    rememberHorizontalCameraGeometry(scroll);
  }

  function focusPersonInViewport(scroll, projection, navigationItems, personId) {
    if (!scroll || !personId) return false;
    const { exploration } = runtime();
    const item = navigationItems.find((candidate) => candidate.person_id === personId);
    if (!item) return false;
    const insets = cameraInsets(scroll);
    const target = exploration.focusScrollTarget(item,
      { width: scroll.clientWidth, height: scroll.clientHeight },
      { scrollWidth: scroll.scrollWidth, scrollHeight: scroll.scrollHeight },
      { leftInset: insets.left, topInset: insets.top }
    );
    if (!target) return false;
    scroll.scrollLeft = target.left;
    scroll.scrollTop = target.top;
    updateCameraPosition(scroll, projection);
    return true;
  }

  function focusActivityInViewport(scroll, projection, track, activityId, ordinal, contentWidth) {
    if (!scroll || !Number.isInteger(ordinal) || !projection?.yForOrdinal) return false;
    const y = Number(projection.yForOrdinal(ordinal));
    if (!Number.isFinite(y)) return false;
    const primary = (Array.isArray(track?.primary_segments) ? track.primary_segments : [])
      .filter((segment) => segment?.activity_id === activityId
        && Number.isFinite(segment.x_anchor)
        && Number.isFinite(segment.start_ordinal)
        && Number.isFinite(segment.end_ordinal));
    // Never project the chosen moment horizontally onto a nearby but inactive
    // primary segment. A gap between reviewed segments is not a valid location.
    const segment = primary.find((item) => item.start_ordinal <= ordinal && ordinal <= item.end_ordinal) || null;
    if (segment) {
      const { exploration } = runtime();
      const insets = cameraInsets(scroll);
      const target = exploration.focusScrollTarget(
        { x:segment.x_anchor * contentWidth, y },
        { width:scroll.clientWidth, height:scroll.clientHeight },
        { scrollWidth:scroll.scrollWidth, scrollHeight:scroll.scrollHeight },
        { leftInset:insets.left, topInset:insets.top }
      );
      if (!target) return false;
      scroll.scrollLeft = target.left;
      scroll.scrollTop = target.top;
    } else {
      // Activity has a documented moment but no reviewed primary position:
      // move vertically to its year while preserving the current world region.
      const maxTop = Math.max(0, scroll.scrollHeight - scroll.clientHeight);
      scroll.scrollTop = Math.max(0, Math.min(maxTop,
        cameraHeaderHeight(scroll) + y - cameraViewportCenterY(scroll)));
    }
    updateCameraPosition(scroll, projection);
    return Boolean(segment);
  }

  function updateMinimapViewport(mount, scroll, contentWidth, timelineHeight) {
    const surface = mount.querySelector("#spacetimeMinimapSurface");
    const viewport = mount.querySelector("#spacetimeMinimapViewport");
    if (!surface || !viewport || !scroll) return;
    const minimap = minimapRuntime();
    const size = { width: surface.clientWidth, height: surface.clientHeight };
    if (!(size.width > 0) || !(size.height > 0)) return;
    const rect = minimap.viewportRect(
      { left: scroll.scrollLeft, top: scroll.scrollTop },
      { width: scroll.clientWidth, height: scroll.clientHeight },
      { width: contentWidth, height: timelineHeight },
      size,
      cameraInsets(scroll)
    );
    viewport.style.left = `${rect.left}px`;
    viewport.style.top = `${rect.top}px`;
    viewport.style.width = `${rect.width}px`;
    viewport.style.height = `${rect.height}px`;
    const status = mount.querySelector("#spacetimeMinimapStatus");
    if (status) status.textContent = `현재 화면 ${Math.round(rect.width / size.width * 100)}% × ${Math.round(rect.height / size.height * 100)}%`;
  }

  function drawMinimap(mount, allProjectedTracks, activePersonIds, regions, eras, contentWidth, timelineHeight) {
    const surface = mount.querySelector("#spacetimeMinimapSurface");
    const canvas = mount.querySelector("#spacetimeMinimapCanvas");
    const selectedMarker = mount.querySelector("#spacetimeMinimapSelected");
    if (!surface || !canvas) return;
    const minimap = minimapRuntime();
    const width = surface.clientWidth;
    const height = surface.clientHeight;
    if (!(width > 0) || !(height > 0)) return;
    const dpr = Math.max(1, Math.min(2, Number(window.devicePixelRatio) || 1));
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.clearRect(0, 0, width, height);
    context.fillStyle = "#101315";
    context.fillRect(0, 0, width, height);
    context.strokeStyle = "#343b40";
    context.lineWidth = 1;
    for (const region of regions.slice(1)) {
      const x = minimap.projectVerticalLine(region.left, { width: contentWidth, height: timelineHeight }, { width, height });
      context.beginPath();
      context.moveTo(Math.round(x) + 0.5, 0);
      context.lineTo(Math.round(x) + 0.5, height);
      context.stroke();
    }
    context.strokeStyle = "#2a3034";
    for (const era of eras.slice(1)) {
      const y = minimap.projectHorizontalLine(era.top, { width: contentWidth, height: timelineHeight }, { width, height });
      context.beginPath();
      context.moveTo(0, Math.round(y) + 0.5);
      context.lineTo(width, Math.round(y) + 0.5);
      context.stroke();
    }
    const points = minimap.projectItems(allProjectedTracks, { width: contentWidth, height: timelineHeight }, { width, height });
    const filtered = activePersonIds.size < allProjectedTracks.length;
    context.fillStyle = filtered ? "rgba(205,201,191,.10)" : "rgba(205,201,191,.28)";
    for (const point of points) {
      context.beginPath();
      context.arc(point.minimap_x, point.minimap_y, 1.25, 0, Math.PI * 2);
      context.fill();
    }
    if (filtered) {
      context.fillStyle = "rgba(213,208,197,.62)";
      for (const point of points) {
        if (!activePersonIds.has(point.person_id)) continue;
        context.beginPath();
        context.arc(point.minimap_x, point.minimap_y, 1.8, 0, Math.PI * 2);
        context.fill();
      }
    }
    const selected = points.find((point) => point.person_id === selectedPersonId) || null;
    if (selectedMarker) {
      selectedMarker.hidden = !selected;
      if (selected) {
        selectedMarker.style.left = `${selected.minimap_x}px`;
        selectedMarker.style.top = `${selected.minimap_y}px`;
      }
    }
  }

  function bindMinimap(mount, scroll, projection, allProjectedTracks, activePersonIds, regions, eras, contentWidth, timelineHeight) {
    const surface = mount.querySelector("#spacetimeMinimapSurface");
    if (!surface || !scroll) return;
    const { exploration } = runtime();
    const minimap = minimapRuntime();
    const redraw = () => {
      drawMinimap(mount, allProjectedTracks, activePersonIds, regions, eras, contentWidth, timelineHeight);
      updateMinimapViewport(mount, scroll, contentWidth, timelineHeight);
    };
    redraw();
    surface.closest("details")?.addEventListener("toggle", () => { if (surface.clientWidth > 0) redraw(); });
    scroll.addEventListener("scroll", () => updateMinimapViewport(mount, scroll, contentWidth, timelineHeight), { passive: true });
    let dragging = false;
    const moveCamera = (event) => {
      const rect = surface.getBoundingClientRect();
      const size = { width: surface.clientWidth, height: surface.clientHeight };
      if (!(size.width > 0) || !(size.height > 0)) return;
      const point = minimap.localPoint({ x: event.clientX, y: event.clientY }, rect, size);
      const target = minimap.scrollTargetForMinimapPoint(
        point,
        { width: scroll.clientWidth, height: scroll.clientHeight },
        { width: contentWidth, height: timelineHeight },
        size,
        cameraInsets(scroll)
      );
      scroll.scrollLeft = target.left;
      scroll.scrollTop = target.top;
      updateCameraPosition(scroll, projection);
      updateMinimapViewport(mount, scroll, contentWidth, timelineHeight);
    };
    const panCamera = (direction) => {
      const target = exploration.panTarget(
        { left: scroll.scrollLeft, top: scroll.scrollTop },
        { width: scroll.clientWidth, height: scroll.clientHeight },
        { scrollWidth: scroll.scrollWidth, scrollHeight: scroll.scrollHeight },
        direction,
        0.22
      );
      scroll.scrollLeft = target.left;
      scroll.scrollTop = target.top;
      updateCameraPosition(scroll, projection);
      updateMinimapViewport(mount, scroll, contentWidth, timelineHeight);
    };
    surface.addEventListener("keydown", (event) => {
      const direction = ({ ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" })[event.key];
      if (!direction) return;
      event.preventDefault();
      panCamera(direction);
    });
    surface.addEventListener("pointerdown", (event) => {
      dragging = true;
      surface.setPointerCapture?.(event.pointerId);
      moveCamera(event);
    });
    surface.addEventListener("pointermove", (event) => {
      if (!dragging) return;
      moveCamera(event);
    });
    const stopDragging = (event) => {
      dragging = false;
      if (surface.hasPointerCapture?.(event.pointerId)) surface.releasePointerCapture(event.pointerId);
    };
    surface.addEventListener("pointerup", stopDragging);
    surface.addEventListener("pointercancel", stopDragging);
  }

  // One complete-name entry per genuinely deferred Person. This is an
  // honest overflow index, not a shorter/hidden canvas label or new history.
  function renderOverflowNameList(personItems, deferred) {
    const byPerson = new Map((Array.isArray(personItems) ? personItems : []).map((item) =>
      [text(item?.track?.person_id || item?.person_id), item]));
    const ids = [...new Set((Array.isArray(deferred) ? deferred : [])
      .map((entry) => text(entry?.person_id)).filter(Boolean))];
    const html = ids.map((personId) => {
      const track = byPerson.get(personId)?.track;
      const name = text(track?.display_name) || personId;
      const segment = Array.isArray(track?.primary_segments) ? track.primary_segments[0] : null;
      const period = segment && Number.isInteger(segment.start_ordinal) && Number.isInteger(segment.end_ordinal)
        ? ordinalRangeLabel(segment.start_ordinal, segment.end_ordinal) : "활동 기간 미상";
      return `<li><button type="button" class="spacetime-overflow-person" data-spacetime-overflow-person="${escapeHtml(personId)}" title="${escapeHtml(name)} · 현재 화면 활동선 선택" aria-label="${escapeHtml(name)} · 현재 화면 활동선 선택"><strong>${escapeHtml(name)}</strong><small>${escapeHtml(period)}</small></button></li>`;
    }).join("");
    return Object.freeze({ count:ids.length, person_ids:Object.freeze(ids), html });
  }

  // Expand only unambiguous touch selection, without widening visible rails.
  function nearbyTouchActivity(rails,x,y,radius=12) {
    const candidates = new Map();
    for (const rail of rails) {
      const r=rail.rect;
      if (y<r.top-2 || y>r.bottom+2) continue;
      const dx=Math.max(r.left-x,0,x-r.right);
      if (dx>radius) continue;
      const key=JSON.stringify([rail.personId,rail.activityId]);
      if (!candidates.has(key) || dx<candidates.get(key).distance) candidates.set(key,{...rail,distance:dx});
    }
    const sorted=[...candidates.values()].sort((a,b)=>a.distance-b.distance);
    if (!sorted.length) return null;
    if (sorted.length>1 && sorted[1].distance-sorted[0].distance<6) return {ambiguous:true};
    return sorted[0];
  }

  function bindVirtualizedLayers(mount, scroll, state) {
    if (!scroll) return;
    const { performance } = runtime();
    const world = { width: state.contentWidth, height: state.timelineHeight };
    const forcedIds = () => selectedPersonId ? new Set([selectedPersonId]) : new Set();
    let lastSignature = "";
    let lastSegmentSignature = null;
    let previousLabels = new Map();
    let previousCaptions = new Map();
    let frame = 0;

    const updateCount = (id, value) => {
      const node = mount.querySelector(`#${id}`);
      if (node) node.textContent = String(value);
    };

    const refresh = () => {
      frame = 0;
      const cullRect = {...performance.viewportWorldRect(
        { left: scroll.scrollLeft, top: scroll.scrollTop },
        { width: scroll.clientWidth, height: scroll.clientHeight },
        world,
        cameraInsets(scroll)
      ),previousLabels,previousCaptions};
      const centerX = cullRect.visible_left+cullRect.visible_width/2;
      const centerY = cullRect.visible_top+cullRect.visible_height/2;
      const containsX = band => centerX>=band.left && centerX<band.left+band.width;
      const macro = state.spaceHeader?.macroregions?.find(containsX);
      const sub = state.spaceHeader?.subregions?.find(containsX);
      const era = state.eras?.find(row=>centerY>=row.top && centerY<row.top+row.height);
      const first = state.projection?.historicalYearForScreenY?.(cullRect.visible_top);
      const last = state.projection?.historicalYearForScreenY?.(cullRect.visible_top+cullRect.visible_height);
      const context = [macro?.label,sub?.label,era?.label,first==null||last==null?"":model.yearLabel(first)+"–"+model.yearLabel(last)].filter(Boolean).join(" · ");
      const location = mount.querySelector("#spacetimeViewportContext");
      if (location && location.textContent!==context) { location.textContent=context; location.title=context; }
      const directionButton=mount.querySelector("#spacetimeSelectedDirection");
      if (directionButton) {
        const selected=selectedRailTracks(state.visibleTracks,selectedPersonId,selectedActivityId);
        const target=selected.length ? nearestReviewedRailTarget(selected,state.projection,state.presentation,state.contentWidth,cullRect,runtime().presentationLayout) : null;
        const direction=offscreenRailDirection(target,cullRect);
        if (direction) {
          const label=selected[0].display_name||"선택 인물";
          const message=label+" · "+direction.label+" · 위치로 이동";
          directionButton.textContent=direction.arrow+" 위치";
          directionButton.title=message;
          directionButton.setAttribute("aria-label",message);
        }
        directionButton.hidden=!direction;
      }
      const forced = forcedIds();
      const segmentTracks = performance.cullTrackSegments(state.visibleTracks, state.projection, state.contentWidth, cullRect, forced);
      const personItems = visibleRailLabelItems(
        state.projectedTracks,
        segmentTracks,
        state.projection,
        state.presentation,
        state.contentWidth,
        cullRect
      );
      const segmentIds = segmentTracks.flatMap((track) => (track.primary_segments || []).map((segment) => segment.stable_id || `${track.person_id}:${segment.start_ordinal}:${segment.end_ordinal}`));
      const personIds = personItems.map((item) => item.person_id);
      const polityFocus = mount.dataset?.spacetimePolityFocus === "true";
      const signature = `${polityFocus}|${personIds.join(",")}|${segmentIds.join(",")}|${selectedPersonId || ""}|${selectedActivityId || ""}|${state.meanwhileOrdinal ?? ""}|${state.needle}|${state.lodWeights.labels}|${state.lodWeights.rails}|${state.lodWeights.activities}|${Math.round(cullRect.visible_left)}|${Math.round(cullRect.visible_top)}`;

      if (signature !== lastSignature) {
        // Scroll/resize virtualizes these canvas buttons independently from
        // renderInto(). Capture only canvas focus before replacing innerHTML,
        // then restore by immutable Person+Activity identity; never move focus
        // to a different Person or offscreen Activity to mask culling.
        const snapshot = captureRenderFocus(mount);
        const canvasFocus = snapshot?.canvasKind ? snapshot : null;
        const emptyHint = mount.querySelector("#spacetimeViewportEmptyHint");
        if (emptyHint) emptyHint.hidden = personItems.length > 0 || (Boolean(state.needle) && !state.projectedTracks.length);
        let labelPack = packTrackLabels(personItems, state.timelineHeight, state.contentWidth, Boolean(state.needle), cullRect);
        let political = renderActivityGlyphs(segmentTracks, state.projection, state.contentWidth, state.lodWeights.activities, state.presentation, state.meanwhileOrdinal, labelPack, cullRect);
        // Allocate both annotation layers on the same historical canvas.
        // At every scale preserve already visible Person identities. Political
        // captions may use remaining space; the existing polity disclosure
        // preserves every unplaced political identity.
        if ((!state.needle || polityFocus) && political.rows.some(row=>!row.shown)) {
          const protectedNames = labelPack.placed.filter(label=>label.person_id===selectedPersonId);
          const alternatePolitical = renderActivityGlyphs(segmentTracks, state.projection, state.contentWidth, state.lodWeights.activities, state.presentation, state.meanwhileOrdinal, {placed:protectedNames}, cullRect);
          if (alternatePolitical.rects.length > political.rects.length) {
            const alternateNames = packTrackLabels(personItems, state.timelineHeight, state.contentWidth, Boolean(state.needle), cullRect, alternatePolitical.rects);
            const alternateIds = new Set(alternateNames.placed.map(label=>label.person_id));
            const keepsSelected = protectedNames.every(label=>alternateIds.has(label.person_id));
            const keepsAllNames = labelPack.placed.every(label=>alternateIds.has(label.person_id));
            if (keepsSelected && keepsAllNames) {
              labelPack = alternateNames;
              political = alternatePolitical;
            } else if (polityFocus && keepsSelected) {
              // Explicit reading preference only. All Activity rails remain,
              // and the existing overflow lists every displaced full name.
              labelPack = alternateNames;
              political = alternatePolitical;
            }
          }
        }
        previousLabels = new Map(labelPack.placed.map(label=>[label.person_id,label.rect.left]));
        previousCaptions = new Map((political.captions||[]).map(item=>[item.polityKey,item]));
        const overflowNames = renderOverflowNameList(personItems, labelPack.deferred);
        const railLayer = mount.querySelector("#spacetimeRailLayer");
        const uncertaintyLayer = mount.querySelector("#spacetimeUncertaintyLayer");
        const labelLayer = mount.querySelector("#spacetimeLabelLayer");
        const activityLayer = mount.querySelector("#spacetimeActivityLayer");
        const segmentSignature=JSON.stringify([segmentIds,selectedPersonId,selectedActivityId,state.meanwhileOrdinal]);
        if(segmentSignature!==lastSegmentSignature) {
          if (railLayer) railLayer.innerHTML = renderRails(segmentTracks, state.projection, state.contentWidth, state.lodWeights.rails, state.presentation, state.meanwhileOrdinal);
          if (uncertaintyLayer) uncertaintyLayer.innerHTML = renderSpatialUncertainty(segmentTracks, state.projection, state.contentWidth, state.lodWeights.activities);
          lastSegmentSignature=segmentSignature;
        }
        const updateMarkup=(node,markup)=>{if(node && node.__spacetimeMarkup!==markup){node.innerHTML=markup;node.__spacetimeMarkup=markup;}};
        updateMarkup(labelLayer,renderLabels(personItems, labelPack, state.lodWeights, state.needle, state.meanwhilePersonIds));
        updateMarkup(activityLayer,political.html);
        const polityPanel = mount.querySelector("#spacetimeViewportPolities");
        const polityList = mount.querySelector("#spacetimeViewportPolityList");
        if (polityPanel && polityList) {
          const rows = political.rows;
          updateCount("spacetimeViewportPolityCount",rows.length);
          updateCount("spacetimeViewportPolityUnlabelled",rows.filter((row)=>!row.shown).length);
          const unplaced = rows.filter(row=>!row.shown);
          polityPanel.hidden = unplaced.length === 0 && !polityFocus;
          const focusToggle = mount.querySelector("#spacetimePolityFocusToggle");
          if (focusToggle) {
            focusToggle.setAttribute("aria-pressed",String(polityFocus));
            focusToggle.textContent = polityFocus ? "기본 인물 중심 표시로 복귀" : "정치체 우선 표시";
          }
          const focusStatus = mount.querySelector("#spacetimePolityFocusStatus");
          if (focusStatus) focusStatus.textContent = polityFocus
            ? "정치체 우선 · 인물 활동선은 그대로 유지되며 일부 이름은 추가 인물 목록에서 확인할 수 있습니다."
            : "인물 이름과 정치체가 같은 표시 공간을 사용합니다. 필요할 때 정치체 이름을 우선 배치할 수 있습니다.";
          const markup = unplaced.map((row)=>{
            const {track,segment} = row.representative;
            return `<li><button type="button" class="spacetime-polity-index-item" data-spacetime-index-polity="${escapeHtml(row.key)}" data-index-person="${escapeHtml(track.person_id)}" data-index-activity="${escapeHtml(segment.activity_id)}"><strong>${escapeHtml(row.label)}</strong><small>${row.persons.size}명 · ${row.activities.size}개 활동</small></button></li>`;
          }).join("");
          if (polityList.dataset.markup !== markup) {
            const activeKey = polityList.contains(document.activeElement) ? document.activeElement.dataset.spacetimeIndexPolity : null;
            polityList.innerHTML = markup;
            polityList.dataset.markup = markup;
            if (activeKey) [...polityList.querySelectorAll("[data-spacetime-index-polity]")].find((node)=>node.dataset.spacetimeIndexPolity===activeKey)?.focus({preventScroll:true});
          }
        }
        updateCount("spacetimeDomPersonCount", personItems.length);
        updateCount("spacetimeDomSegmentCount", segmentIds.length);
        updateCount("spacetimeDomLabelCount", labelPack.placed.length);
        updateCount("spacetimeDeferredLabelCount", labelPack.deferred.length);
        const overflowDetails = mount.querySelector("#spacetimeNameOverflow");
        const overflowList = mount.querySelector("#spacetimeNameOverflowList");
        if (overflowDetails) {
          overflowDetails.hidden = overflowNames.count === 0;
          mount.querySelector(".spacetime-sidecar")?.classList.toggle("has-name-overflow",overflowNames.count > 0);
          updateCount("spacetimeNameOverflowCount",overflowNames.count);
        }
        if (overflowList) {
          const fingerprint = overflowNames.person_ids.join("|");
          if (overflowList.dataset.spacetimeOverflowSignature !== fingerprint) {
            const activeId = overflowList.contains(document.activeElement)
              ? text(document.activeElement?.dataset?.spacetimeOverflowPerson) : "";
            overflowList.innerHTML = overflowNames.html;
            overflowList.dataset.spacetimeOverflowSignature = fingerprint;
            if (activeId) {
              const originalPerson = [...overflowList.querySelectorAll("[data-spacetime-overflow-person]")]
                .find(button => button.dataset.spacetimeOverflowPerson === activeId);
              originalPerson?.focus({ preventScroll:true });
            }
          }
        }
        if (canvasFocus) restoreRenderFocus(mount, canvasFocus);
        lastSignature = signature;
      }
    };

    const schedule = () => {
      if (frame) return;
      frame = requestAnimationFrame(refresh);
    };

    mount.querySelector("#spacetimePolityFocusToggle")?.addEventListener("click", () => {
      mount.dataset.spacetimePolityFocus = mount.dataset.spacetimePolityFocus === "true" ? "false" : "true";
      // Do not carry placements from the other reading preference across the switch.
      previousLabels = new Map();
      previousCaptions = new Map();
      schedule();
    });
    const canvas = mount.querySelector(".spacetime-canvas");
    canvas?.addEventListener("click", (event) => {
      const activityTarget = event.target.closest?.("[data-spacetime-activity]");
      if (activityTarget && canvas.contains(activityTarget)) {
        selectActivity(mount, activityTarget.dataset.spacetimePerson, activityTarget.dataset.spacetimeActivity, { focus: false });
        return;
      }
      const target = event.target.closest?.("[data-spacetime-person]");
      if (target && canvas.contains(target)) {
        selectPerson(mount, target.dataset.spacetimePerson, { focus: false });
        return;
      }
      if (event.pointerType==="touch" && event.detail>0) {
        const rails=[...canvas.querySelectorAll(".spacetime-track-rail")].map(node=>({rect:node.getBoundingClientRect(),personId:node.dataset.spacetimePerson,activityId:node.dataset.spacetimeActivity}));
        const hit=nearbyTouchActivity(rails,event.clientX,event.clientY);
        if (hit?.ambiguous) {
          const location=mount.querySelector("#spacetimeViewportContext");
          if (location) location.textContent="활동선이 밀집되어 있습니다 · 인물명을 선택하세요";
          return;
        }
        if (hit) { selectActivity(mount,hit.personId,hit.activityId,{focus:false}); return; }
      }
      const rect = canvas.getBoundingClientRect();
      const year = state.projection?.historicalYearForScreenY?.(event.clientY - rect.top);
      if (year != null) setMeanwhileYear(mount, year);
    });
    scroll.addEventListener("scroll", schedule, { passive: true });
    refresh();
  }

  function oneHandZoomTarget(startZoom, deltaY) {
    return startZoom * Math.pow(2, deltaY / 120);
  }

  function bindOneHandZoom(mount) {
    if (mount.__spacetimeOneHandBound) return;
    mount.__spacetimeOneHandBound = true;
    let drag = null;
    let frame = 0;
    const apply = () => {
      frame = 0;
      if (!drag) return;
      const scroll = mount.querySelector(".spacetime-scroll");
      if (!scroll) return;
      requestCameraZoom(mount,oneHandZoomTarget(drag.zoom,drag.y-drag.startY));
    };
    mount.addEventListener("pointerdown", event=>{
      if (event.button!==0 || !event.target.closest?.("#spacetimeCameraZoomValue")) return;
      if (drag) return;
      drag={id:event.pointerId,zoom:cameraZoom,startY:event.clientY,y:event.clientY};
      try { mount.setPointerCapture(event.pointerId); } catch { drag=null; return; }
      event.preventDefault();
    });
    mount.addEventListener("pointermove", event=>{
      if (!drag || event.pointerId!==drag.id) return;
      drag.y=event.clientY;
      if (Math.abs(drag.y-drag.startY)<6 && !drag.moved) return;
      drag.moved=true;
      event.preventDefault();
      if (!frame) frame=requestAnimationFrame(apply);
    },{passive:false});
    const finish = (event, commit)=>{
      if (!drag || event.pointerId!==drag.id) return;
      if (frame) cancelAnimationFrame(frame);
      frame=0;
      if (commit && drag.moved) apply();
      drag=null;
      try { if (mount.hasPointerCapture(event.pointerId)) mount.releasePointerCapture(event.pointerId); } catch {}
    };
    mount.addEventListener("pointerup",event=>finish(event,true));
    mount.addEventListener("pointercancel",event=>finish(event,false));
    mount.addEventListener("lostpointercapture",event=>finish(event,false));
  }

  // Expand the SAME mounted chart. Native fullscreen is an enhancement;
  // in-page focus mode remains usable when the browser denies it.
  function bindSpacetimeFocusMode(mount) {
    const sync = (enabled)=>{
      const scroll=mount.querySelector(".spacetime-scroll");
      if (!scroll || !mount.isConnected || mount.hidden) return;
      updateCameraPosition(scroll,currentTimelineProjection);
      rememberHorizontalCameraGeometry(scroll);
      pendingViewportHorizontalRatio=horizontalCameraRatioFromStoredGeometry();
      pendingViewportCameraOrdinal=cameraCenterOrdinal;
      mount.dataset.spacetimeFocus=enabled?"true":"false";
      renderInto(mount);
      if (enabled) mount.querySelector(".spacetime-toolbar")?.scrollIntoView({block:"start",inline:"nearest",behavior:"auto"});
    };
    if (!mount.__spacetimeFocusBound) {
      mount.__spacetimeFocusBound=true;
      mount.addEventListener("fullscreenchange",()=>{
        if (document.fullscreenElement===mount) sync(true);
        else if (mount.dataset.spacetimeNativeFocus==="true") {
          delete mount.dataset.spacetimeNativeFocus;
          sync(false);
        }
      });
      const leave = event=>{
        if (event.detail?.domain==="spacetime") return;
        window.removeEventListener("atlas-authority-domain-changed",leave);
        if (document.fullscreenElement===mount) void document.exitFullscreen().catch(()=>{});
        mount.dataset.spacetimeFocus="false";
      };
      window.addEventListener("atlas-authority-domain-changed",leave);
      mount.addEventListener("keydown",event=>{
        if (event.key==="Escape" && mount.dataset.spacetimeFocus==="true" && document.fullscreenElement!==mount) {
          event.preventDefault();
          sync(false);
          mount.querySelector("#spacetimeFocusMode")?.focus({preventScroll:true});
        }
      });
    }
    mount.querySelector("#spacetimeFocusMode")?.addEventListener("click",()=>{
      if (document.fullscreenElement===mount) { void document.exitFullscreen().catch(()=>sync(false)); return; }
      if (mount.dataset.spacetimeFocus==="true") { sync(false); return; }
      if (document.fullscreenEnabled && typeof mount.requestFullscreen==="function") {
        mount.dataset.spacetimeNativeFocus="true";
        mount.requestFullscreen().catch(()=>{ delete mount.dataset.spacetimeNativeFocus; sync(true); });
      } else sync(true);
    });
  }

  function bindPinchCameraZoom(mount) {
    if (!mount || mount.__spacetimePinchZoomBound) return;
    mount.__spacetimePinchZoomBound = true;

    const pointers = new Map();
    let pinch = null;
    let pinchSessionLocked = false;
    let animationFrame = 0;

    const pairGeometry = () => {
      const points = Array.from(pointers.values()).slice(0, 2);
      if (points.length < 2) return null;
      const [a, b] = points;
      const distance = Math.hypot(b.x - a.x, b.y - a.y);
      return {
        distance,
        client_x: (a.x + b.x) / 2,
        client_y: (a.y + b.y) / 2
      };
    };

    const releaseCapture = (pointerId) => {
      try {
        if (mount.hasPointerCapture?.(pointerId)) mount.releasePointerCapture(pointerId);
      } catch {}
    };

    const applyPendingZoom = () => {
      animationFrame = 0;
      const pending = pinch?.pending;
      if (!pending) return;
      pinch.pending = null;
      const scroll = mount.querySelector(".spacetime-scroll");
      if (!scroll) return;
      const rect = scroll.getBoundingClientRect();
      requestCameraZoom(
        mount,
        pending.zoom,
        pending.client_x - rect.left,
        pending.client_y - rect.top
      );
    };

    const isInsideScroll = (target) => {
      const scroll = target?.closest?.(".spacetime-scroll");
      return Boolean(scroll && mount.contains(scroll));
    };

    const beginPinchTouchSession = (event) => {
      if (!isInsideScroll(event.target)) return;
      if (!event.touches || event.touches.length < 2) return;
      pinchSessionLocked = true;
      event.preventDefault();
    };

    const guardPinchTouchMove = (event) => {
      if (!pinchSessionLocked) return;
      event.preventDefault();
    };

    const finishPinchTouchSession = (event) => {
      if (!pinchSessionLocked) return;
      if (event.cancelable) event.preventDefault();
      if (event.touches && event.touches.length > 0) return;

      pinchSessionLocked = false;
      pinch = null;
      if (animationFrame) {
        cancelAnimationFrame(animationFrame);
        animationFrame = 0;
      }
      for (const pointerId of pointers.keys()) releaseCapture(pointerId);
      pointers.clear();
    };

    mount.addEventListener("touchstart", beginPinchTouchSession, { passive: false });
    mount.addEventListener("touchmove", guardPinchTouchMove, { passive: false });
    mount.addEventListener("touchend", finishPinchTouchSession, { passive: false });
    mount.addEventListener("touchcancel", finishPinchTouchSession, { passive: false });
    mount.addEventListener("gesturestart", (event) => {
      if (!isInsideScroll(event.target)) return;
      event.preventDefault();
    }, { passive: false });
    mount.addEventListener("gesturechange", (event) => {
      if (!isInsideScroll(event.target)) return;
      event.preventDefault();
    }, { passive: false });

    mount.addEventListener("pointerdown", (event) => {
      if (event.pointerType !== "touch") return;
      const scroll = event.target?.closest?.(".spacetime-scroll");
      if (!scroll || !mount.contains(scroll)) return;

      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.size !== 2) return;

      pinchSessionLocked = true;
      const geometry = pairGeometry();
      if (!geometry || geometry.distance <= 0) return;
      pinch = {
        start_distance: geometry.distance,
        start_zoom: cameraZoom,
        pending: null
      };

      for (const pointerId of pointers.keys()) {
        try { mount.setPointerCapture?.(pointerId); } catch {}
      }
      event.preventDefault();
    }, { passive: false });

    mount.addEventListener("pointermove", (event) => {
      if (!pointers.has(event.pointerId)) return;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (!pinch || pointers.size < 2) return;

      const geometry = pairGeometry();
      if (!geometry || geometry.distance <= 0) return;
      event.preventDefault();

      pinch.pending = {
        zoom: clampCameraZoom(pinch.start_zoom * (geometry.distance / pinch.start_distance)),
        client_x: geometry.client_x,
        client_y: geometry.client_y
      };

      if (!animationFrame) animationFrame = requestAnimationFrame(applyPendingZoom);
    }, { passive: false });

    const finishPointer = (event) => {
      if (!pointers.has(event.pointerId)) return;
      if (pinch?.pending) applyPendingZoom();
      pointers.delete(event.pointerId);
      releaseCapture(event.pointerId);

      if (pointers.size < 2) {
        pinch = null;
        if (animationFrame) {
          cancelAnimationFrame(animationFrame);
          animationFrame = 0;
        }
        for (const pointerId of pointers.keys()) releaseCapture(pointerId);
      }
      if (pointers.size === 0) pinchSessionLocked = false;
    };

    mount.addEventListener("pointerup", finishPointer);
    mount.addEventListener("pointercancel", finishPointer);
  }

  function bindMouseCameraPan(scroll) {
    if (!scroll || scroll.__spacetimeMousePanBound) return;
    scroll.__spacetimeMousePanBound = true;

    const DRAG_THRESHOLD = 5;
    let drag = null;
    let suppressClick = false;

    const interactiveTarget = (target) => Boolean(target?.closest?.(
      "button,a,input,select,textarea,summary,[data-spacetime-person],.spacetime-year-axis"
    ));

    scroll.addEventListener("pointerdown", (event) => {
      if (event.pointerType !== "mouse" || event.button !== 0) return;
      if (!event.target?.closest?.(".spacetime-canvas")) return;
      if (interactiveTarget(event.target)) return;

      event.preventDefault();
      scroll.classList.add("is-mouse-pan-armed");
      drag = {
        pointer_id: event.pointerId,
        start_x: event.clientX,
        start_y: event.clientY,
        start_left: scroll.scrollLeft,
        start_top: scroll.scrollTop,
        active: false
      };
      suppressClick = false;
      try { scroll.setPointerCapture?.(event.pointerId); } catch {}
    });

    scroll.addEventListener("pointermove", (event) => {
      if (!drag || event.pointerId !== drag.pointer_id) return;
      const dx = event.clientX - drag.start_x;
      const dy = event.clientY - drag.start_y;

      if (!drag.active) {
        if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
        drag.active = true;
        suppressClick = true;
        scroll.classList.add("is-mouse-panning");
      }

      event.preventDefault();
      scroll.scrollLeft = drag.start_left - dx;
      scroll.scrollTop = drag.start_top - dy;
    }, { passive: false });

    const finishMousePan = (event) => {
      if (!drag || event.pointerId !== drag.pointer_id) return;
      const wasActive = drag.active;
      try {
        if (scroll.hasPointerCapture?.(event.pointerId)) scroll.releasePointerCapture(event.pointerId);
      } catch {}
      drag = null;
      scroll.classList.remove("is-mouse-pan-armed");
      scroll.classList.remove("is-mouse-panning");
      if (!wasActive) suppressClick = false;
    };

    scroll.addEventListener("pointerup", finishMousePan);
    scroll.addEventListener("pointercancel", (event) => {
      finishMousePan(event);
      suppressClick = false;
    });

    scroll.addEventListener("click", (event) => {
      if (!suppressClick) return;
      suppressClick = false;
      event.preventDefault();
      event.stopPropagation();
    }, true);
  }

  function bindCameraViewport(mount, projection, navigationItems) {
    bindPinchCameraZoom(mount);
    bindOneHandZoom(mount);
    bindSpacetimeFocusMode(mount);
    const scroll = mount.querySelector(".spacetime-scroll");
    if (!scroll) return;
    bindMouseCameraPan(scroll);
    const effectiveMinimumZoom = syncViewportFitMinimum(mount, scroll);
    if (cameraZoom + 1e-9 < effectiveMinimumZoom) {
      cameraZoom = effectiveMinimumZoom;
      requestAnimationFrame(() => {
        if (mount.isConnected && !mount.hidden) renderInto(mount);
      });
      return;
    }
    const { exploration } = runtime();
    restoreCameraViewport(scroll, projection);
    if (pendingFocusPersonId) {
      focusPersonInViewport(scroll, projection, navigationItems, pendingFocusPersonId);
      pendingFocusPersonId = null;
    }
    scroll.addEventListener("scroll", () => {
      updateCameraPosition(scroll, projection);
      scheduleExplorationSnapshot();
    }, { passive: true });
    scroll.addEventListener("wheel", (event) => {
      if (!event.ctrlKey && !event.metaKey) return;
      const factor = event.deltaY < 0 ? CAMERA_ZOOM_STEP : 1 / CAMERA_ZOOM_STEP;
      const wheelZoomTarget = cameraZoom * factor;
      event.preventDefault();
      if (Math.abs(clampCameraZoom(wheelZoomTarget, scroll) - cameraZoom) < 1e-9) return;
      const rect = scroll.getBoundingClientRect();
      requestCameraZoom(mount, wheelZoomTarget, event.clientX - rect.left, event.clientY - rect.top);
    }, { passive: false });
    scroll.addEventListener("keydown", (event) => {
      if (event.target !== scroll) return;
      const command = exploration.keyboardCommand(event);
      if (!command) return;
      if ((command === "previous-person" || command === "next-person") && navigationItems.length <= 1) return;
      if ((command === "focus-selected" || command === "clear-selection") && !selectedPersonId) return;
      const keyboardZoomTarget = command === "zoom-in"
        ? cameraZoom * CAMERA_ZOOM_STEP
        : command === "zoom-out" ? cameraZoom / CAMERA_ZOOM_STEP : null;
      if (keyboardZoomTarget != null && Math.abs(clampCameraZoom(keyboardZoomTarget, scroll) - cameraZoom) < 1e-9) return;
      event.preventDefault();
      if (command === "previous-person" || command === "next-person") {
        const nextId = exploration.adjacentPersonId(navigationItems, selectedPersonId, command === "previous-person" ? -1 : 1);
        if (nextId) selectPerson(mount, nextId, { focus: true });
        return;
      }
      if (command === "focus-selected") {
        focusPersonInViewport(scroll, projection, navigationItems, selectedPersonId);
        return;
      }
      if (command === "zoom-in" || command === "zoom-out") {
        requestCameraZoom(mount, keyboardZoomTarget);
        return;
      }
      if (command === "clear-selection") {
        clearSelection(mount);
        return;
      }
      const direction = command.endsWith("left") ? "left" : command.endsWith("right") ? "right" : command === "page-up" || command.endsWith("up") ? "up" : "down";
      const fraction = command.startsWith("page-") ? 0.8 : 0.22;
      const target = exploration.panTarget(
        { left: scroll.scrollLeft, top: scroll.scrollTop },
        { width: scroll.clientWidth, height: scroll.clientHeight },
        { scrollWidth: scroll.scrollWidth, scrollHeight: scroll.scrollHeight },
        direction,
        fraction
      );
      scroll.scrollLeft = target.left;
      scroll.scrollTop = target.top;
      updateCameraPosition(scroll, projection);
    });
  }

  // Distance is measured to real reviewed activity rails in canvas space,
  // not to Person representatives or to coordinates including sticky axes.
  function nearestReviewedRailTarget(tracks, projection, presentation, contentWidth, rect, presentationLayout) {
    const width = Number(rect?.visible_width), height = Number(rect?.visible_height);
    const left = Number(rect?.visible_left), top = Number(rect?.visible_top);
    if (![width,height,left,top].every(Number.isFinite) || width<=0 || height<=0) return null;
    const cx = left+width/2, cy = top+height/2;
    let nearest = null, best = Infinity, hasVisibleRail = false;
    for (const track of tracks || []) {
      for (const segment of track.primary_segments || []) {
        if (!Number.isFinite(segment.start_ordinal) || !Number.isFinite(segment.end_ordinal)) continue;
        const geometry = presentationLayout.geometryForSegment(presentation, segment);
        const x = Number.isFinite(geometry?.rail_x) ? geometry.rail_x
          : Number.isFinite(segment.x_anchor) ? segment.x_anchor*contentWidth : NaN;
        const a = projection.yForOrdinal(segment.start_ordinal);
        const b = projection.yForOrdinal(segment.end_ordinal);
        if (![x,a,b].every(Number.isFinite)) continue;
        const start = Math.min(a,b), end = Math.max(a,b);
        const y = Math.min(end,Math.max(start,cy));
        const drawnEnd = start+Math.max(2,end-start);
        if (x>left-1.5 && x<left+width+1.5 &&
          Math.min(drawnEnd,top+height)-Math.max(start,top)>0.5) hasVisibleRail=true;
        const distance = Math.hypot((x-cx)/width,(y-cy)/height);
        if (distance<best) {
          best=distance;
          nearest={person_id:track.person_id,x,y};
        }
      }
    }
    return nearest ? {...nearest,hasVisibleRail} : null;
  }

  function selectedRailTracks(tracks, personId, activityId) {
    if (!personId) return [];
    const track=(tracks||[]).find(row=>row.person_id===personId);
    if (!track) return [];
    const matching=(track.primary_segments||[]).filter(segment=>segment.activity_id===activityId);
    return [matching.length ? {...track,primary_segments:matching} : track];
  }

  function offscreenRailDirection(target, rect) {
    if (!target || target.hasVisibleRail) return null;
    const horizontal=target.x<rect.visible_left ? -1 : target.x>rect.visible_left+rect.visible_width ? 1 : 0;
    const vertical=target.y<rect.visible_top ? -1 : target.y>rect.visible_top+rect.visible_height ? 1 : 0;
    const keys={"-1,-1":["↖","왼쪽 위"],"0,-1":["↑","위"],"1,-1":["↗","오른쪽 위"],"-1,0":["←","왼쪽"],"1,0":["→","오른쪽"],"-1,1":["↙","왼쪽 아래"],"0,1":["↓","아래"],"1,1":["↘","오른쪽 아래"]};
    const direction=keys[horizontal+","+vertical];
    return direction ? {arrow:direction[0],label:direction[1]} : {arrow:"↗",label:"화면 경계"};
  }

  function recoverEmptyCamera(scroll, projection, visibleTracks, presentation, contentWidth, timelineHeight, onlyWhenEmpty = true) {
    if (!scroll) return null;
    const { performance, presentationLayout, exploration } = runtime();
    const insets = cameraInsets(scroll);
    const rect = performance.viewportWorldRect(
      {left:scroll.scrollLeft,top:scroll.scrollTop},
      {width:scroll.clientWidth,height:scroll.clientHeight},
      {width:contentWidth,height:timelineHeight},insets
    );
    const nearest = nearestReviewedRailTarget(visibleTracks,projection,presentation,contentWidth,rect,presentationLayout);
    if (!nearest || (onlyWhenEmpty && nearest.hasVisibleRail)) return null;
    const target = exploration.focusScrollTarget(nearest,
      {width:scroll.clientWidth,height:scroll.clientHeight},
      {scrollWidth:scroll.scrollWidth,scrollHeight:scroll.scrollHeight},
      {leftInset:insets.left,topInset:insets.top}
    );
    if (!target) return null;
    scroll.scrollLeft=target.left;
    scroll.scrollTop=target.top;
    updateCameraPosition(scroll,projection);
    return nearest;
  }

  function renderInto(mount, {initialCamera = false} = {}) {
    mount.dataset.spacetimeTools = "instrument-v7";
    const renderFocus = captureRenderFocus(mount);
    const overflowDisclosureWasOpen = mount.querySelector("#spacetimeNameOverflow")?.open === true;
    const polityDisclosureWasOpen = mount.querySelector("#spacetimeViewportPolities")?.open ?? false;
    const { timeProjection, spaceAxis, semanticAxis, spatialCompile, exploration, lod, presentationLayout } = runtime();
    const timeline = timelineRange();
    const viewportWidth = Number(mount.clientWidth) || window.innerWidth || 1280;
    const responsive = responsivePresentationMetrics(viewportWidth);
    const previousMinimap = mount.querySelector("#spacetimeMinimapPanel");
    const previousPresentation = mount.querySelector(".spacetime-frame")?.dataset.spacetimePresentation;
    const minimapOpen = previousMinimap && previousPresentation === (responsive.mobile ? "mobile" : "desktop") ? previousMinimap.open : !responsive.mobile;
    const projection = timeProjection.createUniformTimeProjection(timeline.start_year, timeline.end_year, DEFAULT_TIMELINE_HEIGHT * cameraZoom * GLOBAL_EXTENT_COMPRESSION * responsive.extentScale, cameraZoom);
    currentTimelineProjection = projection;
    const timelineHeight = projection.height;
    const compiled = compileAtlas();
    const needle = query.trim().toLocaleLowerCase("ko");
    const baseWorldWidth = spaceAxis.baseWorldWidthForViewport(viewportWidth, responsive.axisWidth);
    const contentWidth = baseWorldWidth * cameraZoom * GLOBAL_EXTENT_COMPRESSION * responsive.extentScale;
    const regions = spaceAxis.stableRegionLayout(compiled.continuum, contentWidth);
    const spaceHeader = semanticAxis.buildSpaceHeaderPlan(compiled.continuum, contentWidth, cameraZoom, spatialCompile.REVIEWED_PLACE_BINDINGS);
    const timeAxis = semanticAxis.buildTimeAxisPlan(timeline, projection, cameraZoom);
    const presentation = presentationLayout.compileTrackPresentation(compiled.partitioned.tracks, compiled.continuum, contentWidth);
    const allProjectedTracks = compiled.partitioned.tracks
      .map((track) => exploration.projectTrack(track, projection, contentWidth))
      .filter(Boolean)
      .map((item) => presentationLayout.applyTrackPresentation(item, presentation))
      .filter(Boolean);
    const projectedTracks = needle ? allProjectedTracks.filter((item) => trackSearchable(item.track).includes(needle) || item.person_id === externalFocusPersonId) : allProjectedTracks;
    const visibleTracks = projectedTracks.map((item) => item.track);
    const activePersonIds = new Set(projectedTracks.map((item) => item.person_id));
    if (selectedPersonId && !activePersonIds.has(selectedPersonId)) {
      clearActivityLinkedMeanwhile();
      selectedPersonId = null;
      selectedActivityId = null;
      selectedTimeOrdinal = null;
      pendingFocusPersonId = null;
    }
    const navigationItems = exploration.orderItems(projectedTracks);
    const searchItems = needle ? exploration.rankSearchItems(projectedTracks, needle) : [];
    const lodWeights = lod.lodWeights({ zoom: cameraZoom });
    const ticks = timeAxis.ticks;
    const eras = buildEraBands(timeline, projection);
    const selectedTrack = compiled.partitioned.tracks.find((track) => track.person_id === selectedPersonId) || null;
    const selectedInspector = selectedTrack ? inspectorRuntime() : null;
    if (selectedTrack && selectedActivityId && !selectedInspector.selectedActivity(selectedTrack, selectedActivityId)) {
      clearActivityLinkedMeanwhile();
      selectedActivityId = null;
      selectedTimeOrdinal = null;
    }
    const meanwhileOrdinal = meanwhileSelectedOrdinal;
    const meanwhile = meanwhileOrdinal == null ? null : meanwhileRuntime();
    const meanwhileSummary = meanwhileOrdinal == null ? null : meanwhile.summarize(
      compiled.partitioned.tracks,
      meanwhileOrdinal,
      model.REGION_DEFINITIONS.map((region) => region.code)
    );
    const meanwhilePersonIds = new Set(meanwhileSummary?.person_ids || []);
    const counterpartyCount = compiled.partitioned.tracks.reduce((sum, track) => sum + (track.counterparty_segments?.length || 0), 0) + compiled.partitioned.primary_unresolved.reduce((sum, track) => sum + (track.counterparty_segments?.length || 0), 0);
    const primarySegmentCount = compiled.partitioned.tracks.reduce((sum, track) => sum + (track.primary_segments?.length || 0), 0);

    mount.innerHTML = `<section class="spacetime-toolbar card">
      ${explorationOrigin ? '<button type="button" id="spacetimeReturnToActivity" class="spacetime-return-activity" title="처음 선택한 활동과 동시대 시점·카메라·검색으로 복귀">↶ 시작 활동 시점으로</button>' : ""}
      <div class="spacetime-controls">
        <label class="spacetime-search-control"><span>검색</span><input id="spacetimeSearch" type="search" value="${escapeHtml(query)}" aria-label="인물·정치체·역할 검색" placeholder="인물·정치체·역할 검색" /></label>
        <select id="spacetimeRegionJump" aria-label="권역 이동"><option value="">권역 이동</option>${spaceHeader.macroregions.map((macro) => `<optgroup label="${escapeHtml(macro.label)}"><option value="${escapeHtml(macro.code)}">${escapeHtml(macro.label)} 전체</option>${spaceHeader.subregions.filter((sub) => sub.parent_code === macro.code).map((sub) => `<option value="${escapeHtml(sub.code)}">${escapeHtml(sub.label)}</option>`).join("")}</optgroup>`).join("")}</select>
        <div class="spacetime-camera" role="group" aria-label="시공간 확대"><span>줌</span><button id="spacetimeCameraZoomOut" type="button" aria-label="시공간 축소">−</button><output id="spacetimeCameraZoomValue" title="한 손 확대: 배율 숫자를 아래로 끌면 확대, 위로 끌면 축소">${escapeHtml(cameraZoomLabel())}</output><button id="spacetimeCameraZoomIn" type="button" aria-label="시공간 확대">+</button><button id="spacetimeCameraZoomReset" type="button" aria-label="500% 기본 배율로 복귀">기본</button></div>
        <form id="spacetimeMeanwhileYearForm" class="spacetime-year-jump" novalidate>
          <label for="spacetimeMeanwhileYearInput">연도</label>
          <input id="spacetimeMeanwhileYearInput" type="text" inputmode="text" autocomplete="off" spellcheck="false" aria-describedby="spacetimeMeanwhileYearHelp spacetimeMeanwhileYearError" placeholder="-500 / 1592" value="${escapeHtml(Number.isInteger(meanwhileSelectedOrdinal) ? model.ordinalToHistoricalYear(meanwhileSelectedOrdinal) : "")}" />
          <button type="submit">동시대 보기</button>
          <small id="spacetimeMeanwhileYearHelp" class="spacetime-year-jump-help">기원전은 -500 또는 기원전 500 · 0년 없음</small>
          <span id="spacetimeMeanwhileYearError" class="spacetime-year-jump-error" role="alert"></span>
        </form>
      </div>
      <div class="spacetime-context-controls"><div id="spacetimeViewportContext" class="spacetime-viewport-context" aria-label="현재 시공간표 중심 권역 및 보이는 연도 범위"></div><button id="spacetimeSelectedDirection" type="button" hidden aria-label="화면 밖 선택 인물로 이동"></button><button id="spacetimeFocusMode" type="button" aria-pressed="${mount.dataset.spacetimeFocus==="true"}" aria-label="${mount.dataset.spacetimeFocus==="true"?"집중 탐색 종료":"표 집중 탐색"}">${mount.dataset.spacetimeFocus==="true"?"종료":"집중"}</button></div>
    </section>
    ${renderSearchResults(searchItems, needle, collapsedSearchQuery === query)}
    <div class="spacetime-workspace">
    <section class="spacetime-frame card${responsive.mobile ? " is-mobile-presentation" : ""}" data-spacetime-visual="chronology-v6" data-spacetime-presentation="${responsive.mobile ? "mobile" : "desktop"}" data-spacetime-space-stage="${escapeHtml(spaceHeader.stage)}" data-spacetime-zoom="${Math.round(cameraZoom * 100)}" data-spacetime-overview="${cameraZoom <= CAMERA_DEFAULT_ZOOM ? "true" : "false"}" style="--spacetime-axis-width:${responsive.axisWidth}px;--spacetime-header-height:${responsive.headerHeight}px;--spacetime-era-axis-width:${responsive.eraAxisWidth}px;--spacetime-year-axis-width:${responsive.axisWidth - responsive.eraAxisWidth}px"><div class="spacetime-scroll" tabindex="0" aria-label="역사 시간과 검토된 정치체 권역에 따른 인물 활동 궤적 및 등록 인물 밀도 분포">
      <div class="spacetime-sticky-corner"><span>시대</span><span>연도<small>${escapeHtml(timeAxis.stage_label)}</small></span></div>
      <div class="spacetime-region-head" style="width:${contentWidth}px">
        <div class="spacetime-region-head-layer is-macro" style="opacity:${spaceHeader.macro_opacity}">${spaceHeader.macroregions.map((region) => `<div class="spacetime-region-head-band" data-spacetime-band="${escapeHtml(region.code)}" style="left:${region.left}px;width:${region.width}px"><strong>${escapeHtml(region.label)}</strong><small>${escapeHtml(region.code)}</small></div>`).join("")}</div>
        <div class="spacetime-region-head-layer is-subregion" style="opacity:${spaceHeader.subregion_opacity}">${spaceHeader.subregions.map((region) => `<div class="spacetime-region-head-band" data-spacetime-band="${escapeHtml(region.code)}" style="left:${region.left}px;width:${region.width}px"><strong>${escapeHtml(region.label)}</strong><small>${escapeHtml(region.parent_code)}</small></div>`).join("")}</div>
        <div class="spacetime-region-head-layer is-place" style="opacity:${spaceHeader.place_opacity}">${spaceHeader.place_groups.map((group) => `<div class="spacetime-place-head-marker" data-spacetime-place-count="${group.place_count}" style="left:${group.x}px" title="${escapeHtml(`검토된 장소 · ${group.place_names.join(" · ")} · ${group.subregion_code}의 표시용 기준점 · 정확한 지리 좌표 아님`)}" aria-label="${escapeHtml(`검토된 장소 ${group.place_count}곳: ${group.place_names.join(", ")}. 정확한 지리 좌표 아님`)}"><i></i><strong>${escapeHtml(group.display_label)}</strong></div>`).join("")}</div>
      </div>
      <div class="spacetime-time-axis" style="height:${timelineHeight}px">
        <div class="spacetime-era-axis" style="--spacetime-era-content-opacity:${timeAxis.era_opacity}">${eras.map((era) => `<div class="person-era-${escapeHtml(era.code)}" data-spacetime-era="${escapeHtml(era.code)}" style="top:${era.top}px;height:${era.height}px"><span>${escapeHtml(era.label)}</span></div>`).join("")}</div>
        <div class="spacetime-year-axis" data-axis-stage="${escapeHtml(timeAxis.stage)}">${ticks.map((tick) => `<span class="${tick.major ? "is-major" : ""}" data-spacetime-year="${tick.year}" style="top:${tick.y}px" title="${escapeHtml(tick.label)}" aria-label="${escapeHtml(tick.label)}">${escapeHtml(responsive.mobile ? (tick.year < 0 ? `−${Math.abs(tick.year)}` : String(tick.year)) : tick.label)}</span>`).join("")}</div>
      </div>
      <div class="spacetime-canvas${selectedPersonId ? " has-person-selection" : ""}" style="width:${contentWidth}px;height:${timelineHeight}px">
        ${ticks.map((tick) => `<i class="spacetime-century-line${tick.major ? " is-major" : ""}" style="top:${tick.y}px"></i>`).join("")}
        ${eras.filter((era) => era.top > 0).map((era) => `<i class="spacetime-era-boundary person-era-${escapeHtml(era.code)}" data-spacetime-era="${escapeHtml(era.code)}" style="top:${era.top}px"><span class="spacetime-era-boundary-emblem" aria-hidden="true"></span><b>${escapeHtml(era.label)}</b></i>`).join("")}
        ${regions.map((region) => `<i class="spacetime-region-line" style="left:${region.left}px;height:${timelineHeight}px"></i>`).join("")}
        ${spaceHeader.subregions.map((subregion) => `<i class="spacetime-subregion-line" style="left:${subregion.left}px;height:${timelineHeight}px;opacity:${spaceHeader.subregion_opacity}" title="${escapeHtml(subregion.label)}"></i>`).join("")}
        ${spaceHeader.place_groups.map((group) => `<i class="spacetime-place-guide" style="left:${group.x}px;opacity:${spaceHeader.place_opacity}" title="${escapeHtml(`검토된 장소: ${group.place_names.join(" · ")} · 표시용 기준점 · 정확한 지리 좌표 아님`)}"></i>`).join("")}
        ${meanwhileOrdinal == null ? "" : `<div class="spacetime-meanwhile-line${meanwhileSelectionSource === "activity" ? " is-activity-linked" : ""}" style="top:${projection.yForOrdinal(meanwhileOrdinal)}px;width:${contentWidth}px"><span>${escapeHtml(meanwhileMomentLabel())}</span></div>`}
        <div id="spacetimeRailLayer" class="spacetime-runtime-layer"></div>
        <div id="spacetimeUncertaintyLayer" class="spacetime-runtime-layer"></div>
        <div id="spacetimeLabelLayer" class="spacetime-runtime-layer"></div>
        <div id="spacetimeActivityLayer" class="spacetime-runtime-layer"></div>
      </div>
    </div>
      <div id="spacetimeViewportEmptyHint" class="spacetime-viewport-empty" role="status" hidden>
        <strong>현재 화면에 인물이 없습니다</strong>
        <p>등록된 인물을 찾아 이동하거나 연도를 변경해 보세요.</p>
        <div class="spacetime-viewport-empty-actions">
          <button type="button" id="spacetimeFocusNearbyPerson">가까운 인물로 이동</button>
          <button type="button" id="spacetimeEmptySearch">인물 검색</button>
        </div>
      </div>
      <details id="spacetimeViewportPolities" class="spacetime-viewport-polities"${polityDisclosureWasOpen ? " open" : ""} hidden>
        <summary>표 안에 이름을 표시하지 못한 정치체 <b id="spacetimeViewportPolityUnlabelled">0</b>개 <small>· 전체 <b id="spacetimeViewportPolityCount">0</b>개 중</small></summary>
        <p id="spacetimePolityFocusStatus">인물 이름과 정치체가 같은 표시 공간을 사용합니다. 필요할 때 정치체 이름을 우선 배치할 수 있습니다.</p>
        <button id="spacetimePolityFocusToggle" type="button" aria-pressed="${mount.dataset.spacetimePolityFocus==="true"}">${mount.dataset.spacetimePolityFocus==="true"?"기본 인물 중심 표시로 복귀":"정치체 우선 표시"}</button>
        <ul id="spacetimeViewportPolityList" aria-label="표 안 미배치 정치체"></ul>
      </details>
    </section>
    <aside class="spacetime-sidecar">
      <nav class="spacetime-panel-links" aria-label="시공간 탐색 도구"><button type="button" data-spacetime-panel-target="canvas">표로</button><button type="button" data-spacetime-panel-target="minimap">전체 위치</button><button type="button" data-spacetime-panel-target="inspector">인물 정보</button><button type="button" data-spacetime-panel-target="meanwhile">동시대</button></nav>
      <details id="spacetimeMinimapPanel" class="spacetime-minimap-panel"${minimapOpen ? " open" : ""}><summary>전체 시공간 지도</summary>${renderMinimap()}</details>
      <details id="spacetimeNameOverflow" class="spacetime-name-overflow"${overflowDisclosureWasOpen ? " open" : ""} hidden>
        <summary>현재 화면의 추가 인물 <b id="spacetimeNameOverflowCount">0</b>명 · 이름 보기</summary>
        <p>겹침을 막기 위해 일부 이름만 목록에 표시합니다. 활동선과 역사적 위치는 그대로입니다. 이름을 누르면 해당 인물이 선택됩니다.</p>
        <ul id="spacetimeNameOverflowList" class="spacetime-name-overflow-list"></ul>
      </details>
      ${renderStickyInspector(selectedTrack, navigationItems.length)}
    </aside>
    </div>
    <section class="spacetime-status-row">
      <span class="spacetime-status-primary"><b>${visibleTracks.length}</b> ${needle ? "검색" : "전체"} 인물</span>
      <span class="spacetime-status-primary"><b>${compiled.unresolvedPosition.length}</b> 위치 미확정</span>
      <span class="spacetime-status-primary"><b>${escapeHtml(cameraZoomLabel())}</b> 줌</span>
      <details class="spacetime-status-more">
        <summary>상태 더보기</summary>
        <div class="spacetime-status-more-content">
          <span><b>${primarySegmentCount}</b> 전체 주 위치 구간</span><span><b>${counterpartyCount}</b> 전체 상대 정치체 제외</span><span><b>${compiled.unresolvedChronology.length}</b> 전체 연대 미확정</span><span><b id="spacetimeDomPersonCount">0</b> 화면 내 인물 요소</span><span><b id="spacetimeDomSegmentCount">0</b> 화면 내 활동 구간 요소</span><span><b id="spacetimeDomLabelCount">0</b> 이름 표시</span><span><b id="spacetimeDeferredLabelCount">0</b> 이름 표시 보류</span><span><b>${escapeHtml(timeAxis.stage_label)}</b> 시간축</span><span><b>${escapeHtml(spaceHeader.stage_label)}</b> 공간축</span><span><b>${escapeHtml(lod.representationStage(lodWeights))}</b> 세부 표현 수준</span>${(compiled.unresolvedPosition.length || compiled.partitioned.relation_review.length) ? '<span class="spacetime-integrity-status"><b>!</b> 근거 없는 위치는 자동 추정하지 않습니다.</span>' : ""}
        </div>
      </details>
      <details class="spacetime-precision-legend">
        <summary>표시 기준</summary>
        <div class="spacetime-precision-content"><strong>공간 배치 정밀도</strong><span><i class="is-place"></i>장소</span><span><i class="is-subregion"></i>하위 권역 범위</span><span><i class="is-macroregion"></i>광역 권역 범위</span><small>점선은 배치 정밀도 범위이며 실제 이동 경로가 아닙니다.</small></div>
      </details>
    </section>
    ${renderMeanwhile(meanwhileSummary, meanwhileRegionCode, meanwhilePolityId)}
    <section class="spacetime-unresolved-grid"><article class="card"><div class="spacetime-unresolved-head"><div><p class="eyebrow">공간 배치 검토</p><h3>위치 미확정</h3></div><strong>${compiled.unresolvedPosition.length}</strong></div><p>검토된 정치체 권역·장소 기능으로 가로 위치를 확정할 수 없어 좌표를 만들지 않은 활동입니다.</p>${unresolvedRows(compiled.unresolvedPosition)}</article><article class="card"><div class="spacetime-unresolved-head"><div><p class="eyebrow">연대 검토</p><h3>연대 미확정</h3></div><strong>${compiled.unresolvedChronology.length}</strong></div><p>활동 시작·종료 연도를 둘 다 확정할 수 없는 경우 세로축에 임의 기간을 만들지 않습니다.</p>${unresolvedRows(compiled.unresolvedChronology)}</article></section>`;

    bindCameraViewport(mount, projection, navigationItems);
    const scroll = mount.querySelector(".spacetime-scroll");
    // These shortcuts navigate the same mounted panels on every viewport.
    const panelTargets = { canvas: ".spacetime-scroll", minimap: "#spacetimeMinimapSurface", inspector: ".spacetime-sticky-inspector", meanwhile: ".spacetime-meanwhile" };
    mount.querySelectorAll("[data-spacetime-panel-target]").forEach((button) => button.addEventListener("click", () => {
      const target = mount.querySelector(panelTargets[button.dataset.spacetimePanelTarget]);
      if (!target) return;
      if (button.dataset.spacetimePanelTarget === "minimap") {
        const disclosure = target.closest("details");
        if (disclosure) disclosure.open = true;
      }
      if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
      target.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "auto" });
      target.focus({ preventScroll: true });
    }));
    // Use existing world bands and camera geometry, without filtering or moving history.
    mount.querySelector("#spacetimeRegionJump")?.addEventListener("change", (event) => {
      const select = event.currentTarget;
      const band = [...spaceHeader.macroregions, ...spaceHeader.subregions].find((item) => item.code === select.value);
      if (!band || !scroll) return;
      const left = scrollLeftForHorizontalCameraRatio(scroll, band.center_x / contentWidth);
      if (left == null) return;
      scroll.scrollLeft = left;
      updateCameraPosition(scroll, projection);
      scheduleExplorationSnapshot();
      select.value = "";
    });
    if (pendingActivityFocus) {
      const requested = pendingActivityFocus;
      pendingActivityFocus = null;
      const focusedTrack = compiled.partitioned.tracks.find((track) => track.person_id === requested.personId) || null;
      focusActivityInViewport(scroll, projection, focusedTrack, requested.activityId, requested.ordinal, contentWidth);
    }
    // Initial entry alone may recover an empty canvas. Intentional pans and zooms stay where requested.
    if (initialCamera) recoverEmptyCamera(scroll,projection,visibleTracks,presentation,contentWidth,timelineHeight);
    bindVirtualizedLayers(mount, scroll, {
      projectedTracks,
      visibleTracks,
      projection,
      presentation,
      contentWidth,
      timelineHeight,
      regions,
      spaceHeader,
      eras,
      lodWeights,
      needle,
      meanwhileOrdinal,
      meanwhilePersonIds
    });

    scheduleOptionalRuntimePrefetch("minimap", () => {
      if (!scroll?.isConnected || mount.querySelector(".spacetime-scroll") !== scroll) return;
      bindMinimap(mount, scroll, projection, allProjectedTracks, activePersonIds, regions, eras, contentWidth, timelineHeight);
    });
    if (!selectedTrack) scheduleOptionalRuntimePrefetch("inspector");

    mount.querySelector("#spacetimeViewportPolities")?.addEventListener("click", (event) => {
      const button = event.target.closest?.("[data-spacetime-index-polity]");
      if (!button || !event.currentTarget.contains(button)) return;
      button.focus({preventScroll:true});
      void selectActivity(mount, button.dataset.indexPerson, button.dataset.indexActivity, {focus:false});
    });
    mount.querySelector("#spacetimeNameOverflow")?.addEventListener("click", (event) => {
      const button = event.target.closest?.("[data-spacetime-overflow-person]");
      if (!button || !event.currentTarget.contains(button)) return;
      const personId = text(button.dataset.spacetimeOverflowPerson);
      if (!personId) return;
      // Touch and synthetic clicks do not always focus the source button;
      // capture its Person identity before the async Inspector module loads.
      button.focus({ preventScroll:true });
      selectPerson(mount, personId, { focus:false }).catch((error) =>
        console.error("ATLAS dense Person navigation failed", error));
    });

    mount.querySelector("#spacetimeEmptySearch")?.addEventListener("click", () => {
      mount.querySelector("#spacetimeSearch")?.focus();
    });
    // Empty-screen navigation is explicit; the default historical camera is preserved.
    mount.querySelector("#spacetimeFocusNearbyPerson")?.addEventListener("click", () => {
      const activeScroll = mount.querySelector(".spacetime-scroll");
      const nearest = recoverEmptyCamera(activeScroll,projection,visibleTracks,presentation,contentWidth,timelineHeight,false);
      if (nearest) {
        scheduleExplorationSnapshot();
        activeScroll?.focus({preventScroll:true});
      }
    });

    mount.querySelector("#spacetimeSelectedDirection")?.addEventListener("click",()=>{
      const activeScroll=mount.querySelector(".spacetime-scroll");
      const selected=selectedRailTracks(visibleTracks,selectedPersonId,selectedActivityId);
      if (recoverEmptyCamera(activeScroll,projection,selected,presentation,contentWidth,timelineHeight,false)) {
        scheduleExplorationSnapshot();
        activeScroll?.focus({preventScroll:true});
      }
    });

    const searchResults = mount.querySelector("#spacetimeSearchResults");
    searchResults?.addEventListener("toggle", () => {
      if (mount.contains(searchResults)) collapsedSearchQuery = searchResults.open ? null : query;
    });
    const searchInput = mount.querySelector("#spacetimeSearch");
    searchInput?.addEventListener("input", (event) => {
      externalFocusPersonId = null;
      query = event.target.value || "";
      collapsedSearchQuery = null;
      if (event.isComposing) return;
      invalidateMeanwhileInteraction();
      renderInto(mount);
      requestAnimationFrame(() => { const input = mount.querySelector("#spacetimeSearch"); input?.focus(); input?.setSelectionRange(query.length, query.length); });
    });
    searchInput?.addEventListener("keydown", (event) => {
      if (event.isComposing) return;
      if (event.key === "Enter") {
        const first = searchItems[0];
        if (!first) return;
        event.preventDefault();
        selectPerson(mount, first.person_id, { focus: true, fromSearch: true });
      } else if (event.key === "Escape" && query) {
        event.preventDefault();
        query = "";
        collapsedSearchQuery = null;
        invalidateMeanwhileInteraction();
        renderInto(mount);
        requestAnimationFrame(() => mount.querySelector("#spacetimeSearch")?.focus());
      }
    });

    // A keyboard-accessible time jump uses the same reviewed Activity-based
    // Meanwhile projection as the existing year-axis selection.
    mount.querySelector("#spacetimeMeanwhileYearForm")?.addEventListener("submit", async (event) => {
      event.preventDefault();
      const input = mount.querySelector("#spacetimeMeanwhileYearInput");
      const error = mount.querySelector("#spacetimeMeanwhileYearError");
      if (!input || !error) return;
      const parsed = parseMeanwhileYearInput(input.value, timelineRange());
      if (parsed.error) {
        error.textContent = parsed.error;
        input.setAttribute("aria-invalid", "true");
        input.focus({ preventScroll: true });
        return;
      }
      error.textContent = "";
      input.removeAttribute("aria-invalid");
      const applied = await setMeanwhileYear(mount, parsed.year, { focusCamera: true });
      if (applied) {
        requestAnimationFrame(() => mount.querySelector("#spacetimeMeanwhileYearInput")?.focus({ preventScroll: true }));
      } else if (input.isConnected) {
        error.textContent = "연도를 변경하지 못했습니다. 다시 시도하세요.";
      }
    });
    const yearAxis = mount.querySelector(".spacetime-year-axis");
    yearAxis?.addEventListener("click", (event) => {
      const rect = yearAxis.getBoundingClientRect();
      const year = projection.historicalYearForScreenY(event.clientY - rect.top);
      if (year != null) setMeanwhileYear(mount, year);
    });
    // A region choice changes the Meanwhile results only, not the historical
    // world. Keep the expensive 500% canvas, camera and scroll positions intact.
    const bindMeanwhileControls = () => {
      mount.querySelector("#spacetimeMeanwhileClear")?.addEventListener("click", () => clearMeanwhile(mount));
      mount.querySelectorAll("[data-spacetime-meanwhile-region]").forEach((button) => button.addEventListener("click", () => {
        const regionCode = button.dataset.spacetimeMeanwhileRegion || "";
        if (regionCode === meanwhileRegionCode || !meanwhileSummary) return;
        const panel = mount.querySelector(".spacetime-meanwhile");
        if (!panel) return;
        meanwhileRegionCode = regionCode;
        meanwhilePolityId = "";
        scheduleExplorationSnapshot();
        panel.outerHTML = renderMeanwhile(meanwhileSummary, regionCode, meanwhilePolityId);
        bindMeanwhileControls();
        const nextButton = [...mount.querySelectorAll("[data-spacetime-meanwhile-region]")]
          .find((item) => (item.dataset.spacetimeMeanwhileRegion || "") === regionCode);
        nextButton?.focus({ preventScroll: true });
      }));
      mount.querySelector("#spacetimeMeanwhilePolity")?.addEventListener("change", (event) => {
        const requestedId = text(event.target?.value);
        if (!meanwhileSummary) return;
        const allowed = requestedId && (meanwhileSummary.entries || []).some((entry) =>
          text(entry.activity?.polity?.id) === requestedId
          && (!meanwhileRegionCode || entry.macroregion_code === meanwhileRegionCode)
        );
        const nextId = allowed ? requestedId : "";
        if (nextId === meanwhilePolityId) return;
        const panel = mount.querySelector(".spacetime-meanwhile");
        if (!panel) return;
        meanwhilePolityId = nextId;
        scheduleExplorationSnapshot();
        panel.outerHTML = renderMeanwhile(meanwhileSummary, meanwhileRegionCode, meanwhilePolityId);
        bindMeanwhileControls();
        mount.querySelector("#spacetimeMeanwhilePolity")?.focus({ preventScroll:true });
      });
      mount.querySelectorAll("[data-spacetime-meanwhile-person]").forEach((button) =>
        button.addEventListener("click", () => selectPerson(mount, button.dataset.spacetimeMeanwhilePerson, { focus: true }))
      );
      mount.querySelectorAll("[data-spacetime-meanwhile-compare]").forEach((button) =>
        button.addEventListener("click", () => {
          const firstPersonId = window.ATLAS_ENTITY_ROUTE?.normalizeUuid?.(selectedPersonId);
          const secondPersonId = window.ATLAS_ENTITY_ROUTE?.normalizeUuid?.(button.dataset.spacetimeMeanwhileCompare);
          if (!firstPersonId || !secondPersonId || firstPersonId === secondPersonId) return;
          if (!(meanwhileSummary?.entries || []).some((entry) => entry.person_id === firstPersonId)) return;
          if (!(meanwhileSummary?.entries || []).some((entry) => entry.person_id === secondPersonId
            && (!meanwhileRegionCode || entry.macroregion_code === meanwhileRegionCode)
            && (!meanwhilePolityId || text(entry.activity?.polity?.id) === meanwhilePolityId))) return;
          resumeExplorationAfterDetail = true;
          window.dispatchEvent(new CustomEvent("atlas-spacetime-compare-persons",
            { detail: { personIds: [firstPersonId, secondPersonId] } }));
        })
      );
    };
    bindMeanwhileControls();
    mount.querySelector("#spacetimeCameraZoomOut")?.addEventListener("click", () => requestCameraZoom(mount, cameraZoom / CAMERA_ZOOM_STEP));
    mount.querySelector("#spacetimeCameraZoomIn")?.addEventListener("click", () => requestCameraZoom(mount, cameraZoom * CAMERA_ZOOM_STEP));
    mount.querySelector("#spacetimeCameraZoomReset")?.addEventListener("click", () => requestCameraZoom(mount, CAMERA_DEFAULT_ZOOM));
    mount.querySelectorAll("[data-spacetime-search-result]").forEach((button) => button.addEventListener("click", () => selectPerson(mount, button.dataset.spacetimeSearchResult, { focus: true, fromSearch: true })));
    mount.querySelectorAll("[data-spacetime-inspector-activity]").forEach((button) => button.addEventListener("click", () => void beginActivityExploration(mount, selectedPersonId, button.dataset.spacetimeInspectorActivity, { focus: false })));
    mount.querySelector("#spacetimePrevPerson")?.addEventListener("click", () => {
      const personId = exploration.adjacentPersonId(navigationItems, selectedPersonId, -1);
      if (personId) selectPerson(mount, personId, { focus: true });
    });
    mount.querySelector("#spacetimeNextPerson")?.addEventListener("click", () => {
      const personId = exploration.adjacentPersonId(navigationItems, selectedPersonId, 1);
      if (personId) selectPerson(mount, personId, { focus: true });
    });
    mount.querySelector("#spacetimeFocusPerson")?.addEventListener("click", () => {
      const activeScroll = mount.querySelector(".spacetime-scroll");
      focusPersonInViewport(activeScroll, projection, navigationItems, selectedPersonId);
      activeScroll?.focus();
    });
    mount.querySelector("#spacetimeDetailPerson")?.addEventListener("click", () => selectPerson(mount, selectedPersonId, { focus: true, detail: true, preserveActivity: true }));
    mount.querySelector("#spacetimeOpenPersonRecord")?.addEventListener("click", () => {
      const personId = window.ATLAS_ENTITY_ROUTE?.normalizeUuid?.(selectedPersonId);
      if (!personId) return;
      resumeExplorationAfterDetail = true;
      window.dispatchEvent(new CustomEvent("atlas-spacetime-open-person-record", { detail: { personId } }));
    });
    mount.querySelector("#spacetimeClearPerson")?.addEventListener("click", () => clearSelection(mount));
    mount.querySelector("#spacetimeReturnToActivity")?.addEventListener("click", () => void returnToActivityOrigin(mount));
    restoreRenderFocus(mount, renderFocus);
    scheduleExplorationSnapshot();
  }

  function bindResize() {
    if (resizeBound) return;
    resizeBound = true;
    window.addEventListener("resize", () => {
      if (pendingViewportHorizontalRatio == null) pendingViewportHorizontalRatio = horizontalCameraRatioFromStoredGeometry();
      if (pendingViewportCameraOrdinal == null) pendingViewportCameraOrdinal = cameraCenterOrdinal;
      cancelAnimationFrame(resizeFrame);
      resizeFrame = requestAnimationFrame(() => {
        const mount = document.getElementById("personSpacetimeMount");
        if (mount && !mount.hidden) renderInto(mount);
        else {
          pendingViewportHorizontalRatio = null;
          pendingViewportCameraOrdinal = null;
        }
      });
    });
  }

  async function activate({ focusPersonId = null, focusActivityId = null, explorationState = null } = {}) {
    const requestedPersonId = window.ATLAS_ENTITY_ROUTE?.normalizeUuid?.(focusPersonId) || null;
    const requestedActivityId = requestedPersonId ? (window.ATLAS_ENTITY_ROUTE?.normalizeUuid?.(focusActivityId) || null) : null;
    const resumingFromDossier = (resumeExplorationAfterDetail && requestedPersonId === selectedPersonId) || Boolean(explorationState);
    if (!resumingFromDossier) {
      explorationOrigin = null;
      if (requestedActivityId) {
        meanwhileSelectedOrdinal = null;
        meanwhileSelectionSource = null;
        meanwhileRegionCode = "";
        meanwhilePolityId = "";
      }
    }
    const mount = document.getElementById("personSpacetimeMount");
    if (!mount) return;
    invalidateMeanwhileInteraction();
    bindResize();
    if (pendingViewportHorizontalRatio == null) pendingViewportHorizontalRatio = horizontalCameraRatioFromStoredGeometry();
    if (pendingViewportCameraOrdinal == null) pendingViewportCameraOrdinal = cameraCenterOrdinal;
    dataLoadGeneration += 1;
    loadPromise = null;
    mount.innerHTML = '<section class="card spacetime-loading"><strong>시공간 인물도 준비 중</strong><p>인물의 활동 궤적과 검토된 공간 배치 자료를 읽고 있습니다.</p></section>';
    try {
      const prerequisites = [ensureRuntimeModules(), ensureData()];
      if (selectedPersonId) prerequisites.push(ensureInspectorModule());
      else if (requestedPersonId) prerequisites.push(ensureInspectorModule());
      if (explorationState && Number.isInteger(explorationState.meanwhileOrdinal)) {
        prerequisites.push(ensureMeanwhileModule().catch((error) => {
          console.warn("ATLAS saved historical moment could not be prepared", error);
          return null;
        }));
      }
      const results = await Promise.all(prerequisites);
      const loaded = results[1];
      if (!loaded || document.getElementById("personSpacetimeMount") !== mount) return;
      let requestedPlacementMissing = false;
      const restoredFromHistory = restoreExplorationState(explorationState, requestedPersonId, requestedActivityId);
      if (!restoredFromHistory && !resumeExplorationAfterDetail) explorationOrigin = null;
      const canResumeExploration = (resumeExplorationAfterDetail && requestedPersonId === selectedPersonId) || restoredFromHistory;
      resumeExplorationAfterDetail = false;
      if (requestedPersonId && !canResumeExploration) {
        const placedTrack = compileAtlas().partitioned.tracks.some((track) => track.person_id === requestedPersonId);
        if (placedTrack) {
          clearActivityLinkedMeanwhile();
          selectedPersonId = requestedPersonId;
          selectedActivityId = null;
          selectedTimeOrdinal = null;
          externalFocusPersonId = requestedPersonId;
          pendingFocusPersonId = requestedActivityId ? null : requestedPersonId;
        } else {
          requestedPlacementMissing = true;
          externalFocusPersonId = null;
          selectedPersonId = null;
          selectedActivityId = null;
          selectedTimeOrdinal = null;
          pendingFocusPersonId = null;
        }
      }
      const initialCamera = cameraCenterOrdinal == null && !explorationState && !canResumeExploration
        && !requestedPersonId && !selectedPersonId && !query && !Number.isInteger(meanwhileSelectedOrdinal);
      renderInto(mount, {initialCamera});
      if (!canResumeExploration && !requestedPlacementMissing && requestedActivityId) {
        const opened = await beginActivityExploration(mount, requestedPersonId, requestedActivityId, { focus:true });
        if (!opened && mount.isConnected) {
          mount.insertAdjacentHTML("afterbegin", '<p class="spacetime-cross-link-status" role="status">해당 활동을 시공간표에 연결할 검토된 기록이 없습니다. 인물의 다른 활동을 선택해 주세요.</p>');
        } else if (opened && !Number.isInteger(selectedTimeOrdinal) && mount.isConnected) {
          mount.insertAdjacentHTML("afterbegin", '<p class="spacetime-cross-link-status" role="status">이 활동은 기준 연대가 미확정되어 동시대 시점을 임의로 선택하지 않았습니다.</p>');
        } else if (opened && mount.isConnected) {
          const reviewedActivity = compileAtlas().partitioned.tracks
            .find((track) => track.person_id === requestedPersonId)?.primary_segments
            ?.some((segment) => segment.activity_id === requestedActivityId && Number.isFinite(segment.x_anchor)
              && segment.start_ordinal <= selectedTimeOrdinal && selectedTimeOrdinal <= segment.end_ordinal);
          if (!reviewedActivity) mount.insertAdjacentHTML("afterbegin",
            '<p class="spacetime-cross-link-status" role="status">선택한 활동은 검토된 주 위치가 없어 연도만 표시하고 세계 권역 위치는 추정하지 않았습니다.</p>');
        }
      }
      if (requestedPlacementMissing) {
        const detailRoute = window.ATLAS_ENTITY_ROUTE.entityHash("persons", "person", requestedPersonId);
        mount.insertAdjacentHTML("afterbegin", '<p class="spacetime-cross-link-status" role="status">이 인물은 현재 검토된 주 위치가 없어 시공간표에서 위치를 표시할 수 없습니다. <a href="' + escapeHtml(detailRoute) + '">인물 상세로 돌아가기</a></p>');
      }
    } catch (error) {
      console.error(error);
      mount.innerHTML = `<section class="card spacetime-error"><strong>시공간 인물도를 불러오지 못했습니다.</strong><p>${escapeHtml(error?.code || error?.message || "UNKNOWN_ERROR")}</p><button id="spacetimeRetry" type="button" class="btn">다시 시도</button></section>`;
      mount.querySelector("#spacetimeRetry")?.addEventListener("click", () => { loadPromise = null; runtimePromise = null; optionalRuntimePromises.clear(); activate(); });
    }
  }

  window.addEventListener("pagehide", () => {
    if (explorationHistorySnapshotTimer != null) clearTimeout(explorationHistorySnapshotTimer);
    explorationHistorySnapshotTimer = null;
    persistExplorationState();
  });

  window.ATLAS_PERSON_SPACETIME_VIEW = Object.freeze({ activate, captureExplorationState, persistExplorationState });
})();