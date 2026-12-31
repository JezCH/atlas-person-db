(() => {
  "use strict";

  const store = window.ATLAS_CLIENT_DATA_STORE;
  const model = window.ATLAS_DASHBOARD_MODEL;
  if (!store || !model) {
    console.error("ATLAS dashboard requires shared data store and dashboard model");
    return;
  }

  const domainRegistry = window.ATLAS_PERSON_DOMAIN_REGISTRY;
  if (!domainRegistry) {
    console.error("ATLAS dashboard requires Person domain registry");
    return;
  }

  let mountedRoot = null;
  let requestSerial = 0;

  function escapeHtml(value) {
    return String(value ?? "")
      .replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;")
      .replaceAll('"',"&quot;").replaceAll("'","&#039;");
  }

  function value(value) { return value == null ? "—" : Number(value).toLocaleString("ko-KR"); }
  function pct(value) { return value == null ? "—" : `${Number(value).toFixed(Number(value) % 1 ? 1 : 0)}%`; }

  function progressRow(label, row, detail) {
    const known = row?.done != null && row?.total != null && row?.percentage != null;
    return `<article class="dashboard-progress-row">
      <div class="dashboard-progress-copy"><div><strong>${escapeHtml(label)}</strong><span>${escapeHtml(detail || "")}</span></div>
        <b>${known ? `${value(row.done)} / ${value(row.total)}` : "원본 확인 실패"}</b></div>
      <div class="dashboard-progress-track" aria-label="${escapeHtml(label)} 진행률" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${known ? row.percentage : 0}">
        <span style="width:${known ? row.percentage : 0}%"></span>
      </div>
      <div class="dashboard-progress-meta"><span>${known ? pct(row.percentage) : "—"}</span><span>잔여 ${known ? value(row.remaining) : "—"}</span></div>
    </article>`;
  }

  function namuwikiProgressRow(row) {
    const known = row?.done != null && row?.total != null && row?.percentage != null;
    const total = known ? Number(row.total || 0) : 0;
    const segmentPercent = (count) => total > 0
      ? Math.max(0, Math.min(100, (Number(count || 0) / total) * 100))
      : 0;
    const segments = [
      { key:"linked", label:"연결 완료", count:row?.linked, description:"독립 인물 문서를 확인해 나무위키 링크까지 연결 완료" },
      { key:"no_exact_document", label:"독립 문서 없음", count:row?.no_exact_document, description:"검색·교차검토 후 안전하게 연결할 독립 인물 문서를 확인하지 못함" },
      { key:"related_or_derivative_only", label:"관련·파생 문서만 확인", count:row?.related_or_derivative_only, description:"다른 역사·정치체·게임 등 관련 문서에서는 인물이 확인되지만 독립 인물 문서는 없음" },
      { key:"exact_target_url_pending", label:"문서 확인 · URL 미확정", count:row?.exact_target_url_pending, description:"독립 인물 문서는 확인했지만 정확한 canonical URL을 아직 고정하지 못함" },
      { key:"exact_target_url_verified", label:"문서·URL 확인 · 연결 대기", count:row?.exact_target_url_verified, description:"독립 문서와 URL은 검증됐지만 Production 링크 반영 전" },
      { key:"reviewed_reason_unrecorded", label:"사유 미기록", count:row?.reviewed_reason_unrecorded, description:"검토 완료 상태지만 미연결 세부 사유가 아직 원장에 기록되지 않음" },
      { key:"legacy_unverified", label:"기존 없음값 · 재검증", count:row?.legacy_unverified, description:"기존 not_found 값이지만 최신 검토 상태로 정규화되지 않아 재검증이 필요함" },
      { key:"no_decision", label:"미검토 · 결정 없음", count:row?.no_decision, description:"아직 나무위키 문서 존재 여부에 대한 검토 결론이 없음" }
    ];
    const track = known
      ? segments.filter((segment) => Number(segment.count || 0) > 0).map((segment) => {
          const ratio = segmentPercent(segment.count);
          return `<span class="dashboard-namuwiki-segment" data-namuwiki-segment="${escapeHtml(segment.key)}" style="width:${ratio.toFixed(4)}%" title="${escapeHtml(`${segment.label}: ${value(segment.count)}명 · ${pct(ratio)}`)}" aria-hidden="true"></span>`;
        }).join("")
      : "";
    const legend = segments.map((segment) => {
      const ratio = known ? segmentPercent(segment.count) : null;
      const empty = known && Number(segment.count || 0) === 0;
      return `<span class="dashboard-namuwiki-legend-item" data-namuwiki-segment="${escapeHtml(segment.key)}" data-empty="${empty ? "true" : "false"}" title="${escapeHtml(segment.description)}">
        <i aria-hidden="true"></i>
        <span>${escapeHtml(segment.label)}</span>
        <b>${known ? value(segment.count) : "—"} <small>${known ? pct(ratio) : "—"}</small></b>
      </span>`;
    }).join("");
    return `<article class="dashboard-progress-row dashboard-namuwiki-progress">
      <div class="dashboard-progress-copy"><div><strong>나무위키 검토</strong><span>연결·미연결 사유·미검토 상태를 전체 인물 대비 표시</span></div>
        <b>${known ? `${value(row.done)} / ${value(row.total)}` : "원본 확인 실패"}</b></div>
      <div class="dashboard-namuwiki-track" role="img" aria-label="나무위키 상태 분포">${track}</div>
      <div class="dashboard-progress-meta dashboard-namuwiki-summary">
        <span>검토 완료 <b>${known ? pct(row.percentage) : "—"}</b></span>
        <span>미검토·재검증 <b>${known ? value(row.remaining) : "—"}</b></span>
      </div>
      <div class="dashboard-namuwiki-legend" aria-label="나무위키 상태 범례">${legend}</div>
    </article>`;
  }

  function spatialReasonLabel(code) {
    const labels = {
      missing_boundaries:"연대 경계 없음",
      incomplete_boundary:"연대 경계 불완전",
      reversed_boundaries:"연대 경계 역전",
      activity_override_polity_mismatch:"Activity override 정치체 불일치",
      activity_override_interval_mismatch:"Activity override 기간 불일치",
      polity_unresolved:"정치체 미확정",
      placement_missing:"Spatial 배치 없음",
      macroregion_only_unresolved:"대권역만 배치",
      place_function_period_gap:"장소 기능 기간 공백",
      place_function_region_conflict:"장소 기능 권역 충돌",
      chronology_unresolved:"연대 미해결",
      spatial_unresolved:"공간 배치 미해결"
    };
    return labels[code] || code || "기타 미해결";
  }

  function spatialSegmentTone(code) {
    if (["missing_boundaries","incomplete_boundary","reversed_boundaries","chronology_unresolved"].includes(code)) return "spatial-chronology";
    if (["activity_override_polity_mismatch","activity_override_interval_mismatch"].includes(code)) return "spatial-override";
    if (code === "polity_unresolved") return "spatial-polity";
    if (code === "placement_missing") return "spatial-missing";
    if (code === "macroregion_only_unresolved") return "spatial-macro";
    if (code === "place_function_period_gap") return "spatial-period";
    if (code === "place_function_region_conflict") return "spatial-conflict";
    return "spatial-other";
  }

  function segmentedProgressRow(label, row, detail, segments, {
    doneLabel = "완료",
    remainingLabel = "잔여",
    extraMeta = []
  } = {}) {
    const known = row?.done != null && row?.total != null && row?.percentage != null;
    const total = known ? Number(row.total || 0) : 0;
    const normalizedSegments = Array.isArray(segments) ? segments : [];
    const segmentPercent = (count) => total > 0
      ? Math.max(0, Math.min(100, (Number(count || 0) / total) * 100))
      : 0;
    const track = known
      ? normalizedSegments.filter((segment) => Number(segment.count || 0) > 0).map((segment) => {
          const ratio = segmentPercent(segment.count);
          return `<span class="dashboard-work-segment" data-work-segment="${escapeHtml(segment.key)}" style="width:${ratio.toFixed(4)}%" title="${escapeHtml(`${segment.label}: ${value(segment.count)} · ${pct(ratio)}`)}" aria-hidden="true"></span>`;
        }).join("")
      : "";
    const legend = normalizedSegments.map((segment) => {
      const ratio = known ? segmentPercent(segment.count) : null;
      const empty = known && Number(segment.count || 0) === 0;
      return `<span class="dashboard-work-segment-item" data-work-segment="${escapeHtml(segment.key)}" data-empty="${empty ? "true" : "false"}" title="${escapeHtml(segment.description || segment.label || "")}">
        <i aria-hidden="true"></i>
        <span>${escapeHtml(segment.label || segment.key || "상태")}</span>
        <b>${known ? value(segment.count) : "—"} <small>${known ? pct(ratio) : "—"}</small></b>
      </span>`;
    }).join("");
    const extra = (extraMeta || []).map((item) =>
      `<span>${escapeHtml(item.label)} <b>${item.value == null ? "—" : value(item.value)}</b>${item.unit ? ` ${escapeHtml(item.unit)}` : ""}</span>`
    ).join("");
    return `<article class="dashboard-progress-row dashboard-work-detail-progress">
      <div class="dashboard-progress-copy"><div><strong>${escapeHtml(label)}</strong><span>${escapeHtml(detail || "")}</span></div>
        <b>${known ? `${value(row.done)} / ${value(row.total)}` : "원본 확인 실패"}</b></div>
      <div class="dashboard-work-segment-track" role="img" aria-label="${escapeHtml(label)} 상태 분포">${track}</div>
      <div class="dashboard-progress-meta dashboard-work-detail-summary">
        <span>${escapeHtml(doneLabel)} <b>${known ? pct(row.percentage) : "—"}</b></span>
        <span>${escapeHtml(remainingLabel)} <b>${known ? value(row.remaining) : "—"}</b></span>
        ${extra}
      </div>
      <div class="dashboard-work-segment-legend" aria-label="${escapeHtml(label)} 상태 범례">${legend}</div>
    </article>`;
  }

  function kpiCard({ code, label, primary, detail, drilldown }) {
    const actionable = drilldown?.available === true
      && drilldown?.route === "persons"
      && (drilldown.mode === "all_persons" || Array.isArray(drilldown.person_ids));
    const disabled = actionable && drilldown.mode === "person_ids" && drilldown.person_ids.length === 0;
    const inner = `<small>${escapeHtml(label)}</small><strong>${escapeHtml(primary)}</strong><span>${escapeHtml(detail)}</span>`;
    if (!actionable) return `<article class="dashboard-kpi card" title="${escapeHtml(drilldown?.unavailable_reason || "")}">${inner}</article>`;
    return `<button type="button" class="dashboard-kpi dashboard-kpi-action card" data-dashboard-kpi="${escapeHtml(code)}" ${disabled ? "disabled" : ""}>${inner}</button>`;
  }

  function attentionButton(item) {
    const unavailable = item?.available !== true;
    const disabled = unavailable || Number(item?.count || 0) <= 0;
    const diagnosticHref = unavailable ? String(item?.action_href || "").trim() : "";
    const reason = unavailable ? reasonLabel(item?.unavailable_reason) || "원본 확인 불가" : "";
    const itemUnit = unitLabel(item?.unit || "person");
    const state = unavailable
      ? `${reason}${item?.action_label ? ` · ${item.action_label}` : ""}`
      : `${value(item.count)} ${itemUnit}`;
    const title = unavailable ? state : `${item.label} 대상 ${value(item.count)} ${itemUnit}`;
    const inner = `<span>${escapeHtml(item?.label || item?.code || "확인 필요")}</span><strong>${unavailable ? "—" : value(item.count)}</strong>
      <small>${escapeHtml(state)}</small>`;
    if (diagnosticHref) {
      return `<a class="dashboard-attention-link" data-dashboard-attention-diagnostic="${escapeHtml(item?.code || "")}" href="${escapeHtml(diagnosticHref)}" title="${escapeHtml(title)}">${inner}</a>`;
    }
    return `<button type="button" data-dashboard-attention="${escapeHtml(item?.code || "")}" ${disabled ? "disabled" : ""} title="${escapeHtml(title)}">${inner}</button>`;
  }

  function unitLabel(unit) {
    if (unit === "polity") return "정치체";
    if (unit === "activity") return "활동";
    if (unit === "person") return "인물";
    return unit || "—";
  }

  function sourceStatusLabel(status) {
    if (status === "ready") return "정상";
    if (status === "loading") return "확인 중";
    if (status === "error") return "오류";
    return "대기";
  }

  function timestampBasisLabel(basis) {
    if (basis === "generated_at") return "생성 시각";
    if (basis === "latest_tracked_mutation") return "최근 추적 변경";
    if (basis === "compiled_at") return "빌드 원장 시각";
    return "미제공";
  }

  function mutationKindLabel(kind) {
    if (kind === "authoring") return "작성";
    if (kind === "profile") return "프로필";
    if (kind === "correction") return "보정";
    if (kind === "merge") return "병합";
    if (kind === "delete_person") return "인물 삭제";
    return kind ? "기타 변경" : "미분류";
  }

  function sourceDisplayLabel(label) {
    if (label === "인물 런타임") return "인물 기준";
    if (label === "인물 대표 분야") return "인물 분야";
    if (label === "인물 런타임 활동") return "인물 활동";
    if (label === "인물 활동 출처") return "활동 출처";
    if (label === "공간 색인") return "공간 인덱스";
    if (label === "공간 배치 판정기") return "공간 배치 판정";
    if (label === "Non-timeline Registry") return "비연대표 목록";
    if (label === "Recent Delta") return "최근 변경";
    if (label === "런타임 식별정보") return "배포 식별";
    if (label === "런타임 게시 정보") return "게시 파이프라인";
    if (label === "런타임 제외 내역") return "런타임 제외 대상";
    return label || "원본";
  }

  function completenessLabel(row) {
    if (row?.code === "domain") return "대표 분야";
    if (row?.code === "namuwiki") return "나무위키 검토";
    if (row?.code === "runtime_activity") return "활동 연결";
    if (row?.code === "chronology") return "활동 연대";
    if (row?.code === "provenance") return "출처 연결";
    if (row?.code === "spatial") return "공간 배치";
    return row?.label || row?.code || "확인 항목";
  }

  function reasonLabel(reason) {
    if (!reason) return "";
    if (reason === "PERSON_DELETE_IMMUTABLE_AUDIT_NOT_EXPOSED") return "인물 삭제 이력 미노출";
    if (reason === "RECENT_DELTA_SOURCE_UNAVAILABLE") return "최근 변경 원본 확인 불가";
    if (reason === "RECENT_DELTA_HAS_NO_TRACKED_MUTATION") return "추적된 변경 없음";
    if (reason === "PERSON_DOMAIN_SOURCE_UNAVAILABLE") return "대표 분야 원본 확인 불가";
    if (reason === "SPATIAL_SOURCE_UNAVAILABLE") return "공간 원본 확인 불가";
    if (reason === "SPATIAL_INDEX_GENERATED_AT_NOT_EXPOSED") return "공간 원본 생성 시각 미제공";
    if (reason === "PERSON_RUNTIME_DATA_TIMESTAMP_NOT_EXPOSED") return "인물 원본 갱신 시각 미제공";
    if (reason === "PERSON_DOMAIN_DATA_TIMESTAMP_NOT_EXPOSED") return "분야 원본 갱신 시각 미제공";
    if (reason === "NON_TIMELINE_DATA_TIMESTAMP_NOT_EXPOSED") return "비연대표 원본 갱신 시각 미제공";
    if (reason === "RUNTIME_IDENTITY_DATA_TIMESTAMP_NOT_EXPOSED") return "배포 식별 갱신 시각 미제공";
    if (reason === "SOURCE_DATA_TIMESTAMP_NOT_EXPOSED") return "원본 갱신 시각 미제공";
    if (reason === "SOURCE_UNAVAILABLE") return "원본 확인 불가";
    if (reason === "RUNTIME_EXCLUSION_TARGET_SOURCE_NOT_EXPOSED") return "런타임 제외 대상 원본 확인 불가";
    if (reason === "RUNTIME_EXCLUSION_TARGET_LEDGER_NOT_APPLIED") return "런타임 제외 대상 원장 migration 미적용";
    if (reason === "RUNTIME_EXCLUSION_TARGET_SNAPSHOT_INCOMPLETE") return "런타임 제외 대상 snapshot 불완전";
    if (reason === "RUNTIME_PROJECTION_EMPTY") return "런타임 집계 결과 없음";
    if (reason === "DUPLICATE_REVIEW_TARGET_SOURCE_REQUIRES_ADMIN_CONTRACT") return "중복 후보 대상은 관리자 인증 영역에서 확인";
    if (reason === "RUNTIME_PUBLICATION_SOURCE_UNAVAILABLE") return "게시 파이프라인 원본 확인 불가";
    if (reason === "RUNTIME_PUBLICATION_NO_COMPILE_RUN") return "런타임 빌드 기록 없음";
    if (reason === "RUNTIME_ACTIVATION_HISTORY_NOT_EXPOSED") return "런타임 활성화 이력 미노출";
    if (reason === "RUNTIME_ACTIVATION_LEDGER_NOT_APPLIED") return "런타임 활성화 이력 체계 미적용";
    if (reason === "RUNTIME_ACTIVATION_HISTORY_EMPTY") return "런타임 활성화 이력 없음";
    if (reason === "RUNTIME_ACTIVATION_HISTORY_UNAVAILABLE") return "런타임 활성화 이력 확인 불가";
    return "세부 사유 미분류";
  }

  function runtimeExclusionLabel(code) {
    if (code === "RELATION_TYPE_UNRESOLVED") return "관계 유형 미해결";
    if (code === "START_BOUNDARY_UNRESOLVED") return "시작 경계 미해결";
    if (code === "END_BOUNDARY_UNRESOLVED") return "종료 경계 미해결";
    if (code === "ONGOING_VERIFICATION_UNRESOLVED") return "진행 중 검증 미해결";
    if (code === "PROVENANCE_UNRESOLVED") return "출처·근거 미해결";
    return code || "기타 제외";
  }

  function publicationStage(label, count, detail) {
    return `<article class="dashboard-publication-stage">
      <small>${escapeHtml(label)}</small><strong>${value(count)}</strong><span>${escapeHtml(detail || "")}</span>
    </article>`;
  }

  function publicationFunnelMarkup(funnel) {
    if (!funnel?.available) {
      return `<div class="dashboard-heatmap-unavailable">${escapeHtml(reasonLabel(funnel?.unavailable_reason) || "게시 파이프라인 확인 불가")}</div>`;
    }
    if (!funnel?.sealed) {
      return `<div class="dashboard-publication-flow">
        ${publicationStage("현재 Authoring",funnel.current_authoring,"authoritative Activity")}
        ${publicationStage("현재 Runtime",funnel.current_runtime,"sealed projection")}
      </div>
      <div class="dashboard-heatmap-unavailable">${escapeHtml(reasonLabel(funnel.unavailable_reason) || "런타임 빌드 기록 없음")}</div>`;
    }
    const delta=Number(funnel.authoring_delta_since_compile || 0);
    const deltaLabel=delta === 0 ? "Compile 이후 Authoring 증감 0" : `Compile 이후 Authoring 증감 ${delta > 0 ? "+" : ""}${value(delta)}`;
    const exclusionRows=(funnel.exclusion_rows || []).map((row)=>`<span><b>${escapeHtml(runtimeExclusionLabel(row.code))}</b> ${value(row.count)}</span>`).join("");
    return `<div class="dashboard-publication-flow">
      ${publicationStage("현재 Authoring",funnel.current_authoring,"현재 canonical Activity")}
      ${publicationStage("현재 런타임 빌드 입력",funnel.compile_input,"sealed compile snapshot")}
      ${publicationStage("Runtime 포함",funnel.runtime_included,`현재 Runtime ${value(funnel.current_runtime)}`)}
      ${publicationStage("런타임 제외",funnel.runtime_excluded,"Activity 단위")}
    </div>
    <div class="dashboard-publication-meta">
      <span>${escapeHtml(deltaLabel)}</span>
      <span>${funnel.projection_matches_active_compile ? "런타임 집계 = 현재 런타임 빌드 출력" : "런타임 집계와 현재 런타임 빌드 출력이 다름"}</span>
      <span>${escapeHtml(funnel.compiler_version || "빌드 도구 미확인")} · ${escapeHtml(formatTimestamp(funnel.compiled_at))}</span>
    </div>
    <div class="dashboard-timeline-summary dashboard-publication-exclusions">${exclusionRows || "<span>제외 사유 0건</span>"}</div>`;
  }

  function runtimeExclusionTargetsMarkup(runtimeExclusions) {
    if (!runtimeExclusions?.available || !Array.isArray(runtimeExclusions.targets)) {
      return `<div class="dashboard-heatmap-unavailable">${escapeHtml(reasonLabel(runtimeExclusions?.reason) || "런타임 제외 대상 확인 불가")}</div>`;
    }
    const rows=runtimeExclusions.targets.map((row)=>`<tr>
      <td><span class="dashboard-unit-badge">${escapeHtml(runtimeExclusionLabel(row.reason_code))}</span></td>
      <td><strong>${escapeHtml(row.person_display_name || row.person_id)}</strong><small>${escapeHtml(row.person_id)}</small></td>
      <td><strong>${escapeHtml(row.polity_display_name || row.polity_id)}</strong><small>${escapeHtml(row.polity_id)}</small></td>
      <td><code title="${escapeHtml(row.activity_id)}">${escapeHtml(row.activity_id)}</code></td>
    </tr>`).join("");
    return `<div class="dashboard-runtime-exclusion-wrap"><table class="dashboard-runtime-exclusion-table">
      <thead><tr><th scope="col">제외 사유</th><th scope="col">인물</th><th scope="col">정치체</th><th scope="col">활동 UUID</th></tr></thead>
      <tbody>${rows || '<tr><td colspan="4">현재 런타임 제외 활동가 없습니다.</td></tr>'}</tbody>
    </table></div>`;
  }

  function signedValue(number) {
    if (number == null || !Number.isFinite(Number(number))) return "—";
    const numeric=Number(number);
    return numeric > 0 ? `+${value(numeric)}` : value(numeric);
  }

  function activationKindLabel(kind) {
    if (kind === "compile_commit") return "Compile 반영";
    if (kind === "baseline_observed") return "원장 도입 시점 관측";
    return "활성화 유형 미확인";
  }

  function shortSha(sha) {
    const raw=String(sha || "").trim();
    return raw ? raw.slice(0,12) : "—";
  }

  function runtimeDeltaDriftMarkup(delta) {
    if (!delta?.available) {
      return `<div class="dashboard-heatmap-unavailable">${escapeHtml(reasonLabel(delta?.unavailable_reason) || "런타임 활성화 이력을 확인할 수 없습니다.")}</div>`;
    }
    const latest=delta.latest;
    const previous=delta.previous;
    const reasonRows=(delta.exclusion_delta_rows || []).map((row)=>`<span><b>${escapeHtml(runtimeExclusionLabel(row.code))}</b> ${escapeHtml(signedValue(row.delta))}</span>`).join("");
    const comparisonLabel=delta.comparison_available
      ? (delta.compile_key_changed ? "직전과 다른 Compile 활성화" : "같은 빌드 재활성화")
      : "직전 activation 기록 없음";
    const projectionLabel=delta.latest_matches_projection
      ? "최신 activation = 현재 Runtime projection"
      : "최신 활성화 내역과 현재 런타임 집계가 다름";
    const shaLabel=latest?.activation_kind === "compile_commit"
      ? `Runtime ${shortSha(latest.runtime_sha)} · Authoring ${shortSha(latest.authoring_sha)}`
      : "원장 도입 시점 관측 · 배포 SHA 없음";
    return `<div class="dashboard-drift-grid">
      <article class="dashboard-drift-card" data-drift-state="${delta.drift ? "drift" : "ready"}">
        <small>최신 런타임</small><strong>${value(latest?.row_count)}</strong><span>${escapeHtml(activationKindLabel(latest?.activation_kind))} · ${escapeHtml(formatTimestamp(latest?.activated_at))}</span>
      </article>
      <article class="dashboard-drift-card">
        <small>직전 런타임</small><strong>${previous ? value(previous.row_count) : "—"}</strong><span>${previous ? `${escapeHtml(activationKindLabel(previous.activation_kind))} · ${escapeHtml(formatTimestamp(previous.activated_at))}` : "비교 이력 없음"}</span>
      </article>
      <article class="dashboard-drift-card">
        <small>런타임 활동 증감</small><strong>${escapeHtml(signedValue(delta.runtime_activity_delta))}</strong><span>직전 활성화 대비</span>
      </article>
      <article class="dashboard-drift-card">
        <small>런타임 제외 증감</small><strong>${escapeHtml(signedValue(delta.excluded_activity_delta))}</strong><span>현재 제외 활동 ${value(latest?.excluded_activity_count)}건</span>
      </article>
    </div>
    <div class="dashboard-publication-meta dashboard-drift-meta">
      <span>${escapeHtml(comparisonLabel)}</span>
      <span data-runtime-drift="${delta.drift ? "true" : "false"}">${escapeHtml(projectionLabel)}</span>
      <span>${escapeHtml(shaLabel)}</span>
    </div>
    <div class="dashboard-timeline-summary dashboard-drift-reasons">
      ${delta.comparison_available ? (reasonRows || "<span>제외 사유별 증감 0건</span>") : "<span>직전 활성화 기록이 없어 사유별 증감 비교 불가</span>"}
    </div>`;
  }

  function environmentLabel(value) {
    if (value === "production") return "운영";
    if (value === "preview") return "미리보기";
    if (value === "development") return "개발";
    return value || "—";
  }

  function breakdownCard(code, label, item) {
    const total = item?.total == null ? "—" : value(item.total);
    const unit = unitLabel(item?.unit || "person");
    const eyebrow = item?.eyebrow || "미완료 사유";
    const rows = (item?.rows || []).map((row) => {
      const personIds = Array.isArray(row?.person_ids) ? row.person_ids : [];
      const actionable = item?.unit === "person" && personIds.length > 0;
      const inner = `<span title="${escapeHtml(row.label || row.code || "")}">${escapeHtml(row.label || row.code || "unknown")}</span><b>${value(row.count)}</b>`;
      if (!actionable) return `<div class="dashboard-breakdown-row">${inner}</div>`;
      return `<button type="button" class="dashboard-breakdown-row dashboard-breakdown-action" data-dashboard-breakdown="${escapeHtml(code)}" data-dashboard-breakdown-reason="${escapeHtml(row.code || "")}" title="${escapeHtml(`${label} · ${row.label || row.code || "미완료 사유"} 대상 ${row.count}명 보기`)}">${inner}</button>`;
    }).join("");
    const unattributed = Number(item?.unattributed_count || 0) > 0
      ? `<div class="dashboard-breakdown-row"><span>사유 미확인</span><b>${value(item.unattributed_count)}</b></div>`
      : "";
    return `<article class="dashboard-panel card">
      <div class="dashboard-panel-head"><div><p class="eyebrow">${escapeHtml(eyebrow)}</p><h3>${escapeHtml(label)}</h3></div><span>${total} ${unit}</span></div>
      <div class="dashboard-breakdown-list">${rows || unattributed ? rows + unattributed : `<div class="dashboard-breakdown-row"><span>${escapeHtml(reasonLabel(item?.unavailable_reason) || "사유 원본 확인 불가")}</span><b>—</b></div>`}</div>
    </article>`;
  }

  function shouldRenderBreakdown(item) {
    if (item?.total == null) return item?.available !== true;
    return Number(item.total) > 0;
  }

  function recentTimelineEntry(entry) {
    const person = entry?.display_name || (entry?.person_id ? entry.person_id : "프로젝트 전체");
    const timestamp = entry?.occurred_at
      ? new Intl.DateTimeFormat("ko-KR",{dateStyle:"short",timeStyle:"short"}).format(new Date(entry.occurred_at))
      : "—";
    const count = Number(entry?.change_count || 0);
    return `<article class="dashboard-timeline-entry" data-timeline-kind="${escapeHtml(entry?.kind || "unknown")}">
      <span class="dashboard-timeline-node" aria-hidden="true"></span>
      <div class="dashboard-timeline-copy">
        <div><strong>${escapeHtml(entry?.label || entry?.operation || entry?.kind || "변경")}</strong><span class="dashboard-unit-badge">${escapeHtml(mutationKindLabel(entry?.kind))}</span></div>
        <small>${escapeHtml(person)}</small>
      </div>
      <div class="dashboard-timeline-meta"><b>${escapeHtml(timestamp)}</b><small>${count > 0 ? `${value(count)}건 변경` : "변경 수 미확인"}</small></div>
    </article>`;
  }

  function recentTimelineSummary(timeline) {
    return (timeline?.kind_summary || []).map((item) => `<span><b>${escapeHtml(mutationKindLabel(item.kind))}</b> ${value(item.event_count)}건 · ${value(item.change_count)}건 변경</span>`).join("");
  }

  function systemCard(label, primary, detail, state = "ready") {
    return `<article class="dashboard-source-card" data-source-state="${escapeHtml(state)}">
      <span class="dashboard-source-dot" aria-hidden="true"></span>
      <div><strong>${escapeHtml(label)}</strong><small>${escapeHtml(detail || "")}</small></div>
      <b>${escapeHtml(primary == null || primary === "" ? "—" : primary)}</b>
    </article>`;
  }

  function heatmapShare(count,total) {
    if (!Number.isFinite(Number(count)) || Number(count) <= 0 || !Number.isFinite(Number(total)) || Number(total) <= 0) return 0;
    return Math.max(0,Math.min(100,(Number(count) / Number(total)) * 100));
  }

  function heatmapLevel(count,total) {
    const share=heatmapShare(count,total);
    if (share <= 0) return 0;
    if (share < 5) return 1;
    if (share < 15) return 2;
    if (share < 30) return 3;
    if (share < 50) return 4;
    return 5;
  }

  function heatmapTable(heatmap) {
    if (!heatmap?.available) return `<div class="dashboard-heatmap-unavailable">${escapeHtml(heatmap?.unavailable_reason || "분포표 확인 불가")}</div>`;
    const regionTotals=Object.fromEntries((heatmap.regions || []).map((region)=>[region.code,0]));
    for (const row of heatmap.rows || []) {
      for (const cell of row.cells || []) {
        regionTotals[cell.region_code]=(regionTotals[cell.region_code] || 0)+Number(cell.count || 0);
      }
    }
    const matrixTotal=(heatmap.rows || []).reduce((sum,row)=>sum+Number(row.total || 0),0);
    const head=heatmap.regions.map((region)=>`<th scope="col" class="dashboard-heatmap-region-head" title="${escapeHtml(region.label)}">${escapeHtml(region.label)}</th>`).join("");
    const body=heatmap.rows.map((row)=>`<tr>
      <th scope="row"><strong>${escapeHtml(row.era.label)}</strong><small>${escapeHtml(row.era.range)}</small></th>
      ${row.cells.map((cell)=>{
        const regionLabel=heatmap.regions.find((region)=>region.code===cell.region_code)?.label || cell.region_code;
        const share=heatmapShare(cell.count,row.total);
        return `<td data-heatmap-level="${heatmapLevel(cell.count,row.total)}" title="${escapeHtml(`${row.era.label} × ${regionLabel}: 활동 ${cell.count}건 · 해당 시대 내 ${pct(share)}`)}"><strong>${value(cell.count)}</strong><small>${cell.count > 0 ? pct(share) : "—"}</small></td>`;
      }).join("")}
      <td class="dashboard-heatmap-total-cell" title="${escapeHtml(`${row.era.label} 전체 권역 셀 집계 ${row.total}건`)}"><strong>${value(row.total)}</strong><small>합계</small></td>
    </tr>`).join("");
    const foot=heatmap.regions.map((region)=>{
      const count=Number(regionTotals[region.code] || 0);
      const share=heatmapShare(count,matrixTotal);
      return `<td title="${escapeHtml(`${region.label} 시대·권역 구간 합계 ${count}건 · 전체 셀 집계의 ${pct(share)}`)}"><strong>${value(count)}</strong><small>${matrixTotal > 0 ? pct(share) : "—"}</small></td>`;
    }).join("");
    return `<div class="dashboard-heatmap-key" aria-label="시공간 활동 분포 범례">
      <span><b>색 농도</b> = 해당 시대 안에서 권역이 차지하는 비중</span>
      <span class="dashboard-heatmap-scale" aria-hidden="true"><i data-level="1"></i><i data-level="2"></i><i data-level="3"></i><i data-level="4"></i><i data-level="5"></i></span>
      <span>셀 숫자 = 활동 수 · 작은 % = 시대 내 비중</span>
    </div>
    <div class="dashboard-heatmap-wrap" role="region" aria-label="시대별 권역 활동표, 좌우로 스크롤" tabindex="0"><table class="dashboard-heatmap">
      <thead><tr><th scope="col">시대</th>${head}<th scope="col" class="dashboard-heatmap-total-head">시대 합계</th></tr></thead>
      <tbody>${body}</tbody>
      <tfoot><tr><th scope="row"><strong>권역 합계</strong><small>시대·권역 구간 기준</small></th>${foot}<td class="dashboard-heatmap-total-cell"><strong>${value(matrixTotal)}</strong><small>셀 합계</small></td></tr></tfoot>
    </table></div>`;
  }

  function completenessTable(matrix) {
    const rows=(matrix?.rows || []).map((row)=>{
      const known=row?.available === true;
      const incomplete=known ? value(row.incomplete) : "—";
      const actionablePerson=known && row.unit === "person" && row.drilldown_available === true && Array.isArray(row.person_ids) && row.person_ids.length > 0;
      const actionableActivity=known && row.unit === "activity" && row.drilldown_available === true && Array.isArray(row.activity_targets) && row.activity_targets.length > 0;
      const actionable=actionablePerson || actionableActivity;
      const activityControls=actionableActivity ? ' aria-controls="dashboardCompletenessActivityTargets" aria-expanded="false"' : "";
      const incompleteCell=actionable
        ? `<button type="button" data-dashboard-completeness="${escapeHtml(row.code)}"${activityControls} title="${escapeHtml(`${completenessLabel(row)} 미완료 ${row.incomplete}${unitLabel(row.unit)} 보기`)}">${incomplete}</button>`
        : `<span>${incomplete}</span>`;
      return `<tr data-completeness-unit="${escapeHtml(row.unit)}">
        <th scope="row"><strong>${escapeHtml(completenessLabel(row))}</strong><small>${escapeHtml(sourceDisplayLabel(row.source))}</small></th>
        <td><span class="dashboard-unit-badge">${escapeHtml(unitLabel(row.unit))}</span></td>
        <td>${known ? value(row.complete) : "—"}</td>
        <td>${incompleteCell}</td>
        <td>${known ? pct(row.percentage) : "—"}</td>
        <td>${known ? value(row.total) : `<span title="${escapeHtml(reasonLabel(row.unavailable_reason || "SOURCE_UNAVAILABLE"))}">—</span>`}</td>
      </tr>`;
    }).join("");
    return `<div class="dashboard-completeness-wrap" role="region" aria-label="인물과 활동 완성도 표, 좌우로 스크롤" tabindex="0"><table class="dashboard-completeness">
      <thead><tr><th scope="col">항목</th><th scope="col">단위</th><th scope="col">완료</th><th scope="col">미완료</th><th scope="col">완성도</th><th scope="col">전체</th></tr></thead>
      <tbody>${rows}</tbody>
    </table></div>`;
  }

  function completenessActivityTargetsTable(item) {
    const targets=Array.isArray(item?.activity_targets) ? item.activity_targets : [];
    const rows=targets.map((row)=>`<tr>
      <td><strong>${escapeHtml(reasonLabel(row.reason_code) || row.reason_code || "—")}</strong><small>${escapeHtml(row.reason_code || "")}</small></td>
      <td><strong>${escapeHtml(row.person_display_name || row.person_id || "—")}</strong><small>${escapeHtml(row.person_id || "")}</small></td>
      <td><strong>${escapeHtml(row.polity_display_name || row.polity_id || "—")}</strong><small>${escapeHtml(row.polity_id || "")}</small></td>
      <td><code>${escapeHtml(row.activity_id || "—")}</code></td>
    </tr>`).join("");
    return `<div class="dashboard-panel-head dashboard-activity-completeness-head">
      <div><p class="eyebrow">활동 완성도 대상</p><h3>${escapeHtml(completenessLabel(item))} 미완료</h3></div>
      <span>${value(targets.length)}${escapeHtml(unitLabel("activity"))}</span>
    </div>
    <div class="dashboard-runtime-exclusion-wrap"><table class="dashboard-runtime-exclusion-table dashboard-activity-completeness-table">
      <thead><tr><th scope="col">사유</th><th scope="col">인물</th><th scope="col">정치체</th><th scope="col">활동 UUID</th></tr></thead>
      <tbody>${rows}</tbody>
    </table></div>`;
  }

  function qualityLabel(code) {
    if (code === "no_runtime_activity") return "활동 연결 없음";
    if (code === "spatial_unresolved") return "공간 배치 미해결";
    if (code === "spatial_review") return "공간 배치 검토 대기";
    if (code === "non_timeline_registry") return "비연대표 등록";
    return code || "Data Quality";
  }

  function qualityTargetsTable(code,item) {
    if (code === "spatial_unresolved") {
      const targets=Array.isArray(item?.activity_targets) ? item.activity_targets : [];
      const rows=targets.map((row)=>`<tr data-quality-target-id="${escapeHtml(row.activity_id || "")}">
        <td><strong>${escapeHtml(reasonLabel(row.reason_code) || row.reason_code || "—")}</strong><small>${escapeHtml(row.reason_code || "")}</small></td>
        <td><strong>${escapeHtml(row.person_display_name || row.person_id || "—")}</strong><small>${escapeHtml(row.person_id || "")}</small></td>
        <td><strong>${escapeHtml(row.polity_display_name || row.polity_id || "—")}</strong><small>${escapeHtml(row.polity_id || "")}</small></td>
        <td><code>${escapeHtml(row.activity_id || "—")}</code></td>
      </tr>`).join("");
      return `<div class="dashboard-panel-head dashboard-quality-targets-head"><div><p class="eyebrow">품질 검토 대상</p><h3>공간 배치 미해결 활동</h3></div><span>${value(targets.length)}건</span></div>
        <div class="dashboard-runtime-exclusion-wrap"><table class="dashboard-runtime-exclusion-table dashboard-quality-target-table" data-quality-target-kind="activity"><thead><tr><th scope="col">사유</th><th scope="col">인물</th><th scope="col">정치체</th><th scope="col">활동 UUID</th></tr></thead><tbody>${rows}</tbody></table></div>`;
    }
    if (code === "spatial_review") {
      const targets=Array.isArray(item?.polity_targets) ? item.polity_targets : [];
      const rows=targets.map((row)=>`<tr data-quality-target-id="${escapeHtml(row.polity_id || "")}">
        <td><strong>${escapeHtml(row.polity_display_name || row.polity_id || "—")}</strong><small>${escapeHtml(row.polity_id || "")}</small></td>
        <td><strong>${value(row.affected_person_count)}명</strong><small>${escapeHtml((row.affected_person_ids || []).join(", "))}</small></td>
        <td><code>${escapeHtml((row.reason_codes || []).join(", ") || "—")}</code></td>
      </tr>`).join("");
      return `<div class="dashboard-panel-head dashboard-quality-targets-head"><div><p class="eyebrow">품질 검토 대상</p><h3>공간 배치 검토 대기 정치체</h3></div><span>${value(targets.length)}개</span></div>
        <div class="dashboard-runtime-exclusion-wrap"><table class="dashboard-runtime-exclusion-table dashboard-quality-target-table" data-quality-target-kind="polity"><thead><tr><th scope="col">정치체</th><th scope="col">영향 인물</th><th scope="col">검토 사유</th></tr></thead><tbody>${rows}</tbody></table></div>`;
    }
    if (code === "non_timeline_registry") {
      const targets=Array.isArray(item?.registry_targets) ? item.registry_targets : [];
      const rows=targets.map((row)=>`<tr data-quality-target-id="${escapeHtml(String(row.source_index ?? ""))}">
        <td><strong>${escapeHtml(row.display_name_ko || row.person_name || "—")}</strong><small>${escapeHtml(row.person_name || "")}</small></td>
        <td><strong>${escapeHtml(row.politic_display_name_ko || row.politic_name || "—")}</strong><small>${escapeHtml(row.politic_name || "")}</small></td>
        <td><strong>${escapeHtml(row.historicity_display_ko || row.historicity || "—")}</strong><small>${escapeHtml(row.historicity || "")}</small></td>
        <td><code>${escapeHtml(row.date_basis || "—")}</code></td>
        <td><span>${escapeHtml(row.reason || "—")}</span></td>
      </tr>`).join("");
      return `<div class="dashboard-panel-head dashboard-quality-targets-head"><div><p class="eyebrow">품질 검토 대상</p><h3>비연대표 등록 목록</h3></div><span>${value(targets.length)}명</span></div>
        <div class="dashboard-runtime-exclusion-wrap"><table class="dashboard-runtime-exclusion-table dashboard-quality-target-table dashboard-quality-registry-table" data-quality-target-kind="registry"><thead><tr><th scope="col">인물</th><th scope="col">정치체</th><th scope="col">역사성</th><th scope="col">연대 기준</th><th scope="col">제외 사유</th></tr></thead><tbody>${rows}</tbody></table></div>`;
    }
    return "";
  }

  function formatTimestamp(value) {
    if (!value) return "—";
    const date=new Date(value);
    if (!Number.isFinite(date.getTime())) return "—";
    return new Intl.DateTimeFormat("ko-KR",{dateStyle:"short",timeStyle:"short"}).format(date);
  }

  function sourceFreshnessTable(freshness) {
    const rows=(freshness?.rows || []).map((row)=>`<tr>
      <th scope="row"><strong>${escapeHtml(sourceDisplayLabel(row.label))}</strong></th>
      <td><span class="dashboard-unit-badge">${escapeHtml(sourceStatusLabel(row.status))}</span></td>
      <td title="${escapeHtml(reasonLabel(row.data_timestamp_unavailable_reason) || timestampBasisLabel(row.data_basis) || "")}">${escapeHtml(formatTimestamp(row.data_at))}</td>
      <td>${escapeHtml(timestampBasisLabel(row.data_basis))}</td>
      <td>${escapeHtml(formatTimestamp(row.read_at))}</td>
    </tr>`).join("");
    return `<div class="dashboard-completeness-wrap" role="region" aria-label="원본 최신성 표, 좌우로 스크롤" tabindex="0"><table class="dashboard-completeness dashboard-source-freshness">
      <thead><tr><th scope="col">원본</th><th scope="col">상태</th><th scope="col">원본 시각</th><th scope="col">기준</th><th scope="col">마지막 읽기</th></tr></thead>
      <tbody>${rows}</tbody>
    </table></div>`;
  }

  function sourceCard(source) {
    const ready = source.status === "ready";
    const loading = source.status === "loading";
    const state = ready ? "정상" : loading ? "확인 중" : source.status === "error" ? "오류" : "대기";
    return `<article class="dashboard-source-card" data-source-state="${escapeHtml(source.status)}">
      <span class="dashboard-source-dot" aria-hidden="true"></span>
      <div><strong>${escapeHtml(sourceDisplayLabel(source.label))}</strong><small>${escapeHtml(source.url || "")}</small></div>
      <b>${escapeHtml(state)}</b>
      ${source.error ? `<p>${escapeHtml(source.error)}</p>` : ""}
    </article>`;
  }

  function polityConcentrationRanking(rows, metric) {
    const source = Array.isArray(rows) ? rows : [];
    const metricKey = metric === "activities" ? "activity_count" : "person_count";
    const maxValue = Math.max(0,...source.map((row) => Number(row?.[metricKey] || 0)));
    const label = metric === "activities" ? "활동 기준" : "인물 기준";
    const items = source.map((row,index) => {
      const metricValue = Number(row?.[metricKey] || 0);
      const width = maxValue > 0 ? Math.max(3,(metricValue/maxValue)*100) : 0;
      const disabled = !Array.isArray(row?.person_ids) || row.person_ids.length === 0;
      return `<button type="button" class="dashboard-polity-row" data-dashboard-polity-id="${escapeHtml(row.polity_id)}" ${disabled ? "disabled" : ""} title="${escapeHtml(`${row.polity_display_name}: 인물 ${value(row.person_count)}명 · Activity ${value(row.activity_count)}건`)}">
        <span class="dashboard-polity-rank">${index+1}</span>
        <span class="dashboard-polity-name"><strong>${escapeHtml(row.polity_display_name)}</strong><small>${escapeHtml(row.polity_id)}</small></span>
        <span class="dashboard-polity-metrics"><b>${value(row.person_count)}명</b><small>${value(row.activity_count)} 활동</small></span>
        <span class="dashboard-polity-bar" aria-hidden="true"><i style="width:${width.toFixed(2)}%"></i></span>
      </button>`;
    }).join("");
    return `<div class="dashboard-polity-ranking" data-polity-ranking="${metric}" ${metric === "activities" ? "hidden" : ""} aria-label="${label} 상위 정치체">${items || '<div class="dashboard-heatmap-unavailable">집계할 정치체가 없습니다.</div>'}</div>`;
  }

  function polityConcentrationMarkup(data) {
    if (!data) return '<div class="dashboard-heatmap-unavailable">정치체 집중도 집계 불가</div>';
    return `<div class="dashboard-polity-summary" aria-label="정치체 집중도 핵심 지표">
      <article><small>상위 10 · 인물 연결</small><strong>${pct(data.person_top10_share)}</strong><span>전체 인물–정치체 연결 기준</span></article>
      <article><small>상위 10 · 활동</small><strong>${pct(data.activity_top10_share)}</strong><span>정치체 연결 활동 기준</span></article>
      <article><small>1명 연결 정치체</small><strong>${value(data.single_person_polity_count)}</strong><span>사용 정치체 ${value(data.used_polity_count)}개 중</span></article>
    </div>
    <div class="dashboard-polity-toolbar">
      <span>상위 10개 정치체</span>
      <div role="group" aria-label="정치체 순위 기준">
        <button type="button" data-polity-sort="persons" aria-pressed="true">인물 기준</button>
        <button type="button" data-polity-sort="activities" aria-pressed="false">활동 기준</button>
      </div>
    </div>
    ${polityConcentrationRanking(data.top_by_persons,"persons")}
    ${polityConcentrationRanking(data.top_by_activities,"activities")}
    <div class="dashboard-progress-meta">
      <span>인물 수는 정치체별 서로 다른 인물 · 한 인물이 여러 정치체에 연결되면 각각 1회 집계</span>
      <span>활동은 각 활동의 정치체를 기준으로 집계</span>
    </div>`;
  }

  function renderLoading(root) {
    root.innerHTML = `<section class="dashboard-control-center atlas-ornament-v3">
      <div class="dashboard-hero card dashboard-frontispiece" data-atlas-o-decor><div><p class="eyebrow">ATLAS 운영 현황</p><h2>프로젝트 현황을 불러오는 중</h2><p>인물·분야·공간·비연대표 기준 원본을 하나의 공통 데이터 경로에서 읽고 있습니다.</p></div></div>
      <div class="dashboard-loading-grid"><span></span><span></span><span></span><span></span></div>
    </section>`;
  }

  function renderSnapshot(root, snapshot) {
    const k = snapshot.kpis;
    const w = snapshot.work;
    const q = snapshot.quality;
    const qd = snapshot.quality_drilldown || {};
    const a = snapshot.attention_queue;
    const b = snapshot.incomplete_breakdown;
    const kd = snapshot.kpi_drilldown;
    const rd = snapshot.recent_delta;
    const timeline = snapshot.recent_activity_timeline;
    const sys = snapshot.system_strip;
    const publication = snapshot.publication_funnel;
    const runtimeDelta = snapshot.runtime_delta_drift;
    const runtimeExclusions = snapshot.runtime_exclusions;
    const heatmap = snapshot.coverage_heatmap;
    const completeness = snapshot.completeness_matrix;
    const polityConcentration = snapshot.polity_concentration;
    const freshness = snapshot.source_freshness;
    const sourceIssues = (snapshot.sources || []).filter((source) => source?.status !== "ready");
    const incompleteCards = [
      ["domain","Representative Domain",b.domain],
      ["namuwiki","NamuWiki",b.namuwiki],
      ["namuwiki_absent","NamuWiki 미연결 검토 결과",b.namuwiki_absent],
      ["spatial","Spatial",b.spatial],
      ["runtime","Runtime Exclusion",b.runtime]
    ].filter(([, , item]) => shouldRenderBreakdown(item));
    // All registered Persons are the denominator, not just the classified subset.
    // Missing domain data must not appear as an invented zero or percentage.
    const domainTotal = k.persons;
    const domainRows = model.DOMAIN_CODES.map((code) => {
      const count = snapshot.domain_breakdown[code];
      const share = Number.isFinite(count) && Number.isFinite(domainTotal) && domainTotal > 0 ? count / domainTotal * 100 : null;
      return `<div class="dashboard-domain-row" data-domain="${escapeHtml(code)}">
        <span class="dashboard-domain-swatch" aria-hidden="true"></span><span>${escapeHtml(domainRegistry.LABELS[code] || code)}</span><b>${value(count)}명 · ${pct(share)}</b>
        <span class="dashboard-domain-share-track" aria-hidden="true"><i style="width:${share === null ? 0 : Math.min(100,Math.max(0,share)).toFixed(4)}%"></i></span>
      </div>`;
    }).join("");
    const domainWorkSegments = [
      ...model.DOMAIN_CODES.map((code) => ({
        key:`domain-${code}`,
        label:domainRegistry.LABELS[code] || code,
        count:snapshot.domain_breakdown?.[code],
        description:`${domainRegistry.LABELS[code] || code} 대표 분야로 배정된 인물`
      })),
      { key:"domain-unassigned", label:"미분류", count:w.domain?.remaining, description:"대표 분야가 아직 배정되지 않은 인물" }
    ];
    const spatialWorkSegments = [
      { key:"spatial-ready", label:"배치 완료", count:w.spatial?.done, description:"현재 공간 배치 판정 기준에서 활동 위치가 배치됨" },
      ...(b.spatial?.rows || []).map((item) => ({
        key:spatialSegmentTone(item.code),
        label:spatialReasonLabel(item.code),
        count:item.count,
        description:`공간 배치 미해결 사유 · ${item.code}`
      }))
    ];
    const activityWorkSegments = [
      { key:"activity-linked", label:"활동 1건 이상 연결", count:w.runtime_activity?.done, description:"런타임에서 활동이 1건 이상 연결된 인물" },
      { key:"activity-missing", label:"활동 연결 없음", count:w.runtime_activity?.remaining, description:"런타임에서 연결된 활동이 없는 인물" }
    ];

    root.innerHTML = `<section class="dashboard-control-center atlas-ornament-v3">
      <header class="dashboard-hero card dashboard-frontispiece" data-atlas-o-decor>
        <div><p class="eyebrow">ATLAS 운영 현황</p><h2>데이터·작업·시스템 현황</h2><p>대시보드 전용 숫자를 저장하지 않습니다. 모든 값은 현재 기준 원본에서 즉시 파생됩니다.</p></div>
        <button id="atlasDashboardRefresh" type="button" class="btn">↻ 원본 다시 읽기</button>
      </header>

      <div class="dashboard-ledger-heading">
        <h3 id="dashboardKpiHeading" data-atlas-o-decor>핵심 통계</h3>
        <span>현재 원본 집계</span>
      </div>
      <section class="dashboard-kpi-grid" aria-labelledby="dashboardKpiHeading">
        ${kpiCard({code:"persons",label:"인물",primary:value(k.persons),detail:`역사적 실존 ${value(k.historical)} · 기타 ${value(k.other_historicity)}`,drilldown:kd.persons})}
        ${kpiCard({code:"activities",label:"등록 활동",primary:value(k.activities),detail:"인물 런타임 집계",drilldown:kd.activities})}
        ${kpiCard({code:"polities",label:"사용 정치체",primary:value(k.polities),detail:"현재 인물 활동에서 참조",drilldown:kd.polities})}
        ${kpiCard({code:"domain",label:"대표 분야 분류율",primary:pct(w.domain.percentage),detail:`${value(w.domain.done)} / ${value(w.domain.total)} · 잔여 ${value(w.domain.remaining)}`,drilldown:kd.domain})}
        ${kpiCard({code:"namuwiki",label:"나무위키 검토율",primary:pct(w.namuwiki.percentage),detail:`연결 ${value(w.namuwiki.linked)} · 독립 문서 없음 ${value(w.namuwiki.no_exact_document)} · 관련·파생만 ${value(w.namuwiki.related_or_derivative_only)} · URL 대기 ${value(w.namuwiki.target_url_pending)} · 사유 미기록 ${value(w.namuwiki.reviewed_reason_unrecorded)} · 검증 필요 ${value(w.namuwiki.remaining)}`,drilldown:kd.namuwiki})}
        ${kpiCard({code:"spatial",label:"공간 배치 완료율",primary:pct(w.spatial.percentage),detail:`${value(w.spatial.done)} / ${value(w.spatial.total)} · 잔여 ${value(w.spatial.remaining)}`,drilldown:kd.spatial})}
      </section>

      <nav class="dashboard-distribution-index" aria-label="문명 분포 바로가기">
        <strong>문명 분포</strong>
        <button type="button" data-dashboard-section="dashboardDomainDistribution" aria-controls="dashboardDomainDistribution">대표 분야</button>
        <button type="button" data-dashboard-section="dashboardEraRegionDistribution" aria-controls="dashboardEraRegionDistribution">시대·권역</button>
        <button type="button" data-dashboard-section="dashboardPolityDistribution" aria-controls="dashboardPolityDistribution">정치체</button>
      </nav>

      <section class="dashboard-panel card">
        <div class="dashboard-panel-head"><div><p class="eyebrow">검토 필요</p><h3>지금 처리할 대상</h3></div><span>기준 원본에서 파생</span></div>
        <div class="dashboard-issue-grid">
          ${a.items.map(attentionButton).join("")}
        </div>
        <div class="dashboard-progress-meta">
          <span>확인된 미완료 건 <b>${value(a.known_outstanding_checks)}</b></span>
          <span>영향 인물 <b>${value(a.known_affected_persons)}</b></span>
          <span>${a.complete ? "전체 범주 확인됨" : `부분 집계 · ${value(a.available_categories)}/${value(a.total_categories)} 범주만 대상 집합 확인`}</span>
        </div>
      </section>

      <section id="dashboardRuntimeExclusionTargets" class="dashboard-panel card dashboard-runtime-exclusion-targets" aria-label="런타임 제외 활동 대상" hidden>
        <div class="dashboard-panel-head"><div><p class="eyebrow">런타임 제외 대상</p><h3>런타임 제외 활동</h3></div><span>${runtimeExclusions?.available ? `${value(runtimeExclusions.total_count)} 활동` : "원본 확인 불가"}</span></div>
        ${runtimeExclusionTargetsMarkup(runtimeExclusions)}
        <div class="dashboard-progress-meta">
          <span>현재 활성 빌드의 변경 불가능한 제외 목록</span>
          <span>${runtimeExclusions?.compiled_at ? escapeHtml(formatTimestamp(runtimeExclusions.compiled_at)) : "빌드 시각 —"}</span>
        </div>
      </section>

      <section class="dashboard-main-grid">
        <article class="dashboard-panel card">
          <div class="dashboard-panel-head"><div><p class="eyebrow">작업 진행 현황</p><h3>작업 진행</h3></div><span>실데이터 기준</span></div>
          <div class="dashboard-progress-list">
            ${segmentedProgressRow("대표 분야 분류", w.domain, "8개 대표 분야 + 미분류 상태를 전체 인물 대비 표시", domainWorkSegments, { doneLabel:"배정 완료", remainingLabel:"미분류" })}
            ${namuwikiProgressRow(w.namuwiki)}
            ${segmentedProgressRow("공간 배치 준비", w.spatial, "배치 완료와 미해결 사유를 전체 Activity 대비 표시", spatialWorkSegments, {
              doneLabel:"배치 완료",
              remainingLabel:"미해결",
              extraMeta:[
                { label:"검토 대기", value:w.spatial?.review, unit:"정치체" },
                { label:"대권역만", value:w.spatial?.macro_only, unit:"정치체" }
              ]
            })}
            ${segmentedProgressRow("활동 연결", w.runtime_activity, "활동 연결 유무를 전체 인물 대비 표시", activityWorkSegments, { doneLabel:"연결 완료", remainingLabel:"미연결" })}
          </div>
        </article>

        <article class="dashboard-panel card">
          <div class="dashboard-panel-head"><div><p class="eyebrow">데이터 품질</p><h3>구조·예외 상태</h3></div><span>중복 지표 제외</span></div>
          <div class="dashboard-issue-grid">
            <button type="button" data-dashboard-quality="spatial_unresolved" aria-controls="dashboardQualityTargets" aria-expanded="false"${qd.spatial_unresolved?.drilldown_available ? "" : " disabled"}><span>공간 배치 미해결</span><strong>${value(q.spatial_unresolved)}</strong></button>
            <button type="button" data-dashboard-quality="spatial_review" aria-controls="dashboardQualityTargets" aria-expanded="false"${qd.spatial_review?.drilldown_available ? "" : " disabled"}><span>공간 배치 검토 대기</span><strong>${value(q.spatial_review)}</strong></button>
            <button type="button" data-dashboard-quality="no_runtime_activity"${qd.no_runtime_activity?.drilldown_available ? "" : " disabled"}><span>활동 연결 없음</span><strong>${value(q.no_runtime_activity)}</strong></button>
            <button type="button" data-dashboard-quality="non_timeline_registry" aria-controls="dashboardQualityTargets" aria-expanded="false"${qd.non_timeline_registry?.drilldown_available ? "" : " disabled"}><span>비연대표 등록</span><strong>${value(q.non_timeline_registry)}</strong></button>
          </div>
          <div id="dashboardQualityTargets" class="dashboard-quality-targets" hidden aria-live="polite"></div>
        </article>
      </section>

      <section class="dashboard-panel card" aria-label="데이터 완성도 행렬">
        <div class="dashboard-panel-head"><div><p class="eyebrow">데이터 완성도</p><h3>축별 완성도</h3></div><span>인물 3항목 · 활동 3항목</span></div>
        ${completenessTable(completeness)}
        <div id="dashboardCompletenessActivityTargets" class="dashboard-activity-completeness-targets" hidden aria-live="polite"></div>
        <div class="dashboard-progress-meta">
          <span>인물과 활동 단위는 합산하지 않음</span>
          <span>— = 기준 원본 확인 불가</span>
        </div>
      </section>

      <section class="dashboard-lower-grid" aria-label="미완료 사유">
        ${incompleteCards.length
          ? incompleteCards.map(([code,label,item]) => breakdownCard(code,label,item)).join("")
          : '<article class="dashboard-panel card"><div class="dashboard-panel-head"><div><p class="eyebrow">미완료 사유</p><h3>미완료 원인 없음</h3></div><span>0</span></div></article>'}
      </section>

      <section class="dashboard-panel card" aria-label="최근 프로젝트 변경 타임라인">
        <div class="dashboard-panel-head"><div><p class="eyebrow">최근 변경 이력</p><h3>최근 추적 변경 타임라인</h3></div><span>${timeline.available ? `${value(timeline.event_count)}건 기록 · ${value(timeline.total_change_count)}건 변경` : "원본 확인 불가"}</span></div>
        ${timeline.available
          ? (timeline.entries.length
            ? `<div class="dashboard-timeline">${timeline.entries.map(recentTimelineEntry).join("")}</div>`
            : '<div class="dashboard-heatmap-unavailable">현재 추적 원장에 표시할 변경이 없습니다.</div>')
          : '<div class="dashboard-heatmap-unavailable">최근 변경 기준 원본을 확인할 수 없습니다.</div>'}
        <div class="dashboard-timeline-summary">${timeline.available ? recentTimelineSummary(timeline) : ""}</div>
        <div class="dashboard-progress-meta">
          <span>인물 단위 ${timeline.available ? value(timeline.person_scoped_count) : "—"} · 프로젝트 전체 ${timeline.available ? value(timeline.project_wide_count) : "—"}</span>
          <span>추적 원본 ${escapeHtml((rd.tracked_sources || []).map(mutationKindLabel).join(" · ") || "—")}</span>
          <span>${rd.gaps?.length ? `추적 누락 · ${escapeHtml(rd.gaps.map(reasonLabel).join(", "))}` : "추적 범위 확인 완료"}</span>
        </div>
      </section>

      <section class="dashboard-lower-grid">
        <article id="dashboardDomainDistribution" class="dashboard-panel card" tabindex="-1" aria-label="대표 분야 분포">
          <div class="dashboard-panel-head"><div><p class="eyebrow">인물 대표 분야</p><h3>대표 분야 분포</h3></div><span>전체 등록 인물 대비 · 분야 8색 체계 적용</span></div>
          <div class="dashboard-domain-list">${domainRows}</div>
          <div class="dashboard-progress-meta"><span>전체 인물 <b>${value(domainTotal)}</b>명</span><span>미분류 <b>${value(w.domain.remaining)}</b>명</span><span>— = 원본 확인 불가 또는 분모 없음</span></div>
        </article>
      </section>

      <section id="dashboardEraRegionDistribution" class="dashboard-panel card" tabindex="-1" aria-label="시대별·권역별 활동 분포">
        <div class="dashboard-panel-head"><div><p class="eyebrow">시대·권역별 분포</p><h3>시공간 활동 분포</h3></div><span>${heatmap.available ? `배치 ${value(heatmap.placed_activity_count)} · 미해결 ${value(heatmap.unresolved_activity_count)}` : "원본 확인 불가"}</span></div>
        ${heatmapTable(heatmap)}
        <div class="dashboard-progress-meta">
          <span>10개 시대 구간 × 공간 대권역 · 색 농도는 시대별 비중 기준</span>
          <span>한 활동은 같은 시대·권역에서 1회 집계하며, 여러 시대에 걸치면 각 시대에 각각 집계</span>
        </div>
      </section>

      <section id="dashboardPolityDistribution" class="dashboard-panel card" tabindex="-1" aria-label="정치체별 인물과 활동 집중도">
        <div class="dashboard-panel-head"><div><p class="eyebrow">정치체 집중도</p><h3>정치체별 인물 집중도</h3></div><span>현재 인물 런타임에서 즉시 파생</span></div>
        ${polityConcentrationMarkup(polityConcentration)}
      </section>

      <section class="dashboard-panel card" aria-label="시스템 및 운영 환경 상태">
        <div class="dashboard-panel-head"><div><p class="eyebrow">시스템·운영 환경</p><h3>현재 실행 환경</h3></div><span>${sys.available ? "배포 식별 정보" : "식별 정보 없음"}</span></div>
        <div class="dashboard-source-list">
          ${systemCard("배포 환경",environmentLabel(sys.environment),sys.production_main === true ? "운영 · main" : sys.production_main === false ? "운영/main 조합 아님" : "환경 판정 불가",sys.available ? "ready" : "error")}
          ${systemCard("배포 커밋",sys.git_commit_short,sys.git_commit_ref ? `브랜치 ${sys.git_commit_ref}` : "커밋/브랜치 미확인",sys.git_commit_sha && sys.git_commit_ref ? "ready" : "idle")}
          ${systemCard("실행 인프라",sys.provider,sys.region ? `리전 ${sys.region}` : "리전 미확인",sys.available ? "ready" : "error")}
          ${systemCard("공통 원본",sys.source_health.ready == null ? null : `${sys.source_health.ready}/${sys.source_health.total}`,sys.source_health.available ? `오류 ${sys.source_health.errors} · 확인 중 ${sys.source_health.loading}` : "원본 상태 미확인",sys.source_health.errors > 0 ? "error" : sys.source_health.available ? "ready" : "idle")}
        </div>
        <div class="dashboard-progress-meta">
          <span>${sys.identity_complete ? "배포 식별 완료" : "배포 식별 일부 미확인"}</span>
          <span>배포 식별 정보와 CI 상태는 별도</span>
        </div>
        ${sourceIssues.length ? `<div class="dashboard-source-issues" aria-label="비정상 원본 상세">
          <p class="eyebrow">원본 조회 문제</p>
          <div class="dashboard-source-list">${sourceIssues.map(sourceCard).join("")}</div>
        </div>` : ""}
      </section>

      <section class="dashboard-panel card" aria-label="원본 등록에서 런타임까지 게시 과정">
        <div class="dashboard-panel-head"><div><p class="eyebrow">원본 등록 → 빌드 → 런타임</p><h3>게시 파이프라인</h3></div><span>${publication?.sealed ? `빌드 원장 ${escapeHtml(formatTimestamp(publication.compiled_at))}` : "빌드 상태 확인"}</span></div>
        ${publicationFunnelMarkup(publication)}
        <div class="dashboard-progress-meta">
          <span>현재 원본 등록 자료와 런타임 빌드 기록을 구분해 표시</span>
          <span>런타임 제외는 인물이 아닌 활동 단위</span>
        </div>
      </section>

      <section class="dashboard-panel card" aria-label="런타임 직전 활성화 대비 변화와 집계 불일치">
        <div class="dashboard-panel-head"><div><p class="eyebrow">런타임 변화·불일치</p><h3>직전 활성화 대비 변화</h3></div><span>${runtimeDelta?.available ? (runtimeDelta.drift ? "불일치 감지" : runtimeDelta.comparison_available ? "활성화 비교" : "최근 활성화 확인") : "활성화 이력 확인"}</span></div>
        ${runtimeDeltaDriftMarkup(runtimeDelta)}
        <div class="dashboard-progress-meta">
          <span>직전 운영 상태는 빌드 시각이 아닌 런타임 활성화 이력 순서로 판정</span>
          <span>증감 단위는 활동 · 재활성화도 별도 이력으로 보존</span>
        </div>
      </section>

      <section class="dashboard-panel card" aria-label="기준 원본 갱신 시각과 읽기 시각">
        <div class="dashboard-panel-head"><div><p class="eyebrow">원본 갱신 시각</p><h3>원본 시각 추적</h3></div><span>원본 시각 ${value(freshness.data_timestamp_known)}/${value(freshness.total_sources)} 확인</span></div>
        ${sourceFreshnessTable(freshness)}
        <div class="dashboard-progress-meta">
          <span>원본 갱신 시각과 브라우저 마지막 읽기 시각을 구분</span>
          <span>갱신 시각 미제공 원본은 — · 최신/지연 상태를 임의 판정하지 않음</span>
        </div>
      </section>

      <section class="dashboard-tools card">
        <div><p class="eyebrow">작업 화면</p><h3>작업 화면</h3><p>바로가기는 관제 정보 아래의 보조 기능으로만 둡니다.</p></div>
        <div class="dashboard-tool-actions">
          <button type="button" class="btn" data-dashboard-route="persons">인물</button>
          <button type="button" class="btn" data-dashboard-route="spacetime">시공간 인물도</button>
          <a class="btn" href="./admin.html">데이터 관리자</a>
        </div>
      </section>
    </section>`;

    root.querySelector("#atlasDashboardRefresh")?.addEventListener("click", () => refresh({ force:true }));
    root.querySelectorAll("[data-dashboard-section]").forEach((button) => button.addEventListener("click", () => {
      const section = root.querySelector("#" + button.dataset.dashboardSection);
      if (!section) return;
      section.focus({preventScroll:true});
      section.scrollIntoView({block:"start",behavior:"instant"});
    }));
    root.querySelectorAll("[data-dashboard-kpi]").forEach((button) => button.addEventListener("click", () => {
      const item = kd?.[button.dataset.dashboardKpi];
      if (!item?.available || item.route !== "persons") return;
      window.ATLAS_MAIN_AUTHORITY_NAV?.showDomain?.("persons");
      if (item.mode === "all_persons") {
        window.ATLAS_PERSON_MAIN?.clearDashboardFilter?.();
        return;
      }
      if (!Array.isArray(item.person_ids) || !item.person_ids.length) return;
      window.ATLAS_PERSON_MAIN?.setDashboardFilter?.({
        code:`kpi_${item.code}`,
        label:item.label,
        personIds:item.person_ids
      });
    }));
    root.querySelectorAll("[data-dashboard-breakdown]").forEach((button) => button.addEventListener("click", () => {
      const groupCode = button.dataset.dashboardBreakdown;
      const reasonCode = button.dataset.dashboardBreakdownReason;
      const item = b?.[groupCode];
      const row = item?.rows?.find((candidate) => candidate.code === reasonCode);
      if (item?.unit !== "person" || !Array.isArray(row?.person_ids) || !row.person_ids.length) return;
      window.ATLAS_MAIN_AUTHORITY_NAV?.showDomain?.("persons");
      window.ATLAS_PERSON_MAIN?.setDashboardFilter?.({
        code:`breakdown_${groupCode}_${String(reasonCode || "unknown").toLowerCase()}`,
        label:row.label || reasonCode || "미완료 사유",
        personIds:row.person_ids
      });
    }));
    root.querySelectorAll("[data-dashboard-completeness]").forEach((button) => button.addEventListener("click", () => {
      const item=completeness?.rows?.find((row)=>row.code === button.dataset.dashboardCompleteness);
      if (!item?.drilldown_available) return;
      if (item.unit === "activity" && Array.isArray(item.activity_targets) && item.activity_targets.length) {
        const panel=root.querySelector("#dashboardCompletenessActivityTargets");
        if (!panel) return;
        root.querySelectorAll('[data-dashboard-completeness][aria-expanded="true"]').forEach((control)=>control.setAttribute("aria-expanded","false"));
        panel.innerHTML=completenessActivityTargetsTable(item);
        panel.hidden=false;
        button.setAttribute("aria-expanded","true");
        panel.scrollIntoView?.({ block:"nearest", behavior:"smooth" });
        return;
      }
      if (item.unit !== "person" || !Array.isArray(item.person_ids) || !item.person_ids.length) return;
      const panel=root.querySelector("#dashboardCompletenessActivityTargets");
      if (panel) panel.hidden=true;
      window.ATLAS_MAIN_AUTHORITY_NAV?.showDomain?.("persons");
      window.ATLAS_PERSON_MAIN?.setDashboardFilter?.({
        code:`completeness_${item.code}`,
        label:`${item.label} 미완료`,
        personIds:item.person_ids
      });
    }));
    root.querySelectorAll("[data-dashboard-attention]").forEach((button) => button.addEventListener("click", () => {
      const item = a.items.find((row) => row.code === button.dataset.dashboardAttention);
      if (!item?.available) return;
      if (item.code === "runtime_exclusion" && Array.isArray(item.activity_targets)) {
        const panel=root.querySelector("#dashboardRuntimeExclusionTargets");
        if (!panel) return;
        panel.hidden=false;
        button.setAttribute("aria-expanded","true");
        panel.scrollIntoView?.({ block:"nearest", behavior:"smooth" });
        return;
      }
      if (!Array.isArray(item.person_ids) || !item.person_ids.length) return;
      window.ATLAS_MAIN_AUTHORITY_NAV?.showDomain?.("persons");
      window.ATLAS_PERSON_MAIN?.setDashboardFilter?.({
        code:item.code,
        label:item.label,
        personIds:item.person_ids
      });
    }));
    root.querySelectorAll("[data-polity-sort]").forEach((button) => button.addEventListener("click", () => {
      const metric=button.dataset.politySort;
      root.querySelectorAll("[data-polity-sort]").forEach((control) => control.setAttribute("aria-pressed",String(control === button)));
      root.querySelectorAll("[data-polity-ranking]").forEach((ranking) => {
        ranking.hidden=ranking.dataset.polityRanking !== metric;
      });
    }));
    root.querySelectorAll("[data-dashboard-polity-id]").forEach((button) => button.addEventListener("click", () => {
      const polityId=button.dataset.dashboardPolityId;
      const rows=[...(polityConcentration?.top_by_persons || []),...(polityConcentration?.top_by_activities || [])];
      const row=rows.find((candidate) => candidate.polity_id === polityId);
      if (!row || !Array.isArray(row.person_ids) || !row.person_ids.length) return;
      window.ATLAS_MAIN_AUTHORITY_NAV?.showDomain?.("persons");
      window.ATLAS_PERSON_MAIN?.setDashboardFilter?.({
        code:`polity_${row.polity_id}`,
        label:`${row.polity_display_name} 연결 인물`,
        personIds:row.person_ids
      });
    }));

    root.querySelectorAll("[data-dashboard-quality]").forEach((button) => button.addEventListener("click", () => {
      const code=button.dataset.dashboardQuality;
      const item=qd?.[code];
      if (!item?.drilldown_available) return;
      if (item.unit === "person" && Array.isArray(item.person_ids)) {
        window.ATLAS_MAIN_AUTHORITY_NAV?.showDomain?.("persons");
        window.ATLAS_PERSON_MAIN?.setDashboardFilter?.({
          code:`quality_${code}`,
          label:qualityLabel(code),
          personIds:item.person_ids
        });
        return;
      }
      const panel=root.querySelector("#dashboardQualityTargets");
      if (!panel) return;
      root.querySelectorAll('[data-dashboard-quality][aria-expanded]').forEach((other)=>other.setAttribute("aria-expanded","false"));
      panel.innerHTML=qualityTargetsTable(code,item);
      panel.hidden=false;
      button.setAttribute("aria-expanded","true");
      panel.scrollIntoView?.({ block:"nearest", behavior:"smooth" });
    }));

    root.querySelectorAll("[data-dashboard-route]").forEach((button) => button.addEventListener("click", () => {
      if (button.dataset.dashboardRoute === "persons") window.ATLAS_PERSON_MAIN?.clearDashboardFilter?.();
      window.ATLAS_MAIN_AUTHORITY_NAV?.showDomain?.(button.dataset.dashboardRoute);
    }));
  }

  function settledValue(result) { return result?.status === "fulfilled" ? result.value : null; }

  async function refresh({ force = false } = {}) {
    const root = mountedRoot;
    if (!root?.isConnected) return;
    const serial = ++requestSerial;
    renderLoading(root);

    const [persons, domains, spatial, recentDelta, systemIdentity, runtimePublication, runtimeExclusions] = await Promise.allSettled([
      store.loadPersons({ force }),
      store.loadPersonDomains({ force }),
      store.loadSpatialIndex({ force }),
      store.loadRecentDelta({ force }),
      store.loadSystemIdentity({ force }),
      store.loadRuntimePublication({ force }),
      store.loadRuntimeExclusions({ force })
    ]);
    if (serial !== requestSerial || root !== mountedRoot || !root.isConnected) return;

    const personResult = settledValue(persons);
    if (!personResult) {
      root.innerHTML = `<section class="dashboard-control-center atlas-ornament-v3"><article class="dashboard-error card"><h2>인물 기준 원본을 읽지 못했습니다.</h2><p>${escapeHtml(persons.reason?.message || persons.reason || "unknown")}</p><button id="atlasDashboardRetry" class="btn" type="button">다시 시도</button></article></section>`;
      root.querySelector("#atlasDashboardRetry")?.addEventListener("click", () => refresh({ force:true }));
      return;
    }

    const snapshot = model.buildDashboardSnapshot({
      personResult,
      domainResult:settledValue(domains),
      spatialIndex:settledValue(spatial),
      recentDeltaResult:settledValue(recentDelta),
      systemIdentityResult:settledValue(systemIdentity),
      runtimePublicationResult:settledValue(runtimePublication),
      runtimeExclusionsResult:settledValue(runtimeExclusions),
      sourceStates:store.sourceStates()
    });
    renderSnapshot(root, snapshot);
  }

  function mount(root) {
    if (!root) return;
    mountedRoot = root;
    refresh();
  }

  window.ATLAS_DASHBOARD = Object.freeze({ mount, refresh });
})();