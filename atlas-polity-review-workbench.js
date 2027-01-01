(() => {
  "use strict";

  const READER = window.ATLAS_POLITY_BROWSER_READER;
  const DOSSIER = window.ATLAS_POLITY_DOSSIER_VIEW;
  if (!READER?.listPolities || !DOSSIER?.createRenderer) {
    console.warn("ATLAS 기준 정치체 조회er or dossier view is unavailable.");
    return;
  }

  const PAGE_SIZE = 12;
  let activeController = null;

  function escapeHtml(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function normalizeText(value) {
    return String(value || "").normalize("NFKC").trim().toLocaleLowerCase("und").replace(/\s+/gu, " ");
  }

  const dossierRenderer = DOSSIER.createRenderer({ escapeHtml });

  function validHistoricalYear(value) {
    return Number.isSafeInteger(value) && value !== 0;
  }

  function formatYear(value) {
    if (!validHistoricalYear(value)) return "미상";
    return value < 0 ? "기원전 " + Math.abs(value) : String(value);
  }

  function observedSpan(polity) {
    if (!polity || polity.activity_count === 0) return "연결 활동 없음";
    const start = validHistoricalYear(polity.first_activity_year) ? formatYear(polity.first_activity_year) : "시작 미상";
    const end = polity.has_ongoing_activity
      ? "현재"
      : validHistoricalYear(polity.last_activity_year) ? formatYear(polity.last_activity_year) : "종료 미상";
    return start + "–" + end;
  }

  function activitySpan(activity) {
    const start = validHistoricalYear(activity?.activity_start) ? formatYear(activity.activity_start) : "시작 미상";
    const end = activity?.chronology_status === "ongoing"
      ? "현재"
      : validHistoricalYear(activity?.activity_end) ? formatYear(activity.activity_end) : "종료 미상";
    return start + "–" + end;
  }

  function activityHtml(activity) {
    const designation = activity.polity_designation_name_ko || activity.polity_designation_name_en || "";
    const semantics = [
      designation,
      activity.relation_code,
      activity.role_name || activity.role_code,
      activity.period_basis
    ].filter(Boolean).join(" · ");
    return '<li><strong>' + escapeHtml(activity.person_display_name || activity.person_name_ko || activity.person_name_en || activity.person_id) +
      '</strong><span>' + escapeHtml(activitySpan(activity)) + (semantics ? " · " + escapeHtml(semantics) : "") + '</span></li>';
  }

  function aliasesHtml(polity) {
    const seen = new Set();
    const names = [];
    for (const row of polity.names || []) {
      const label = String(row?.name || "").trim();
      if (!label) continue;
      const key = normalizeText(label);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      names.push(label);
    }
    if (!names.length) return "";
    return '<div class="polity-browser-aliases"><small>등록 명칭</small><span>' +
      names.map((name) => escapeHtml(name)).join(" · ") + '</span></div>';
  }

  function politySearchText(polity) {
    return normalizeText([
      polity.display_name,
      polity.canonical_name_en,
      polity.preferred_name_ko,
      polity.canonical_key,
      polity.polity_type,
      polity.historicity,
      ...(polity.names || []).map((row) => row?.name),
      ...(polity.activities || []).flatMap((activity) => [
        activity.person_display_name,
        activity.person_name_en,
        activity.person_name_ko,
        activity.polity_designation_name_en,
        activity.polity_designation_name_ko,
        activity.relation_code,
        activity.role_name,
        activity.role_code,
        activity.period_basis
      ])
    ].filter(Boolean).join(" "));
  }

  function detailHtml(state) {
    if (state?.status === "ready") {
      const polity = state.polity;
      return dossierRenderer.dossierHtml(polity);
    }
    if (state?.status === "error") return '<p role="status">상세 활동을 불러오지 못했습니다.</p><button type="button" data-polity-detail-retry="' + escapeHtml(state.id) + '">상세 다시 불러오기</button>';
    return '<p role="status">' + (state?.status === "loading" ? "상세 활동을 불러오는 중입니다." : "상세 활동은 펼치면 불러옵니다.") + '</p>';
  }

  function polityCardHtml(polity, selectedPolityId = "", detailState = null) {
    const ko = polity.preferred_name_ko || polity.display_name || polity.canonical_name_en || polity.id;
    const en = polity.canonical_name_en || "";
    const activityCount = Number(polity.activity_count || 0);
    const personCount = Number(polity.person_count || 0);
    const unresolved = Number(polity.unresolved_activity_count || 0);
    const activities = (polity.activities || []).map(activityHtml).join("");

    return '<details class="polity-browser-card card" data-polity-id="' + escapeHtml(polity.id) + '"' + (String(polity.id).toLowerCase() === selectedPolityId ? ' open' : '') + '>' +
      '<summary>' +
        '<div class="polity-browser-title"><strong>' + escapeHtml(ko) + '</strong>' +
          (en && normalizeText(en) !== normalizeText(ko) ? '<span>' + escapeHtml(en) + '</span>' : "") +
          '<code>' + escapeHtml(polity.id) + '</code></div>' +
        '<div class="polity-browser-card-stats">' +
          '<span><b>' + activityCount + '</b> 활동</span>' +
          '<span><b>' + personCount + '</b> 인물</span>' +
          '<span class="polity-browser-observed"><small>관측 활동 범위</small><b>' + escapeHtml(observedSpan(polity)) + '</b></span>' +
          (polity.has_ongoing_activity ? '<span>현재 활동 포함</span>' : "") +
          (unresolved ? '<span><b>' + unresolved + '</b> 연대 미해결</span>' : "") +
        '</div>' +
      '</summary>' +
      '<div class="polity-browser-detail">' + detailHtml(detailState) + '</div>' +
    '</details>';
  }

  function summaryHtml(summary) {
    const value = (key) => summary && Number.isFinite(Number(summary[key])) ? Number(summary[key]).toLocaleString("ko-KR") : "—";
    return '<div class="polity-browser-kpis">' +
      '<div><small>현재 정치체</small><strong>' + value("total_polities") + '</strong></div>' +
      '<div><small>인물 연결</small><strong>' + value("linked_polities") + '</strong></div>' +
      '<div><small>연결 없음</small><strong>' + value("orphan_polities") + '</strong></div>' +
      '<div><small>인물–정치체 활동 연결</small><strong>' + value("activity_count") + '</strong></div>' +
      '<div><small>고유 연결 인물</small><strong>' + value("unique_linked_persons") + '</strong></div>' +
      '<div><small>현재 활동 정치체</small><strong>' + value("ongoing_polities") + '</strong></div>' +
    '</div>';
  }

  function filterRows(polities, filter, needle) {
    return (polities || []).filter((polity) => {
      if (filter === "linked" && Number(polity.activity_count || 0) === 0) return false;
      if (filter === "orphan" && Number(polity.activity_count || 0) !== 0) return false;
      if (filter === "ongoing" && polity.has_ongoing_activity !== true) return false;
      return !needle || politySearchText(polity).includes(needle);
    });
  }

  function mount(root, { initialPolityId = "" } = {}) {
    if (!root) return null;

    let live = { status: "loading", source: null, summary: null, polities: [], error: null };
    let filter = "all";
    let collectionKey = "";
    let collectionNotice = "";
    let visibleLimit = PAGE_SIZE;
    let chartActive = false;
    let selectedPolityId = String(initialPolityId || "").trim().toLowerCase();
    // Revealing a route target may clear filters once; refresh is not navigation.
    let pendingSelectionReveal = Boolean(selectedPolityId);
    // A route target may expand the list, but a later user filter/search must
    // restore pagination rather than re-expanding to that old target.
    let keepSelectedInPage = Boolean(selectedPolityId);
    const openPolityIds = new Set(selectedPolityId ? [selectedPolityId] : []);
    const details = new Map();
    let generation = 0;

    root.innerHTML = '<section class="polity-browser-shell">' +
      '<header class="polity-browser-summary card">' +
        '<div><p class="eyebrow">정치체 기준 목록</p><h2>정치체</h2>' +
        '<p>현재 등록된 정치체를 이름·별칭·연결 인물로 검색하고 역사권별로 탐색할 수 있습니다. 정치체를 펼치면 연결 활동과 근거를 확인할 수 있습니다.</p></div>' +
        '<button type="button" class="btn" data-polity-refresh>현재 데이터 새로고침</button>' +
      '</header>' +
      '<section class="polity-browser-controls card">' +
        '<input type="search" data-polity-search placeholder="정치체명·별칭·인물·역할 검색" />' +
        '<div class="polity-browser-filters">' +
          '<button type="button" class="is-active" data-polity-filter="all">전체</button>' +
          '<button type="button" data-polity-filter="linked">인물 연결</button>' +
          '<button type="button" data-polity-filter="orphan">연결 없음</button>' +
          '<button type="button" data-polity-filter="ongoing">현재 활동 포함</button>' +
        '</div>' +
        '<label>역사권 탐색 <select data-polity-collection aria-label="역사권 탐색"><option value="">전체 정치체</option></select></label>' +
        '<p data-polity-collection-note></p>' +
        '<span data-polity-count></span>' +
      '</section>' +
      '<section class="polity-browser-dataset card" aria-live="polite">' +
        '<div class="polity-browser-dataset-head"><div><small>현재 정치체 원본</small><strong data-polity-source>불러오는 중</strong></div><span data-polity-status>조회 중</span></div>' +
        '<div data-polity-kpis>' + summaryHtml(null) + '</div>' +
      '</section>' +
      '<div data-polity-chronograph hidden></div>' +
      '<div class="polity-browser-list" data-current-polity-list></div>' +
      '<button type="button" class="btn polity-browser-more" data-polity-load-more hidden>더 보기</button>' +
    '</section>';

    const list = root.querySelector("[data-current-polity-list]");
    const search = root.querySelector("[data-polity-search]");
    const count = root.querySelector("[data-polity-count]");
    const status = root.querySelector("[data-polity-status]");
    const source = root.querySelector("[data-polity-source]");
    const kpis = root.querySelector("[data-polity-kpis]");
    const more = root.querySelector("[data-polity-load-more]");
    const collectionControl = root.querySelector("[data-polity-collection]");
    const collectionNote = root.querySelector("[data-polity-collection-note]");

    const chronograph = window.ATLAS_POLITY_CHRONOGRAPH_VIEW?.mount?.(root.querySelector("[data-polity-chronograph]"), {onSelect: id => selectPolity(id,{scroll:false}), onReady: () => render()});

    function render() {
      const needle = normalizeText(search?.value || "");
      const collections = live.navigation_collections || [];
      const collection = collections.find(row => row.key === collectionKey);
      const members = collection ? new Set(collection.polity_ids) : null;
      const matched = filterRows(members ? live.polities.filter(row => members.has(String(row.id).toLowerCase())) : live.polities, filter, needle);
      if (collectionControl) {
        collectionControl.innerHTML = '<option value="">전체 정치체</option>' + collections.map(row => '<option value="' + escapeHtml(row.key) + '">' + escapeHtml(row.label) + '</option>').join("");
        collectionControl.value = collectionKey;
      }
      if (collectionNote) collectionNote.innerHTML = collection ? escapeHtml(collection.description) +
        (collection.evidence ? ' <a href="' + escapeHtml(collection.evidence.url) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(collection.evidence.label) + '</a>' : '') : escapeHtml(collectionNotice);
      const chart = chronograph?.update(live.polities, matched.map(p=>String(p.id).toLowerCase()), selectedPolityId, live.status === "ready");
      if(chart?.active&&!chartActive)visibleLimit=PAGE_SIZE;
      chartActive=Boolean(chart?.active);
      const displayRows = chartActive && !needle ? matched.filter(p=>{const id=String(p.id).toLowerCase();return !chart.placed.has(id)||chart.unresolved.has(id)||id===selectedPolityId||openPolityIds.has(id);}).sort((a,b)=>Number(String(b.id).toLowerCase()===selectedPolityId)-Number(String(a.id).toLowerCase()===selectedPolityId)) : matched;
      if (selectedPolityId && keepSelectedInPage) {
        const selectedIndex = displayRows.findIndex((polity) => String(polity?.id || "").toLowerCase() === selectedPolityId);
        if (selectedIndex >= visibleLimit) visibleLimit = selectedIndex + 1;
      }
      const shown = displayRows.slice(0, visibleLimit);

      if (live.status === "loading") {
        list.innerHTML = '<section class="card polity-browser-state"><strong>현재 정치체 데이터를 불러오는 중입니다.</strong></section>';
      } else if (live.status === "error") {
        list.innerHTML = '<section class="card polity-browser-state is-error"><strong>정치체 데이터를 읽지 못했습니다.</strong><p>' + escapeHtml(live.error?.message || live.error || "알 수 없는 오류") + '</p></section>';
      } else if (chart?.active && !displayRows.length && matched.length) {
        list.innerHTML = '<p class="polity-browser-state">연대표에서 정치체를 선택하면 상세 정보가 표시됩니다.</p>';
      } else if (!matched.length) {
        list.innerHTML = '<section class="card polity-browser-state"><strong>조건에 맞는 현재 정치체가 없습니다.</strong></section>';
      } else {
        list.innerHTML = shown.map((polity) => polityCardHtml(polity, openPolityIds.has(String(polity.id).toLowerCase()) ? String(polity.id).toLowerCase() : "", details.get(String(polity.id).toLowerCase()))).join("");
      }

      if (kpis) kpis.innerHTML = summaryHtml(live.summary);
      if (count) count.textContent = live.status === "ready" ? (chart?.active ? "검색 결과 "+matched.length.toLocaleString("ko-KR")+" · 아래 상세/미확정 "+shown.length.toLocaleString("ko-KR") : "표시 " + shown.length.toLocaleString("ko-KR") + " / 검색 결과 " + matched.length.toLocaleString("ko-KR")) : "";
      if (status) {
        status.textContent = live.status === "ready" ? "현재 DB 기준" : live.status === "error" ? "조회 실패" : "조회 중";
        status.classList.toggle("is-error", live.status === "error");
      }
      if (source) source.textContent = live.status === "ready" ? (live.source || "기준 정치체 조회") : "불러오는 중";
      if (more) {
        more.hidden = live.status !== "ready" || shown.length >= displayRows.length;
        more.textContent = more.hidden ? "더 보기" : "더 보기 (" + (displayRows.length - shown.length).toLocaleString("ko-KR") + "개 남음)";
      }
      // A refreshed list may preserve open state for a previously hidden card.
      // Read only the details actually mounted and expanded on this page.
      if (live.status === "ready") {
        for (const card of root.querySelectorAll("details[data-polity-id]")) {
          if (card.open) void ensureDetail(card.dataset.polityId);
        }
      }
    }

    function syncOpenCards() {
      for (const card of root.querySelectorAll("[data-polity-id]")) {
        const id = String(card.dataset.polityId || "").trim().toLowerCase();
        if (card.open) openPolityIds.add(id);
        else openPolityIds.delete(id);
      }
    }

    function renderDetail(id) {
      const card = [...root.querySelectorAll("details[data-polity-id]")].find(row => String(row.dataset.polityId || "").toLowerCase() === id);
      const body = card?.querySelector(".polity-browser-detail");
      if (!body) return; // A filtered-out dossier keeps its cached state until shown again.
      const focused = card.ownerDocument?.activeElement;
      const restoreFocus = focused && body.contains(focused);
      body.innerHTML = detailHtml(details.get(id));
      // Retry replaces its button. Keep keyboard navigation at this disclosure,
      // but never move focus that the user has placed elsewhere while waiting.
      if (restoreFocus) card.querySelector("summary")?.focus({ preventScroll: true });
    }

    async function ensureDetail(polityId, { retry = false } = {}) {
      const id = String(polityId || "").trim().toLowerCase();
      if (live.status !== "ready" || !openPolityIds.has(id) || !live.polities.some(p => String(p.id).toLowerCase() === id)) return;
      // Refresh must not fetch every identity the user ever expanded if the
      // current search/collection hides it. Reappearing open cards are picked
      // up by render() and fetched once when actually visible.
      const visibleCard = [...root.querySelectorAll("details[data-polity-id]")].find(row => String(row.dataset.polityId || "").toLowerCase() === id);
      if (!visibleCard?.open) return;
      const existing = details.get(id);
      if (existing && !(retry && existing.status === "error")) return;
      const currentGeneration = generation;
      const state = { status: "loading", id };
      details.set(id, state);
      renderDetail(id);
      try {
        if (typeof READER.readPolity !== "function") throw new Error("POLITY_DETAIL_READER_UNAVAILABLE");
        const payload = await READER.readPolity(id);
        if (currentGeneration !== generation || details.get(id) !== state) return;
        if (String(payload?.polity?.id || "").toLowerCase() !== id) throw new Error("POLITY_DETAIL_ID_MISMATCH");
        details.set(id, { status: "ready", polity: payload.polity });
      } catch (error) {
        if (currentGeneration !== generation || details.get(id) !== state) return;
        details.set(id, { status: "error", id });
      }
      // Update only this body: preserve native disclosure/focus and sibling DOM.
      renderDetail(id);
    }

    function revealSelected({ scroll = true } = {}) {
      if (!selectedPolityId || live.status !== "ready") return false;
      const index = live.polities.findIndex((polity) => String(polity?.id || "").toLowerCase() === selectedPolityId);
      if (index < 0) return false;
      pendingSelectionReveal = false;
      filter = "all";
      collectionKey = "";
      collectionNotice = "";
      if (search) search.value = "";
      root.querySelectorAll("[data-polity-filter]").forEach((button) => {
        button.classList.toggle("is-active", button.dataset.polityFilter === "all");
      });
      visibleLimit = chartActive ? PAGE_SIZE : Math.max(PAGE_SIZE,index + 1);
      render();
      const card = [...root.querySelectorAll("[data-polity-id]")].find((row) => String(row.dataset.polityId || "").toLowerCase() === selectedPolityId);
      if (card) {
        card.open = true;
        if (scroll) card.scrollIntoView?.({ block:"center", behavior:"smooth" });
      }
      return Boolean(card);
    }

    function selectPolity(polityId, { updateRoute = true, scroll = true } = {}) {
      const id = String(polityId || "").trim().toLowerCase();
      if (!id) return false;
      selectedPolityId = id;
      keepSelectedInPage = true;
      pendingSelectionReveal = true;
      openPolityIds.add(id);
      const revealed = revealSelected({ scroll });
      ensureDetail(id);
      if (updateRoute) {
        window.dispatchEvent(new CustomEvent("atlas-polity-selected", { detail:{ polityId:id } }));
      }
      return live.status === "loading" ? true : revealed;
    }

    function clearSelection() {
      if (!selectedPolityId) return false;
      selectedPolityId = "";
      keepSelectedInPage = false;
      pendingSelectionReveal = false;
      openPolityIds.clear();
      render();
      return true;
    }

    async function refresh() {
      syncOpenCards();
      const currentGeneration = ++generation;
      details.clear();
      live = { status: "loading", source: null, summary: null, polities: [], error: null };
      visibleLimit = PAGE_SIZE;
      render();
      try {
        const [payload] = await Promise.all([READER.listPolities(),chronograph?.refresh?.({force:currentGeneration>1})]);
        if (currentGeneration !== generation) return;
        live = {
          status: "ready",
          source: payload.source || null,
          summary: payload.summary || null,
          navigation_collections: Array.isArray(payload.navigation_collections) ? payload.navigation_collections : [],
          polities: Array.isArray(payload.polities) ? payload.polities.slice() : [],
          error: null
        };
        if (collectionKey && !live.navigation_collections.some(row => row.key === collectionKey)) {
          collectionKey = ""; collectionNotice = "선택한 탐색 범위가 현재 목록에 없어 전체 정치체로 돌아왔습니다.";
        }
      } catch (error) {
        if (currentGeneration !== generation) return;
        live = { status: "error", source: null, summary: null, polities: [], error };
      }
      render();
      if (pendingSelectionReveal) revealSelected({ scroll:false });
      for (const id of openPolityIds) ensureDetail(id);
    }

    root.addEventListener("toggle", (event) => {
      const card = event.target;
      if (!card?.matches?.("details[data-polity-id]")) return;
      const id = String(card.dataset.polityId || "").trim().toLowerCase();
      if (card.open) {
        openPolityIds.add(id);
        ensureDetail(id);
      } else openPolityIds.delete(id);
    }, true);

    root.addEventListener("change", (event) => {
      if (!event.target.matches("[data-polity-collection]")) return;
      const key = String(collectionControl?.value || "");
      if (key && !(live.navigation_collections || []).some(row => row.key === key)) return;
      pendingSelectionReveal = false;
      syncOpenCards(); collectionKey = key; collectionNotice = ""; selectedPolityId = ""; keepSelectedInPage = false; visibleLimit = PAGE_SIZE; render();
    });

    root.addEventListener("input", (event) => {
      if (!event.target.matches("[data-polity-search]")) return;
      pendingSelectionReveal = false;
      keepSelectedInPage = false;
      visibleLimit = PAGE_SIZE;
      syncOpenCards();
      render();
    });

    root.addEventListener("click", (event) => {
      const retryButton = event.target.closest("[data-polity-detail-retry]");
      if (retryButton) {
        ensureDetail(retryButton.dataset.polityDetailRetry, { retry: true });
        return;
      }
      const personButton = event.target.closest("[data-polity-person-id]");
      if (personButton) {
        const personId = String(personButton.dataset.polityPersonId || "").trim().toLowerCase();
        if (personId) window.ATLAS_MAIN_AUTHORITY_NAV?.showEntity?.("persons","person",personId);
        return;
      }

      const summary = event.target.closest("summary");
      const summaryCard = summary?.closest?.("[data-polity-id]");
      if (summaryCard && !summaryCard.open) {
        const id = String(summaryCard.dataset.polityId || "").trim().toLowerCase();
        if (id) {
          selectedPolityId = id;
          keepSelectedInPage = true;
          window.dispatchEvent(new CustomEvent("atlas-polity-selected", { detail:{ polityId:id } }));
        }
      }

      const refreshButton = event.target.closest("[data-polity-refresh]");
      if (refreshButton) {
        refresh();
        return;
      }

      const filterButton = event.target.closest("[data-polity-filter]");
      if (filterButton) {
        pendingSelectionReveal = false;
        keepSelectedInPage = false;
        syncOpenCards();
        filter = filterButton.dataset.polityFilter || "all";
        visibleLimit = PAGE_SIZE;
        root.querySelectorAll("[data-polity-filter]").forEach((button) => button.classList.toggle("is-active", button === filterButton));
        render();
        return;
      }

      if (event.target.closest("[data-polity-load-more]")) {
        syncOpenCards();
        visibleLimit += PAGE_SIZE;
        render();
      }
    });

    const controller = Object.freeze({ selectPolity, clearSelection, refresh });
    activeController = controller;
    render();
    refresh();
    return controller;
  }

  function selectPolity(polityId, options) {
    return activeController?.selectPolity?.(polityId, options) || false;
  }

  function clearSelection() {
    return activeController?.clearSelection?.() || false;
  }

  window.ATLAS_POLITY_BROWSER_VIEW = Object.freeze({ mount, selectPolity, clearSelection });
})();
