(() => {
  "use strict";

  const routeModel = window.ATLAS_ENTITY_ROUTE;
  const DOMAIN_ORDER = routeModel?.DOMAIN_ORDER || ["dashboard", "persons", "registration", "spacetime", "polities", "places", "events", "sources", "geometry"];
  const DOMAINS = window.ATLAS_UI_AUTHORITY_CATALOG_KO;

  function syncNavigationStatusLabels(buttons) {
    for (const button of buttons) {
      const meta = DOMAINS?.[button.dataset.atlasDomain];
      const status = button.querySelector("small");
      if (meta?.status_label && status) status.textContent = meta.status_label;
    }
  }

  function ensureSpacetimeNavButtons() {
    const meta = DOMAINS?.spacetime;
    const label = meta?.label || "시공간 인물도";
    const status = meta?.status_label || "사용 가능";
    const desktopNav = document.querySelector(".nav-list");
    if (desktopNav && !desktopNav.querySelector('[data-atlas-domain="spacetime"]')) {
      const button = document.createElement("button");
      button.className = "nav-item";
      button.dataset.atlasDomain = "spacetime";
      button.innerHTML = `<span>⌗</span>${label}<small>${status}</small>`;
      desktopNav.querySelector('[data-atlas-domain="persons"]')?.insertAdjacentElement("afterend", button);
    }
    const mobileNav = document.querySelector(".mobile-nav");
    if (mobileNav && !mobileNav.querySelector('[data-atlas-domain="spacetime"]')) {
      const button = document.createElement("button");
      button.dataset.atlasDomain = "spacetime";
      button.innerHTML = `⌗ <span>${label}</span><small>${status}</small>`;
      mobileNav.querySelector('[data-atlas-domain="persons"]')?.insertAdjacentElement("afterend", button);
    }
  }

  if (!DOMAINS || !routeModel?.parseHash || !routeModel?.domainHash || !routeModel?.entityHash) {
    console.warn("ATLAS authority navigation could not initialize localization or entity routing.");
    return;
  }

  function ensureRegistrationReviewNavButtons() {
    const meta = DOMAINS?.registration;
    const label = meta?.label || "등록검토";
    const status = meta?.status_label || "사용 가능";
    const desktopNav = document.querySelector(".nav-list");
    if (desktopNav && !desktopNav.querySelector('[data-atlas-domain="registration"]')) {
      const button = document.createElement("button");
      button.className = "nav-item";
      button.dataset.atlasDomain = "registration";
      button.innerHTML = `<span>▥</span>${label}<small>${status}</small>`;
      desktopNav.querySelector('[data-atlas-domain="persons"]')?.insertAdjacentElement("afterend", button);
    }
    const mobileNav = document.querySelector(".mobile-nav");
    if (mobileNav && !mobileNav.querySelector('[data-atlas-domain="registration"]')) {
      const button = document.createElement("button");
      button.dataset.atlasDomain = "registration";
      button.innerHTML = `▥ <span>${label}</span><small>${status}</small>`;
      mobileNav.querySelector('[data-atlas-domain="persons"]')?.insertAdjacentElement("afterend", button);
    }
  }

  ensureSpacetimeNavButtons();
  ensureRegistrationReviewNavButtons();

  const mainArea = document.querySelector(".main-area");
  const topbar = mainArea?.querySelector(":scope > .topbar");
  const personView = document.getElementById("personMainView");
  const connectionStatus = document.getElementById("connectionStatus");
  const desktopButtons = [...document.querySelectorAll(".nav-list [data-atlas-domain]")];
  const mobileButtons = [...document.querySelectorAll(".mobile-nav [data-atlas-domain]")];

  if (!mainArea || !topbar || !personView || !desktopButtons.length || !mobileButtons.length) {
    console.warn("ATLAS authority navigation could not initialize required DOM anchors.");
    return;
  }

  syncNavigationStatusLabels([...desktopButtons, ...mobileButtons]);

  const personHeading = Object.freeze({
    eyebrow: DOMAINS.persons.eyebrow,
    title: DOMAINS.persons.label,
    subtitle: topbar.querySelector(".subtitle")?.textContent || ""
  });

  const shell = document.createElement("section");
  shell.id = "atlasAuthorityShell";
  shell.className = "atlas-authority-shell";
  shell.hidden = true;
  shell.setAttribute("aria-live", "polite");
  topbar.insertAdjacentElement("afterend", shell);

  let currentDomain = "persons";
  let explorationReturnHash = null;
  let lastAppliedHash = null;
  let spacetimeModelPromise = null;
  let dashboardAssetsPromise = null;
  let spacetimeAssetsPromise = null;
  let registrationReviewAssetsPromise = null;
  let polityAssetsPromise = null;

  function escapeHtml(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function statusClass(statusCode) {
    if (statusCode === "ready") return "is-ready";
    if (statusCode === "partial") return "is-partial";
    return "is-future";
  }

  function domainHtml(key) {
    const domain = DOMAINS[key];
    if (!domain) return "";
    if (key === "dashboard") return '<div id="atlasDashboardMount" class="atlas-dashboard-mount"></div>';
    if (key === "registration") return '<div id="atlasRegistrationReviewMount" class="atlas-registration-review-mount"></div>';
    if (key === "spacetime") return '<div id="personSpacetimeMount" class="person-spacetime-mount"></div>';
    if (key === "polities") return '<div class="atlas-polity-composite-shell"><div id="atlasPolityMount" class="atlas-polity-review-mount"></div><div id="atlasPolityReviewMount" class="atlas-polity-review-mount atlas-polity-review-section"></div></div>';
    return `<div class="authority-shell-head card">
      <div><p class="eyebrow">${escapeHtml(domain.eyebrow)}</p><h2>${escapeHtml(domain.label)}</h2><p>${escapeHtml(domain.summary)}</p></div>
      <span class="authority-status ${statusClass(domain.status_code)}">${escapeHtml(domain.status_label)}</span>
    </div>
    <section class="authority-state-grid">
      <article class="card"><small>현재 제공</small><h3>현재 제공</h3><p>${escapeHtml(domain.available)}</p></article>
      <article class="card"><small>아직 기준 기능 아님</small><h3>아직 없는 기능</h3><p>${escapeHtml(domain.missing)}</p></article>
      <article class="card"><small>구조 원칙</small><h3>구조 원칙</h3><p>${escapeHtml(domain.principle)}</p></article>
    </section>`;
  }

  function appendStylesheetOnce(href) {
    if (document.querySelector(`link[data-atlas-asset="${href}"]`)) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    link.dataset.atlasAsset = href;
    document.head.append(link);
  }

  /* VIS2-11 is shared by two lazily loaded domains. A previously loaded
   * finishing sheet must move after whichever domain loads its base CSS last.
   * Moving this existing <link> leaves content, data and layout untouched.
   */
  function appendVis211FinishLast(href) {
    const existing = document.querySelector(`link[data-atlas-asset="${href}"]`);
    if (existing) {
      document.head.append(existing);
      return;
    }
    appendStylesheetOnce(href);
  }

  function loadScriptOnce(src, ready) {
    if (typeof ready === "function" && ready()) return Promise.resolve();
    const existing = document.querySelector(`script[data-atlas-asset="${src}"]`);
    if (existing) return new Promise((resolve, reject) => {
      if (typeof ready === "function" && ready()) return resolve();
      existing.addEventListener("load", resolve, { once: true });
      existing.addEventListener("error", reject, { once: true });
    });
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = src;
      script.dataset.atlasAsset = src;
      script.addEventListener("load", resolve, { once: true });
      script.addEventListener("error", () => reject(new Error(`ATLAS_ASSET_LOAD_FAILED: ${src}`)), { once: true });
      document.body.append(script);
    });
  }

  function ensureSpacetimeModel() {
    if (window.ATLAS_PERSON_SPACETIME_MODEL) return Promise.resolve(window.ATLAS_PERSON_SPACETIME_MODEL);
    if (spacetimeModelPromise) return spacetimeModelPromise;
    spacetimeModelPromise = loadScriptOnce("./atlas-person-spacetime-model.js?v=20260903-south-asia-r3", () => Boolean(window.ATLAS_PERSON_SPACETIME_MODEL))
      .then(() => window.ATLAS_PERSON_SPACETIME_MODEL)
      .catch((error) => {
        spacetimeModelPromise = null;
        throw error;
      });
    return spacetimeModelPromise;
  }

  function ensureDashboardAssets() {
    if (window.ATLAS_DASHBOARD) return Promise.resolve(window.ATLAS_DASHBOARD);
    if (dashboardAssetsPromise) return dashboardAssetsPromise;
    appendStylesheetOnce("./atlas-dashboard.css?v=20261001-canonical-nontimeline-v1&ui=20261120-readable-matrices-v1");
    appendStylesheetOnce("./atlas-dashboard-monumental-v11.css?v=20261010-vis3-05t-d-kpi-caption-v1&editorial=20261221-qa2&color=20261224-v1&distribution=20261226-v1");
    appendVis211FinishLast("./atlas-vis2-11-polity-dashboard-archive.css?v=20261009-vis2-11-v1&editorial=20261216-v3");
    dashboardAssetsPromise = ensureSpacetimeModel()
      .then(() => loadScriptOnce("./atlas-dashboard-model.js?v=20261001-canonical-nontimeline-v1", () => Boolean(window.ATLAS_DASHBOARD_MODEL)))
      .then(() => loadScriptOnce("./atlas-dashboard.js?v=20261001-canonical-nontimeline-v1&ui=20261120-readable-matrices-v1&editorial=20261221-qa1", () => Boolean(window.ATLAS_DASHBOARD)))
      .then(() => window.ATLAS_DASHBOARD)
      .catch((error) => {
        dashboardAssetsPromise = null;
        throw error;
      });
    return dashboardAssetsPromise;
  }

  function activateDashboard() {
    const mount = document.getElementById("atlasDashboardMount");
    if (!mount) return;
    mount.innerHTML = '<section class="card" style="padding:24px"><strong>대시보드 모듈 준비 중</strong></section>';
    ensureDashboardAssets().then((dashboard) => {
      if (currentDomain === "dashboard") dashboard?.mount?.(mount);
    }).catch((error) => {
      console.error(error);
      const currentMount = document.getElementById("atlasDashboardMount");
      if (currentDomain === "dashboard" && currentMount) {
        currentMount.innerHTML = `<section class="card" style="padding:24px"><strong>대시보드를 불러오지 못했습니다.</strong><p>${escapeHtml(error?.message || error)}</p></section>`;
      }
    });
  }

  function ensureSpacetimeAssets() {
    if (window.ATLAS_PERSON_SPACETIME_VIEW) return Promise.resolve(window.ATLAS_PERSON_SPACETIME_VIEW);
    if (spacetimeAssetsPromise) return spacetimeAssetsPromise;
    appendStylesheetOnce("./atlas-person-spacetime-view.css?v=20260923-runtime-ownership-v1&ui06b=roundtrip-v1&read=20261120-hierarchy-v1");
    appendStylesheetOnce("./atlas-person-spacetime-monumental-canvas.css?v=20261008-spacetime-l1-chronograph-v1&ui=20261119-ui03a-readability-v1&names=20261120-ui03-readable-person-label-v1&read=20261120-hierarchy-v1&ui03p2=20261120-header-empty-v1&ui03p3=20261120-place-header-clusters-v1&association=20261120-selected-connector-v1&homeband=20261121-centered-rail-origin-v1&inspector=20261121-activity-focus-v1&editorial=20261217-v11&joint=20261226-v1&searchfold=20261226-v1");
    appendStylesheetOnce("./atlas-person-spacetime-instrument-tools.css?v=20261008-spacetime-l2-instrument-finish-v1&ui=20261119-ui03a-readability-v1&region=20261119-ui06a-v1&nav=20261119-person-spacetime-crosslink-v1&year=20261120-ui06a-direct-year-v1&ui06b=roundtrip-v1&activity=20261120-moment-return-v1&polity=20261120-ui06a-id-filter-v1&ui06bmobile=20261120-touch-return-v1&read=20261120-hierarchy-v1&overflow=20261121-dense-fullnames-v1&overflowfocus=20261121-identity-v1&editorial=20261217-v10");
    appendStylesheetOnce("./atlas-person-spacetime-mobile-v8.css?v=20261007-spacetime-m4-mobile-material-v1&ui=20261119-ui03a-readability-v1&ui06b=roundtrip-v1&names=20261120-ui03-readable-person-label-v1&ui03p2=20261120-header-empty-v1&editorial=20261217-v10&canvasFirst=20261225-v1&regionJump=20261225-v2&reading=20261225-v3&captionCollision=20261225-v4&polityCoverage=20261225-v5&polityInChart=20261225-v8&joint=20261226-v1&coherence=20261226-v2&focusGesture=20261227-v1&emptyCamera=20261227-v2");
    appendStylesheetOnce("./atlas-person-spacetime-compare-crosslink.css?v=20261120-ui07-spacetime-v1&ui07touch=20261120-44px-v1");
    spacetimeAssetsPromise = ensureSpacetimeModel()
      .then(() => loadScriptOnce("./atlas-person-spacetime-view.js?v=20261119-meanwhile-all-activities-v1&region=20261119-ui06a-v1&fix=meanwhile-panel-only-v1&ui=20261119-person-crosslink-v1&year=20261120-ui06a-direct-year-v1&ui06b=roundtrip-v1&activity=20261120-moment-return-v1&history=20261120-v1&ui07=20261120-cross-compare-v1&polity=20261120-ui06a-id-filter-v1&names=20261120-ui03-readable-person-label-v1&read=20261120-hierarchy-v1&ui03p2=20261120-header-empty-v1&ui03p3=20261120-place-header-clusters-v1&association=20261120-selected-connector-v1&homeband=20261121-centered-rail-origin-v1&canvasfocus=20261121-a11y-v1&virtualfocus=20261121-uncertainty-v1&associationfix=20261121-domband-v1&guard=20261121-valid-ordinal-v1&dense=20261121-historical-tick-year-v1&overflow=20261121-dense-fullnames-v1&edge=20261121-visible-rail-v1&overflowfocus=20261121-identity-v1&canvasFirst=20261225-v1&regionJump=20261225-v2&reading=20261225-v3&captionCollision=20261225-v4&polityCoverage=20261225-v5&polityInChart=20261225-v8&homecenter=20261226-v1&joint=20261226-v1&searchfold=20261226-v1&coherence=20261226-v2&focusGesture=20261227-v1&denseRecovery=20261226-v1&fragmentation=20261227-v1&emptyCamera=20261227-v2", () => Boolean(window.ATLAS_PERSON_SPACETIME_VIEW)))
      .then(() => window.ATLAS_PERSON_SPACETIME_VIEW)
      .catch((error) => {
        spacetimeAssetsPromise = null;
        throw error;
      });
    return spacetimeAssetsPromise;
  }

  function activateSpacetime({ focusPersonId = null, focusActivityId = null } = {}) {
    const mount = document.getElementById("personSpacetimeMount");
    if (!mount) return;
    mount.innerHTML = '<section class="card" style="padding:24px"><strong>시공간 인물도 모듈 준비 중</strong></section>';
    ensureSpacetimeAssets().then((view) => {
      if (currentDomain !== "spacetime") return;
      const route = parseRoute(window.location.hash);
      const snapshot = history.state?.atlasSpacetimeExplorationV1;
      const explorationState = snapshot?.version === 1 && snapshot.routeHash === route.canonical_hash ? snapshot : null;
      view?.activate?.({ focusPersonId, focusActivityId, explorationState });
    }).catch((error) => {
      console.error(error);
      const currentMount = document.getElementById("personSpacetimeMount");
      if (currentDomain === "spacetime" && currentMount) {
        currentMount.innerHTML = `<section class="card" style="padding:24px"><strong>시공간 인물도 모듈을 불러오지 못했습니다.</strong><p>${escapeHtml(error?.message || error)}</p></section>`;
      }
    });
  }

  function ensureRegistrationReviewAssets() {
    if (window.ATLAS_REGISTRATION_REVIEW) return Promise.resolve(window.ATLAS_REGISTRATION_REVIEW);
    if (registrationReviewAssetsPromise) return registrationReviewAssetsPromise;
    appendStylesheetOnce("./atlas-registration-review.css?v=20261023-registration-only-v1&vis05=readable-mobile-review-v1");
    registrationReviewAssetsPromise = loadScriptOnce("./atlas-registration-review.js?v=20261023-registration-only-v1&vis05=queue-search-feedback-v1&rosterPoll=20261121-cadence-v1&quietTab=20261121-v1", () => Boolean(window.ATLAS_REGISTRATION_REVIEW))
      .then(() => window.ATLAS_REGISTRATION_REVIEW)
      .catch((error) => {
        registrationReviewAssetsPromise = null;
        throw error;
      });
    return registrationReviewAssetsPromise;
  }

  function activateRegistrationReview() {
    const mount = document.getElementById("atlasRegistrationReviewMount");
    if (!mount) return;
    if (!mount.firstElementChild) mount.innerHTML = '<section class="card" style="padding:24px"><strong>등록검토 데이터를 불러오는 중입니다.</strong></section>';
    ensureRegistrationReviewAssets().then((view) => {
      if (currentDomain === "registration") view?.mount?.(mount);
    }).catch((error) => {
      console.error(error);
      const currentMount = document.getElementById("atlasRegistrationReviewMount");
      if (currentDomain === "registration" && currentMount) {
        currentMount.innerHTML = `<section class="card" style="padding:24px"><strong>등록검토 데이터를 불러오지 못했습니다.</strong><p>${escapeHtml(error?.message || error)}</p></section>`;
      }
    });
  }

  function ensurePolityAssets() {
    if (window.ATLAS_POLITY_BROWSER_VIEW && window.ATLAS_POLITY_REVIEW_PANEL) return Promise.resolve(Object.freeze({ browser: window.ATLAS_POLITY_BROWSER_VIEW, review: window.ATLAS_POLITY_REVIEW_PANEL }));
    if (polityAssetsPromise) return polityAssetsPromise;
    appendStylesheetOnce("./atlas-polity-review-workbench.css?v=20261118-polity-direct-sources-v1&ui=20261119-dossier-readability-v1&vis03=polity-search-first-v1&editorial=20261221-qa1");
    appendStylesheetOnce("./atlas-polity-chronograph.css?v=20270101-shared1");
    appendVis211FinishLast("./atlas-vis2-11-polity-dashboard-archive.css?v=20261009-vis2-11-v1&editorial=20261216-v3");
    polityAssetsPromise = loadScriptOnce("./atlas-polity-browser-reader.js?v=20260925-polity-frontier-v3", () => Boolean(window.ATLAS_POLITY_BROWSER_READER))
      .then(() => loadScriptOnce("./atlas-polity-dossier-view.js?v=20261118-polity-direct-sources-v1&polityYear=20261121-valid-historical-year-v1", () => Boolean(window.ATLAS_POLITY_DOSSIER_VIEW)))
      .then(() => loadScriptOnce("./atlas-polity-review-registry.js?v=20261005-polity-registry-v3&rocReview=20261125-v1", () => Boolean(window.ATLAS_POLITY_REVIEW_REGISTRY)))
      .then(() => ensureSpacetimeModel()
        .then(() => loadScriptOnce("./atlas-person-spacetime-space-axis.js?v=20261001-east-asia-v4", () => Boolean(window.ATLAS_PERSON_SPACETIME_SPACE_AXIS)))
        .then(() => loadScriptOnce("./atlas-person-spacetime-spatial-compile.js?v=20260903-taxonomy-r2", () => Boolean(window.ATLAS_PERSON_SPACETIME_SPATIAL_COMPILE)))
        .then(() => loadScriptOnce("./atlas-polity-chronograph-model.js?v=20270101-shared1", () => Boolean(window.ATLAS_POLITY_CHRONOGRAPH_MODEL)))
        .then(() => loadScriptOnce("./atlas-polity-chronograph-view.js?v=20270101-shared1", () => Boolean(window.ATLAS_POLITY_CHRONOGRAPH_VIEW)))
        .catch(error=>console.warn("Polity chronograph unavailable; retaining canonical list.",error)))
      .then(() => loadScriptOnce("./atlas-polity-review-workbench.js?v=20260926-polity-atlas-v1&vis03=polity-search-first-v1&year=20261121-no-zero-v1&editorial=20261218-v12&chronograph=20270101-shared1", () => Boolean(window.ATLAS_POLITY_BROWSER_VIEW)))
      .then(() => loadScriptOnce("./atlas-polity-review-panel.js?v=20260925-polity-frontier-v3", () => Boolean(window.ATLAS_POLITY_REVIEW_PANEL)))
      .then(() => Object.freeze({ browser: window.ATLAS_POLITY_BROWSER_VIEW, review: window.ATLAS_POLITY_REVIEW_PANEL }))
      .catch((error) => {
        polityAssetsPromise = null;
        throw error;
      });
    return polityAssetsPromise;
  }

  function activatePolity(polityId = null) {
    const mount = document.getElementById("atlasPolityMount");
    if (!mount) return;
    const alreadyMounted = Boolean(mount.querySelector(".polity-browser-shell"));
    if (!alreadyMounted) mount.innerHTML = '<section class="card" style="padding:24px"><strong>현재 정치체 데이터를 불러오는 중입니다.</strong></section>';
    ensurePolityAssets().then((views) => {
      if (currentDomain !== "polities") return;
      if (alreadyMounted) {
        if (polityId) views?.browser?.selectPolity?.(polityId,{ updateRoute:false });
        else views?.browser?.clearSelection?.();
      } else {
        views?.browser?.mount?.(mount,{ initialPolityId:polityId || "" });
        const reviewMount = document.getElementById("atlasPolityReviewMount");
        if (reviewMount) views?.review?.mount?.(reviewMount);
      }
    }).catch((error) => {
      console.error(error);
      const currentMount = document.getElementById("atlasPolityMount");
      if (currentDomain === "polities" && currentMount) {
        currentMount.innerHTML = `<section class="card" style="padding:24px"><strong>정치체 데이터를 불러오지 못했습니다.</strong><p>${escapeHtml(error?.message || error)}</p></section>`;
      }
    });
  }

  function setNavigationActive(domain) {
    for (const button of [...desktopButtons, ...mobileButtons]) {
      const active = button.dataset.atlasDomain === domain;
      button.classList.toggle("active", active);
      button.setAttribute("aria-current", active ? "page" : "false");
    }
  }

  function setTopbar(domain) {
    const meta = DOMAINS[domain];
    const eyebrow = topbar.querySelector(".eyebrow");
    const title = topbar.querySelector("h1");
    const subtitle = topbar.querySelector(".subtitle");
    const mobileTitle = document.querySelector(".mobile-appbar-title strong");
    const mobileSubtitle = document.querySelector(".mobile-appbar-title small");
    if (mobileTitle) mobileTitle.textContent = meta?.label || personHeading.title;
    if (mobileSubtitle) mobileSubtitle.textContent = "문명 역사 아틀라스";
    topbar.hidden = domain === "persons";
    if (domain === "persons") {
      if (eyebrow) eyebrow.textContent = personHeading.eyebrow;
      if (title) title.textContent = personHeading.title;
      if (subtitle) {
        subtitle.hidden = false;
        subtitle.textContent = personHeading.subtitle;
      }
      if (connectionStatus) connectionStatus.hidden = false;
      return;
    }
    if (eyebrow) eyebrow.textContent = meta.eyebrow;
    if (title) title.textContent = meta.label;
    if (subtitle) {
      subtitle.hidden = domain === "spacetime";
      subtitle.textContent = meta.summary;
    }
    if (connectionStatus) connectionStatus.hidden = true;
  }

  function parseRoute(hash) {
    return routeModel.parseHash(hash);
  }

  function normalizeHash(hash) {
    return parseRoute(hash).domain;
  }

  function writeHash(hash, { replace = false } = {}) {
    const target = String(hash || "");
    if (!target || window.location.hash === target) {
      lastAppliedHash = window.location.hash;
      return false;
    }
    history[replace ? "replaceState" : "pushState"](null, "", target);
    lastAppliedHash = target;
    return true;
  }

  function validExplorationReturn(route) {
    const saved = history.state?.atlasSpacetimeReturnV1;
    if (route?.domain !== "persons" || route?.entity_type !== "person"
      || route.entity_id !== saved?.personId || typeof saved?.routeHash !== "string") return null;
    const from = parseRoute(saved.routeHash);
    return from.domain === "spacetime" && from.entity_id === route.entity_id
      && from.canonical_hash === saved.routeHash ? saved.routeHash : null;
  }

  function showDomain(domain, { updateHash = false, route = null } = {}) {
    const next = DOMAIN_ORDER.includes(domain) ? domain : "persons";
    const previousDomain = currentDomain;
    const resolvedRoute = route?.domain === next
      ? route
      : Object.freeze({ domain:next, entity_type:null, entity_id:null, canonical_hash:routeModel.domainHash(next) });
    if (previousDomain === "spacetime" && next !== "spacetime" && updateHash) {
      window.ATLAS_PERSON_SPACETIME_VIEW?.persistExplorationState?.();
    }
    if (next === "persons") {
      const persistedReturn = validExplorationReturn(resolvedRoute);
      if (persistedReturn) explorationReturnHash = persistedReturn;
      else if (previousDomain !== "spacetime") explorationReturnHash = null;
    }
    currentDomain = next;
    const isPersons = next === "persons";
    personView.hidden = !isPersons;
    shell.hidden = isPersons;
    if (!isPersons && (previousDomain !== next || !shell.firstElementChild)) shell.innerHTML = domainHtml(next);
    if (next === "dashboard") activateDashboard();
    if (next === "registration") activateRegistrationReview();
    setNavigationActive(next);
    setTopbar(next);

    if (updateHash) writeHash(routeModel.domainHash(next));
    window.dispatchEvent(new CustomEvent("atlas-authority-domain-changed", { detail: { domain: next, route: resolvedRoute } }));

    if (next === "persons") {
      // Each Person history entry owns its own bounded comparison selection.
      window.ATLAS_PERSON_MAIN?.restoreComparisonFromHistory?.();
      if (resolvedRoute.entity_type === "person" && resolvedRoute.entity_id) {
        window.ATLAS_PERSON_MAIN?.openPerson?.(resolvedRoute.entity_id,{ updateRoute:false });
      } else {
        window.ATLAS_PERSON_MAIN?.clearSelection?.({ updateRoute:false });
      }
    }
    if (next === "spacetime") {
      explorationReturnHash = null;
      activateSpacetime({
        focusPersonId:resolvedRoute.entity_type === "person" ? resolvedRoute.entity_id : null,
        focusActivityId:resolvedRoute.activity_id || null
      });
    }
    if (next === "polities") {
      const polityId = resolvedRoute.entity_type === "polity" ? resolvedRoute.entity_id : null;
      activatePolity(polityId);
    }
    if (previousDomain !== next) {
      requestAnimationFrame(() => {
        window.scrollTo({ top: 0, left: 0, behavior: "auto" });
      });
    }
  }

  function showEntity(domain, entityType, entityId, { replace = false } = {}) {
    const target = routeModel.entityHash(domain,entityType,entityId);
    const route = parseRoute(target);
    if (!route.entity_id) return false;
    writeHash(target,{ replace });
    showDomain(route.domain,{ route });
    return true;
  }

  function handleNavigationClick(event) {
    const button = event.target.closest("[data-atlas-domain]");
    if (!button) return;
    showDomain(button.dataset.atlasDomain, { updateHash: true });
    if (button.closest(".mobile-nav")) document.getElementById("mobileMenuClose")?.click();
  }

  function applyLocationRoute() {
    const rawHash = window.location.hash || routeModel.domainHash("persons");
    if (rawHash === lastAppliedHash) return;
    const route = parseRoute(rawHash);
    lastAppliedHash = rawHash;
    if (rawHash !== route.canonical_hash) {
      history.replaceState(null, "", route.canonical_hash);
      lastAppliedHash = route.canonical_hash;
    }
    showDomain(route.domain,{ route });
  }

  document.querySelector(".nav-list")?.addEventListener("click", handleNavigationClick);
  document.querySelector(".mobile-nav")?.addEventListener("click", handleNavigationClick);
  window.addEventListener("atlas-person-open-activity-spacetime", (event) => {
    if (currentDomain !== "persons") return;
    const personId = routeModel.normalizeUuid?.(event?.detail?.personId);
    const activityId = routeModel.normalizeUuid?.(event?.detail?.activityId);
    if (!personId || !activityId || window.ATLAS_PERSON_MAIN?.getSelectedPersonId?.() !== personId) return;
    const target = routeModel.activityHash?.(personId, activityId);
    const route = parseRoute(target);
    if (route.entity_id !== personId || route.activity_id !== activityId) return;
    writeHash(target);
    showDomain("spacetime", { route });
  });
  window.addEventListener("atlas-spacetime-activity-selected", (event) => {
    if (currentDomain !== "spacetime") return;
    const target = routeModel.activityHash?.(event?.detail?.personId, event?.detail?.activityId);
    if (parseRoute(target).activity_id) {
      writeHash(target, { replace:true });
      window.ATLAS_PERSON_SPACETIME_VIEW?.persistExplorationState?.();
    }
  });
  window.addEventListener("atlas-person-open-spacetime", (event) => {
    if (currentDomain !== "persons") return;
    const personId = routeModel.normalizeUuid?.(event?.detail?.personId);
    if (!personId || window.ATLAS_PERSON_MAIN?.getSelectedPersonId?.() !== personId) return;
    showEntity("spacetime", "person", personId);
  });
  window.addEventListener("atlas-spacetime-open-person-record", (event) => {
    if (currentDomain !== "spacetime") return;
    const personId = routeModel.normalizeUuid?.(event?.detail?.personId);
    if (!personId) return;
    const fromRoute = parseRoute(window.location.hash);
    if (fromRoute.domain !== "spacetime") return;
    window.ATLAS_PERSON_SPACETIME_VIEW?.persistExplorationState?.();
    explorationReturnHash = fromRoute.canonical_hash;
    if (showEntity("persons", "person", personId)) {
      const base = history.state && typeof history.state === "object" ? history.state : {};
      history.replaceState({
        ...base,
        atlasSpacetimeReturnV1: { routeHash: fromRoute.canonical_hash, personId }
      }, "", window.location.href);
    }
  });
  window.addEventListener("atlas-spacetime-compare-persons", (event) => {
    if (currentDomain !== "spacetime" || !window.ATLAS_PERSON_MAIN?.openComparison) return;
    const ids = event?.detail?.personIds;
    if (!Array.isArray(ids) || ids.length !== 2) return;
    const [firstPersonId, secondPersonId] = ids.map((id) => routeModel.normalizeUuid?.(id) || null);
    const fromRoute = parseRoute(window.location.hash);
    if (!firstPersonId || !secondPersonId || firstPersonId === secondPersonId
      || fromRoute.domain !== "spacetime" || fromRoute.entity_id !== firstPersonId) return;
    window.ATLAS_PERSON_SPACETIME_VIEW?.persistExplorationState?.();
    explorationReturnHash = fromRoute.canonical_hash;
    if (!showEntity("persons", "person", firstPersonId)) return;
    const base = history.state && typeof history.state === "object" ? history.state : {};
    history.replaceState({ ...base, atlasSpacetimeReturnV1: {
      routeHash: fromRoute.canonical_hash, personId: firstPersonId
    } }, "", window.location.href);
    window.ATLAS_PERSON_MAIN.openComparison([firstPersonId, secondPersonId]);
  });
  window.addEventListener("atlas-person-return-to-exploration", () => {
    if (currentDomain !== "persons" || !explorationReturnHash) return;
    history.back();
  });
  window.addEventListener("atlas-spacetime-person-selected", (event) => {
    if (currentDomain !== "spacetime") return;
    const target = routeModel.entityHash("spacetime", "person", event?.detail?.personId);
    if (parseRoute(target).entity_id) {
      writeHash(target, { replace:true });
      window.ATLAS_PERSON_SPACETIME_VIEW?.persistExplorationState?.();
    }
  });
  window.addEventListener("atlas-spacetime-person-cleared", () => {
    if (currentDomain === "spacetime") {
      writeHash(routeModel.domainHash("spacetime"), { replace:true });
      window.ATLAS_PERSON_SPACETIME_VIEW?.persistExplorationState?.();
    }
  });
  window.addEventListener("atlas-person-selected", (event) => {
    if (currentDomain !== "persons") return;
    explorationReturnHash = null;
    const target = routeModel.entityHash("persons","person",event?.detail?.personId);
    if (parseRoute(target).entity_id) writeHash(target);
  });
  window.addEventListener("atlas-polity-selected", (event) => {
    if (currentDomain !== "polities") return;
    const target = routeModel.entityHash("polities","polity",event?.detail?.polityId);
    if (parseRoute(target).entity_id) writeHash(target);
  });
  window.addEventListener("hashchange", applyLocationRoute);
  window.addEventListener("popstate", applyLocationRoute);

  applyLocationRoute();

  window.ATLAS_MAIN_AUTHORITY_NAV = Object.freeze({
    getDomain: () => currentDomain,
    getRoute: () => parseRoute(window.location.hash),
    getExplorationReturnHash: () => currentDomain === "persons" ? explorationReturnHash : null,
    showDomain: (domain) => showDomain(domain, { updateHash: true }),
    showEntity,
    parseRoute,
    normalizeHash,
    domains: DOMAIN_ORDER.slice()
  });
})();
