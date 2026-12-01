# ATLAS 전 프로젝트 차세대 업그레이드 개발 로드맵

> **기록일:** 2026-11-20 KST  
> **상태:** USER-REQUESTED ROADMAP RECORDED — 기획 저장 완료 / 신규 기능의 자동 실행 승인은 아님  
> **범위:** Person · Polity · Place · Source · 역사적 관계 · 시공간 · 지도 · UI · 역사 초상 · AI · 데이터 등록 · 자동개발 · 성능/운영  
> **총괄 진입점:** [ATLAS_CURRENT_WORKSTREAMS.md](ATLAS_CURRENT_WORKSTREAMS.md)  
> **현행 UI 실행계획:** [ATLAS_UI_DELIVERY_PLAN.md](ui/ATLAS_UI_DELIVERY_PLAN.md) · [ATLAS_UI_DEVELOPMENT_EXECUTION_PLAN.md](ui/ATLAS_UI_DEVELOPMENT_EXECUTION_PLAN.md) · [UI #1896](https://github.com/JezCH/atlas-person-db/issues/1896)

## 0. 목적과 문서의 권한

ATLAS를 단순 세계사 인물 DB가 아니라 **인류 문명의 시간·공간·인물·정치체·사건·문화의 검증된 관계를 탐험하는 역사 지식 아틀라스**로 발전시킨다. 새 기능의 수가 아니라 **실서비스에서 완결된 역사 탐험 경험, 기록의 정확성, 운영 지속성**으로 성과를 평가한다.

이 문서는 2026-11-20 사용자 요청으로 **기존 구상 전체를 프로젝트 개발계획에 영속적으로 저장**하는 계획 문서다. **기획 저장은 신규 기능 개발·데이터 변경·사용자 승인·Production 수용과 별개다.** 구현 허가는 기존 승인된 정확한 범위(UI-01~07, 사용자 선택 등록 등)에 한한다. 신규 제품 기능, Event/Work/Institution 스키마, 역사 지도 P14, 대량 초상, 공개 API, 외부 과금은 별도 범위 결정/승인이 필요하다.

**규범 우선순위:** 사용자 최신 명시 지시 및 WORK_EXECUTION.md / ATLAS_REQUIREMENTS.md / ARCHITECTURE_INVARIANTS.md / DATA_MODEL.md / 개별 정식 원장 > 현행 UI 실행계획·사용자 승인 > 이 로드맵의 후보 제안. 이미 종결한 기능을 옛 문서로 다시 활성화하지 않으며, GitHub Issue나 이 문서를 canonical 역사 데이터 원본으로 취급하지 않는다.

**불변조건:** Source-backed history; Person/Polity identity 분리; Authoring → Compile → Runtime; AI non-authoritative reviewed proposals only; time certainty/calendar·historicity 구분; 시공간 stable world X / historical Y 불변·연속 세계·세계 권역 비율 고정·semantic LOD·X/Y 통합 카메라 보존; 분야색 8개 전역 의미 보존; 메인 Person 표는 초상 카드로 대체하지 않음; 사용자 승인 없는 파괴적 데이터 변경·P14 재개·유료 API/계정 업그레이드·Vercel Sandbox 사용 금지.

## 1. 2026-11-20 출발점 — 실제 상태를 재확인할 것

- **코어 기반:** 정규화 Person·Activity·Polity·Source, Authoring/Compile/Runtime 및 canonical writer 재사용. CORE 재개발 금지.
- **UI 이미 개발/병합:** 인물·정치체 상세 가독성, Meanwhile 전체 전개·권역/정치체 필터·연도 이동, Person↔Spacetime 탐색, 2인 Activity 비교·탐색 상태 복원 등의 최근 병합이 있음([#2738](https://github.com/JezCH/atlas-person-db/pull/2738), [#2747](https://github.com/JezCH/atlas-person-db/pull/2747), [#2748](https://github.com/JezCH/atlas-person-db/pull/2748), [#2753](https://github.com/JezCH/atlas-person-db/pull/2753)). **MERGED와 Production/BROWSER/USER 수용은 구별**하고 #1896에서 최신 점검한다.
- **정치체/Place/Source 선행 이슈:** [Polity #1895](https://github.com/JezCH/atlas-person-db/issues/1895), [Place #2476](https://github.com/JezCH/atlas-person-db/issues/2476), [Source #2478](https://github.com/JezCH/atlas-person-db/issues/2478). 2026-10-11 보호된 DB 감사에서 PlaceFunction live 0건 vs 이전 backfill 23건 기록 충돌, URL 공유 Source 83군/197UUID, live/retired 충돌 등은 **당시 증거**다. 최신 Production에서 해결 여부와 승인 경계를 확인하기 전 미완료 수치를 확정하지 않는다.
- **데이터 등록:** 사용자 승인된 코호트만 정해진 canonical 경로로 처리. 기존 [#1375](https://github.com/JezCH/atlas-person-db/issues/1375), [#2545](https://github.com/JezCH/atlas-person-db/issues/2545), [#2619](https://github.com/JezCH/atlas-person-db/issues/2619)를 최신 상태로 참조. 후보 대기열을 임의 등록하지 않는다.
- **비용/자동개발:** [#2499](https://github.com/JezCH/atlas-person-db/issues/2499)의 FOT 근본 원인 미확정. 기존 하루 8회 총괄 예약 재활용; 예약 실행됨 ≠ 실개발 완료. Work/GitHub/CI의 실제 권한과 출력만 근거로 삼는다.
- **P14 Territory/Geometry:** PARKED. 대량 초상화 생성 역시 자동 실행 범위 아님.


### 2026-11-20 확정 구현 체크포인트 — 최신 개발 결과와 남은 인수

| 구분 | 실제 반영된 결과 | 확인된 증거 | 남은 작업 |
| --- | --- | --- | --- |
| UI-01 모바일 인물표 | 3열 압축 대신 2단 역사 정보 정렬 · [#2756](https://github.com/JezCH/atlas-person-db/pull/2756) | **MERGED** `819dac467e6ed7379203fdc9883cd68d469c3b91` | 최신 버전의 390/600px 이름·Activity·연대 정렬, 다중 활동, 사용자 판독 수용 |
| UI-06B 경로 | Person→Spacetime 기존 UUID 이동 · [#2725](https://github.com/JezCH/atlas-person-db/pull/2725), native History 검증 보정 · [#2761](https://github.com/JezCH/atlas-person-db/pull/2761) | **둘 다 MERGED**; #2761 `37728737448d3e71e07b0bcc7cbcac41096c41b5` (**테스트 코드**, 신규 UX 구현 아님) | **실제 브라우저**에서 다른 Person 방문 후 Back/Forward/새로고침·Activity 출발 연도·검색·카메라 복원, 원래와 다른 Person 진입 증거 확인 |
| UI-07 비교 결과 발견 | 두 번째 Person 선택 시 새 비교 결과로 자동 스크롤 + 키보드 초점; History restore 때 무단 초점 이동 금지 · [#2760](https://github.com/JezCH/atlas-person-db/pull/2760) | **CI PASS** [#44668346374](https://github.com/JezCH/atlas-person-db/actions/runs/44668346374), **MERGED** `c0c438be908390353cb47d7146e3c451466e9b22`, **Vercel READY** `dpl_8u4mUvzUwMkZEaoqnPjcuCNdkcJg` exact SHA/공식 alias | PC/390px 비교 완성 직후 실제 scroll/focus; Back/Forward는 focus steal 없는지 **브라우저 수용 미확인** |
| UI-02 모바일 Person 상세 | **초상 미등록** 때 약 230×288px의 장식성 4:5 빈 프레임을 간결한 상태문으로 대체, 이름·연대·역사 탐색 버튼을 먼저 보여줌; 실제 등록 초상 유지 · [#2762](https://github.com/JezCH/atlas-person-db/pull/2762) | **CI PASS** [#44683878773](https://github.com/JezCH/atlas-person-db/actions/runs/44683878773), **MERGED** `c28559726c13bb171647cdfccbd38ee726463e5d`, **Vercel READY** `dpl_Fnv2vdfd2aNgxArpcaHB9jjSpAGP` exact SHA/공식 alias | 390/600px **실브라우저**에서 무초상/유초상 인물 비교, 첫 화면 정보 노출·가로 넘침·Source/Activity 보존 수용 |

**상태 구분:** #2760/#2762의 SOURCE/CI/MERGED/PRODUCTION_READY_EXACT_SHA는 확인했다. Production READY·alias는 HTTP 200 실제 본문 검사나 실브라우저 PC/모바일 수용과 **다르며, 이번 확인 시점 두 PR의 BROWSER_ACCEPTED / USER_VISUAL_APPROVED는 아직 미확인**이다. 이전 [#2749/#2750](https://github.com/JezCH/atlas-person-db/pull/2750)의 390px 모바일 비교 Chrome PASS는 **그 당시 SHA**의 증거이므로 신규 #2760 초점 UX 수용으로 재사용하지 않는다.

**다음 실행 우선순위(기존 UI #1896 범위):** ① 기존 exact-SHA Chromium/브라우저 수단으로 위 2건의 실제 화면 수용을 먼저 종결한다. ② 이미 병합된 #2761 deep History 검사기는 수동 Production 여정 실행·실제 결과가 남아 있어 별도 확인한다. ③ UI-01~07의 현재 미수용 화면만 증상별 수정하되 정상 부분·완료 코드(#2725/#2756/#2760/#2762)를 다시 구현하지 않는다. ④ UI 정보 완전성·Dashboard/Admin·A11Y는 기존 [UI 실행계획](ui/ATLAS_UI_DEVELOPMENT_EXECUTION_PLAN.md)과 [#1896](https://github.com/JezCH/atlas-person-db/issues/1896)의 승인 범위 내에서 진행한다. 새 UI 주제/P14/대량 초상·스키마·과금은 별도 승인 대상이다.


## 1A. Production 차단 이후 전체 통합 실행계획 — 2026-11-20

> **성격:** 10월 Vercel 402 이후 밀린 개발, 복구 후 실제 완료, 남은 작업, 장기 구상을 **현재 기존 owner와 실행 계약**에 연결한 포트폴리오. 별도의 DB 원장/신규 예약이나 자동 발주 목록이 아니다. 매 회차 owner Issue·현행 main·실제 Production을 우선하며, 계획 저장은 신규 기능·데이터·삭제·과금·PARKED 해제 승인과 다르다.

### 1A-1. 복구 결과와 완료·미완료 구분

| 단계 | 확인된 결과 | 실행상 의미 |
| --- | --- | --- |
| 2026-10 Hobby 정지 | 402 / Fast Origin Transfer 10.19GB/10GB. Sandbox CPU 초과는 별도 경위 | 당시 79커밋 및 복구 PR 장부를 현재 미배포로 재실행하지 않는다 |
| 2026-11-16 #2629/#2630 | ignored build 누락 수정, 기존 6개 기능 패치 실서비스 출고/READY | 이미 출고한 동일 파일을 재병합·재배포하지 않는다 |
| 2026-11-17~19 | 사용자 승인된 일부 Person의 canonical commit·Compile·readback, 인물 탐험 UI-01~07 진전, #2699 Person deep-link 전체 목록 다운로드 제거 | 완료된 request_id와 사용자 기능을 다시 만들지 않는다 |
| 2026-11-20 #2776/#2781 | 시공간표 개선 MERGED·Production READY, [#2781 실Chrome 인수 PASS](https://github.com/JezCH/atlas-person-db/issues/1896#issuecomment-7037151233) | 보이는 rail/label 43/43, Place 20원본→14그룹/글로벌 겹침 0. **이름표 37개 경계 초과** 및 사용자 시각 수용은 별도 |
| #2783 | 선택 인물 label-rail connector 변경 PR OPEN; latest head/CI는 시작 시 재조회 | 병합/배포/Chrome 미완료를 PASS로 올리지 않음 |

### 1A-2. 12개 영역 통합 포트폴리오

| 우선순위·분야 | 구체적 다음 작업 | 공식 owner / 실제 종결 조건 |
| --- | --- | --- |
| **P0 ① 시공간** | #2783 현행 head와 충돌 점검→승인된 병합·배포·실Chrome. 이어 500% 이름표 43개 중 37개의 하위권역 경계 초과/connector 해석을 실제 측정한 조건에서 개선. 확대·모바일과 Inspector 검증 | [UI #1896](https://github.com/JezCH/atlas-person-db/issues/1896) · UI-03/VIS-02. 역사적 X/Y·권역비·LOD·Activity/Source 불변; 사용자 시각 승인 별도 |
| **P0 ② 전체 UI** | 기병합 #2756/#2760/#2761/#2762/#2774/#2777/#2778의 미수용 PC·390/600px 실제 여정만 확인. 명부/Detail/Polity 검색/비교/Dashboard/모바일/키보드/전역 CSS 결함만 수리 | [UI #1896](https://github.com/JezCH/atlas-person-db/issues/1896) · [VIS-00~07](ui/ATLAS_UI_DEVELOPMENT_EXECUTION_PLAN.md). 같은 현재 SHA의 브라우저 결과·최종 사용자 수용 |
| **P0 ③ UI 정보 완전성** | Main/Runtime/Admin의 Person–Activity Relation·Role·기간 근거·uncertainty·Source 서지·Polity lifecycle·초상 provenance/authoring history 대조 | [UI #1896](https://github.com/JezCH/atlas-person-db/issues/1896) · [정보 노출 계약](ui/UI_INFORMATION_COVERAGE.md). DONE/PARTIAL/MISSING/STALE/INTENTIONALLY_NOT_EXPOSED 분류, 관리자 비밀 보존 |
| **P0 ④ Place·Function** | 과거 13 Polities/20 Places/27 Sources/23 Functions의 승인·Source·현재 정확한 DB 재고 재검토. 기존 assert_place/Function writer 재사용 | [Place #2476](https://github.com/JezCH/atlas-person-db/issues/2476). 과거 0 live PPF와 이후 공개 Place 검색 0은 당시 증거. 승인된 Source→Place→Function에만 canonical commit/Compile/readback |
| **P0 ⑤ Source** | Edward VIII 바하마·Charles I 스코틀랜드/아일랜드 왕위·Richard III 호국경의 Source/claim 손상 정정, 그 외 URL 공유 83군/197 UUID는 주장별 검토 | [Source #2478](https://github.com/JezCH/atlas-person-db/issues/2478). #2705는 재발 방지지 기존 오류 복구가 아님. 같은 URL만으로 merge/삭제 금지 |
| **P0/P1 ⑥ Polity** | 75개 seed의 마지막 확인 67 종결/8 검토를 최신 Registry로 재확인. 역사적 family/rupture 8건을 각각 판정. 일본 live 3개/Activity12 vs tombstone3 해결은 분리 | [Polity #1895](https://github.com/JezCH/atlas-person-db/issues/1895)·[일본 #2479](https://github.com/JezCH/atlas-person-db/issues/2479). #2547 DO NOT MERGE, tombstone 삭제/retirement 별도 승인 |
| **P0/P1 ⑦ Person 등록** | 선택 62등록+14대기(#2545), 작가60등록+15대기(#2619), YouTube 48선택(#2589), #2549의 94후보/125요청 초안, 러시아 내전 초안(#2550), Roy Bates(#2626) 등을 현재 Production UUID·별칭 기준으로 중복 대조 | [Apply #1375](https://github.com/JezCH/atlas-person-db/issues/1375)·[후보 #1374](https://github.com/JezCH/atlas-person-db/issues/1374). **숫자 합산 금지**. 대기 전용은 Person 신규 생성 금지. Authoring/Compile/Runtime 확인, #2570 pre-Production HOLD |
| **P1 ⑧ 레거시 인물 품질** | 실존/전설·비연대표·연대 불확실성·기등록 중복/오래된 Domain·Spatial·NamuWiki와 실제 잔여 정합성. 과거 제거 판정 33명은 정확한 현재 영향/승인 분리 | Person 원본 감사 + #1375. 삭제·퇴역은 사용자 별도 명확한 승인 없이 금지 |
| **P1 ⑨ Spatial** | 신규 Polity·Place와 실제 잔여의 placement/Source 및 정밀도 검토, 고정 수도 근거 없으면 reviewed_hold | #1895/#2476. 표시용 Place header와 역사적 PlaceFunction 분리, 완료된 옛 Spatial residual 전수 재실행 금지 |
| **P1 ⑩ 자동개발 총괄** | 기존 예약·Codex/GitHub 도구로 승인된 독립 작업의 실개발·검증·종결을 연속 처리. 이미 병합된 #2780/#2782 결함 패치 재시도 금지 | [총괄 #2627](https://github.com/JezCH/atlas-person-db/issues/2627)·[#2603](https://github.com/JezCH/atlas-person-db/issues/2603). 예약 completed ≠ 개발 완료; 실제 자동 병렬 직원 존재를 허위 주장 금지 |
| **P1/P2 ⑪ Production 안전·YouTube 은퇴** | Production READY 유지·Hobby quota 가드, YouTube #2592 코드 폐기 후 live 화면/API 및 남은 DB 자산 read-only 검증/승인 분리 | [비용 #2499](https://github.com/JezCH/atlas-person-db/issues/2499)·[은퇴 #2594](https://github.com/JezCH/atlas-person-db/issues/2594). FOT 과금경로 미확정; 사용자 지시에 따라 능동 원인 재조사는 우선 작업에서 제외. Sandbox/DB DROP 미승인 |
| **PARKED/제안 ⑫ 지도·초상·AI·차세대** | 지도 G1~G8(검증된 Place→수도→사료 기반 영토/시점비교), 고증 초상 dossier/복원, Event/Work/Institution 관계, World Moment·시점 비교·큐레이션·출처 기반 AI·다국어 | 본 문서 §3~4. **P14/대량 초상/새 스키마/유료 AI는 별도 승인 전 구현·DB 작업 금지** |

### 1A-3. 병렬 실행 순서와 의존성

1. **즉시 독립 실행:** UI-03 선택 connector·밀집 이름표, UI-01~07 미수용 여정, Source 오류 3사례 exact-before 준비, 사용자 선택 인물의 최신 기등록 대조, Polity 개별 family 검토. 서로 다른 담당자는 연구·코드·테스트를 병렬화하고 실제 같은 파일·UUID/Runtime writer에서만 짧게 충돌 조정한다.
2. **Place는 증거와 승인부터:** 역사적 23개 계획 행을 무조건 삽입하지 않는다. Source/Place/Polity exact identity와 사료·시기·승인이 맞는 항목만 기존 writer로 적용한다.
3. **Person 등록은 신규/기존/대기/HOLD 분리:** 기존 canonical committed/readback 13명 등 이미 끝난 immutable 요청을 replay하지 않는다. 초안 PR의 CI 성공은 DB 등록이 아니다.
4. **브라우저 수용과 성능:** 인물표→상세→시공간→Meanwhile→비교→History 원위치 여정과 390px·키보드를 대표 실제 데이터로 확인한다. 역사 이름표/활동선/Source가 사라지면 실패다.
5. **추가 승인 단계:** P14 영역, 대량 초상, 새로운 historical entity schema, 유료 API, 승인되지 않은 파괴적 DB 작업은 기존 활성 포트폴리오에서 독립적으로 보류한다. 다른 합법적인 작업을 기다리게 하지 않는다.

### 1A-4. 개별 작업의 완료 계약

매 회차 **owner·task_key·정확한 before-state·변경 자원·실제 source/DB write·focused CI·main SHA·Production 배포 자산 또는 committed Runtime·브라우저/DB readback·독립 사용자 성과·남은 승인/HOLD·다음 재개점**으로 종결을 판단한다. 문서 갱신/PR 생성/CI 요청/자동화 예약 완료만으로 성과를 계수하지 않는다. 같은 리소스가 바뀌면 그 부분만 preflight하고 전체 backlog를 다시 접지 않는다.

## 2. 우선순위와 진행 범위

| 등급 | 작업군 | 재사용/선행조건 | 종결 기준 | 실행 상태 |
| --- | --- | --- | --- | --- |
| P0 | UI-01~07 Production 체감/접근성 수용 | #1896, 기존 코드·테스트·현행 UI 계획 | 실제 PC·모바일 탐색 흐름/가독성 검증, 문제가 있으면 실소스 수정→CI→병합→Production→브라우저 수용 | **기존 승인 실행** |
| P0 | Polity identity·Place·Source 의미 오류 | #1895/#2476/#2478 및 canonical 사료 | 최신 정확한 before-state 기준 수정·Compile·Runtime/DB readback, 파괴적 작업 별도 승인 | **기존 원장에 따른 검토/승인** |
| P0 | Vercel Hobby 사용량·배포 안전 | #2499, quota guard, 기존 캐시/정적 자산 | 과금/전송 원인 증거와 재발 방지, 신규 과금 없음 | **기존 미완료 검토** |
| P0 | 사용자 선택 Person 등록 잔여 | #1375/#2545/#2619와 현재 DB | identity·Source·Domain·NamuWiki·temporal·필요한 Place 확인→Authoring→Compile→Runtime readback | **선택된 범위만** |
| P1 | World Moment 동시대 탐험 동선 정리 | 현재 Meanwhile·인물/정치체 필터·route | 연도→권역→인물→Source/비교→원래 시점 정확히 복귀 | **기존 승인 범위 내 개선 후보** |
| P1 | 시간 2시점 비교(Chronological Split View) | 현재 연도 필터·world X/Y·Runtime | 동일 지리 비율의 두 시점 독립 표시, 부정확한 변화 수치 없음 | **신규 제안/범위 결정 필요** |
| P1 | Civilization Collection/Curated History | 기존 Person/Activity/Polity·공유 URL | 실제 등록 사실만으로 큐레이션 경로와 원래 화면 복귀 | **신규 제안/범위 결정 필요** |
| P1 | Source/certainty 사용자 설명 개선 | 기존 canonical read·UI-02·UI-05 | 근거 주장별 출처, uncertain/approximate/unknown/ongoing의 이해 가능한 표현 | **기존 UI 승인과 겹치는 범위 우선** |
| P2 | Historical Connection/읽기용 관계 탐험 | 검증된 Relation, Source, Place | 직접 근거가 있는 관계만 노출, 동시대=인과 오류 방지 | **신규 제안/범위 결정 필요** |
| P2 | Event/Institution/Work/Technology 등의 객체 확장 | 기존 canonical authority·실제 활용 사례 | 스키마·writer·review·runtime·UI 각각 종료, 자동 대규모 스키마 도입 금지 | **별도 설계·승인** |
| P2 | 무과금 역사 검색/선택형 AI 해설 | Runtime 정확성·Source 클레임 | 규칙·인덱스 기반 기본 경로, AI는 비권위형 해설/제안만 | **별도 범위·비용 승인** |
| P2 | 다국어·교육·공유/인쇄·연구 기능 | 기존 URL·명칭/출처, 사용자 실제 사용성 | 검증된 데이터·명칭 보존·권한 분리 | **후보** |
| PARKED | 역사 지리/영토 지도 P14 | 검증된 Place/시기별 Source/Geometry | 별도 승인 후 장소점→시대별 중심지→검증된 경계·분쟁·영향권 | **자동 착수 금지** |
| PARKED | AI 역사 초상화 대량화 | 이순신 파일럿 헌장·Provenance·권리 검토 | 개인별 사료 dossier→복원 결정→검토→자산, 메인 표 초상 금지 | **자동 착수 금지** |

P0/P1/P2는 **상대적 제품 가치 및 의존성**이며 신규 제안의 실행 허가가 아니다. 범위를 좁혀 현재 승인 아래 독립적으로 가능한 수정은 진행하되, 새 기능 자체는 사용자 승인 후 하위 실행계획으로 승격한다.

## 3. 영역별 업그레이드 구상 — 누락 없이 보존

### A. 역사 지식 데이터
1. Polity identity·국호·연속성·분열/승계·역사적 designation·retirement/redirect 정합성 마감.
2. Place first-class / PolityPlaceFunction 수도·왕궁·행정/권력 중심, 시기·출처·확실성 검증.
3. Source URL 일치 ≠ Source/claim 동일성. 주장별 근거·상충 사료·provenance·변경 이력 명시.
4. 역사성(실존 가능성)과 개인 Timeline 가능성·연대 확실성을 별도 관리.
5. Event, Institution, Work, Movement, Technology, Law/Treaty 등을 **실제로 필요한 사례부터** 검토; 읽기용 연결 그래프를 DB 재구축 없이 점진 투영.
6. 시대·지역·분야별 실제 데이터 공백과 미상/자료 부재를 구별하고, 등록가치 평가와 기록 완전성을 혼합하지 않음.

**2026-11-20 UI-03 시공간표 개선 우선 실행:** 시공간표 글자 크기·비율·배치 불만은 기존 승인된 UI-03A/B·VIS-02의 실제 제품 품질 미완료다. [공식 상세 실행계획 §「2026-11-20 UI-03 시공간표 전면 품질 개선」](ui/ATLAS_UI_DEVELOPMENT_EXECUTION_PLAN.md)에 P0 실제 배포 화면 기준선 → P1 캔버스/패널 → P2 시간·지역축 → P3 Person 표시 이름 충돌 엔진 → P4 탐색/상세 → P5 실Chrome/Production 사용자 수용과 정확한 종료조건을 기록했다. 이후 [#2776](https://github.com/JezCH/atlas-person-db/pull/2776)은 MERGED·Production READY, [#2781](https://github.com/JezCH/atlas-person-db/pull/2781)은 exact-SHA 실Chrome PASS. 이름표 경계 초과·사용자 심미 수용은 별도 미완료다. **45개 동일폭 leaf / 9개 동일폭 macro 문서 충돌**은 좌표 무단변경 대신 A안(기존 역사적 세계·비율 보존)부터 확인하고 B안은 별도 사용자 선택 전 실행하지 않는다.


### B. 시공간 인물도와 역사 탐험
1. 기존 500% 중심 canvas, long-name packing, collision, semantic LOD, mini-map, Inspector의 **실제 판독·사용성** 개선. 밀집 때문에 historical Y 또는 권역 X 비율 변형 금지.
2. World Moment: 연도 직접 진입→동시대 주요 인물/Activity/Polity별 권역·분야 필터→상세·근거→탐험 상태 복귀.
3. 기존 2인 비교를 충실히 마감하고, 이후 두 시점 비교·역사적 변화를 시각적으로 읽는 split view 제안.
4. 같은 연도·지역이라고 개인 교류/영향/전쟁을 추정하지 않음. source-backed relation과 contemporaneous overlap을 분리.
5. unknown/disputed/approximate/calendar와 실제 관측기간을 색·마커·텍스트로 구별하고, 이미 없는 연대의 가짜 좌표 생성 금지.
6. 인물 활동 장소 이동은 검증된 Place가 있는 경우에만 제안.

### C. 지도/GIS (P14 승인 전 기획만)
1. G1 검증된 역사 장소점·지명/alias, G2 시대별 수도/중심지 변화.
2. G3 사료가 충분한 대표 Polity의 시기별 영토, G4 definite/uncertain_boundary/influence/contested/unknown 구분.
3. G5 변화 애니메이션, G6 정치체/시점 비교, G7 Person/Event 연동, G8 소장 고지도·현대 지형·연구 재구성 overlay.
4. World Historical Gazetteer·OpenHistoricalMap·PeriodO·IIIF 등은 참고 규격/연구자료 후보; 출처·라이선스·해당 주장 검증 전 authoritative import 금지.
5. 사료 기반 공간 사실과 화면상 label 위치를 분리.

### D. UI/디자인·큐레이션
1. 공식 기조 **Monumental Chronographic Modernism**; Graphite/Champagne, 계측기급 눈금, 역사 도록/명예의 전당 수준 정보 위계.
2. 표형 Person register 유지; 인명·연대·다중 Activity 가독성, 분야 8색과 선택/hover/focus 분리, 불필요한 장식으로 정보 가리지 않음.
3. 상세 Person/Polity에는 생애·Activity·Relation·Role·Period basis·Source·certainty, 사료와 메타정보를 정확히 노출; Admin 원시/권한 정보는 분리.
4. Curated History/Civilization Collection: 기존 검증된 인물·정치체·활동을 문화권·시대·주제별 탐험 경로로 묶기(새 역사 사실 창작 없음).
5. 북마크·재진입·공유 가능한 탐험 상태, 인쇄용 도록·장문 읽기 등 후속 후보.
6. 모바일, keyboard, focus visibility, reduced-motion, 색각 접근성과 실제 브라우저 수용.

### E. 역사 초상 자산 (개별 승인 및 대량 생성 보류)
1. 파일럿으로 확정한 우선순위 **고증·사료 정확성 → 개인 식별성 → 인간의 실재감 → 위엄 → 미적 완성도** 유지.
2. 인물별 Research Dossier, 실제 시각 자료 계보, 시대 복식/복원 결정, 사진/동시대 초상/AI 재구성 구분, 저작권/이용조건 관리.
3. 시대 프레임·분야 배경 등 공통 자산 규격 후보 재사용, 무근거 얼굴 사실화 금지. 메인 인물표에 초상 배치하지 않음.
4. 상세 이미지의 썸네일·고해상도 별도 캐시/지연 로딩 등 성능·비용 고려.

### F. AI 역사 연구/검색
1. 기본은 추가 토큰 호출 없이 이름·별칭·연대·관계·지역의 구조화 검색.
2. Source claim이 있는 사실에 한정하여 자연어 질의를 검색 조건으로 변환하고 인용 가능한 결과 반환.
3. Source 충돌/중복/미등록 후보·연대·지명 연구를 AI가 **검토 제안**할 수 있으나 canonical writer 직접 권한 없음.
4. AI 해설·다국어 제안은 별도 호출비용·성능·검증 경로가 승인된 경우만 선택적 제공. ChatGPT Plus를 API key로 전용 금지.

### G. 인물 등록 및 역사 콘텐츠
1. 기존 canonical coordinator를 재활용, identity/historicity/timeline/Source/Domain/NamuWiki/Polity/Place(해당 시)를 한 번의 심사로 정합화.
2. 개인별/배치별 승인 범위, 보류 후보, 중복/기등록, 출처 검증, Activity 경계 등을 구분.
3. 등록 완료는 Production authoritative write + 필요한 compile + 정확한 Runtime readback; Draft/CI를 등록 완료로 오인 금지.
4. 인물의 역사적 영향/대표성과 Source·필드 coverage 품질은 별개 지표로 관리.

### H. 자율개발 총괄
1. 기존 ATLAS 프로젝트 총괄 예약과 GitHub 워크플로 사용. 예약 또는 Issue 자체를 '실제 수행'으로 간주하지 않음.
2. 동적 현재 상태를 보고 실제 미완료와 blocked/parked/approval-gated를 분리; 낡은 현황 문서·superceded PR 반복 금지.
3. 독립 리소스 병렬 준비, 정확한 before-state 자원 충돌 시만 단기 preflight/commit/검증.
4. 수행 단계는 CODE_CHANGED / FOCUSED_TEST / EXACT_HEAD_CI / MERGED / PRODUCTION / BROWSER / USER_ACCEPTANCE 구별.
5. 측정: 실제 Production 기능 완성, 검증된 역사 데이터 correction, 사용자 개입 없는 합법적 종결 수, 재작업·도구·비용 대비 완료.
6. 새 에이전트 프레임워크·예약 증설·문서 인프라보다 현재 실제 기능 종결 우선.

### I. 성능/운영·안전
1. 실제 측정 후에만 virtualization/culling, 권역·시점별 projection, incremental compile, 검색 인덱스 최적화.
2. 정적 자산·캐시/압축·bounded data transfer와 이미지 lazy loading으로 Origin 비용 관리.
3. Vercel Hobby 무료 한도·CI 사용량·Supabase Free 안전 준수, Sandbox/402 반복 시도 금지.
4. 검증된 read-only 역사 데이터 내보내기(CSV/JSON 등)와 backup/replay/rollback은 후속 필요성 평가.
5. 보안·역사 데이터 무결성은 단축을 위해 제거하지 않음.

### J. 장기 플랫폼 확장
- 다국어 인물/정치체 이름 및 UI, 시대·문명별 디지털 역사 도록, 교육·연구 모드, 자료 원문과 번역/해석 비교, 탐험 경로 저장·공유.
- 외부 연구자 오류 제안/검토, 공개 읽기 API/정적 export는 권한·남용·저작권·비용 위험에 비례한 별도 승인 뒤 검토.

## 4. 구체적 제품 성장 경로

**Phase 1 — 현재 제품 마감 (기존 승인만):** UI-01~07 실제 수용, Polity/Place/Source P0, 사용자 승인 등록잔여, Hobby 비용 안전. **실제 완료**와 건수는 당일 원장에서 검증한다.

**Phase 2 — 역사 탐험 통합 (신규 범위 별도 선정):** World Moment로 기존 기능 연결, 두 시점 비교, Curated History 소규모 수직 슬라이스. 가짜 관계나 숫자 없이 실제 Runtime 기반 사용자 동선 검증.

**Phase 3 — 역사적 관계망 완성 (새 모델 승인 필요):** 기존 Relations의 read projection→검증된 Place 연결→필요성 입증된 Event/Work/Institution/관계 확대. 새 DB 엔진·대규모 migration은 기본 전제가 아님.

**Phase 4 — 통합 역사 아틀라스 (승인 전 착수 금지):** P14 지도(장소→시대별 지리→영토·불확실성)와 개별 역사 초상의 승인된 제작, 연구/교육·다국어 확장.

이 단계들은 일정/완성 퍼센트 약속이 아니다. 각 단계에서 **최종 사용자가 실제로 무엇을 할 수 있는지**로 우선순위를 결정한다.

## 5. 다음 실행 연결과 종료 조건

1. 자동 총괄은 이 로드맵을 **제안 저장소/우선순위 참고**로만 사용하고, 실제 실행 대상은 최신 사용자 승인·owner Issue·Production/PR current state에서 선택한다.
2. 먼저 기존 UI-01~07과 Polity/Place/Source/선택 등록의 실제 작업을 종결한다. World Moment는 이미 구현된 부분을 재작성하지 않고 **현재 사용 중 결함·동선 단절만** 수정한다.
3. 새 제안(Chronological Split View, Curated History, Event/Knowledge Graph, 선택형 AI)은 추가 승인받으면 기존 owner의 개발 실행계획에 작은 기능 단위/파일 소유권/검증기준을 연결한다. 이 문서를 자동으로 새로운 Issue/PR 발행 목록으로 해석하지 않는다.
4. 새 기능 하나의 완료: 실제 소스/Authoring 수정(해당 시) → 필요한 검증 → PR/보호된 writer → Runtime·Production 반영 → 대표 사용자의 실화면/사료 일치 검증. 단계별 기록과 미확인을 그대로 남긴다.
5. 이 문서를 갱신할 때 이미 완료된 작업의 과거 서술을 활성 frontier로 유지하지 않는다. 최신 상태의 원장은 **기존 각 owner**가 유지한다.

**핵심 제품 가설:** ATLAS의 가장 큰 다음 성과는 새로운 도구/장식/초상 개수가 아니라, 이미 수집한 역사 기록을 **연도·장소·정치체·인물·출처에 기반해 끊김 없이 발견·비교·추적할 수 있는 하나의 탐험 경험**으로 통합하는 데서 나온다.

## Research reference — historical documentary skills and GIS (2026-12-01)

**RESEARCH / PARKED — user-requested research preservation only.** Based on the Korean Dream AI Labs tutorial transcript (0:10–13:40). Does not unpark P14 or approve bulk portraits, new schema, code installation, production writes, paid services, deployment or new automation.

### Upstream evidence and outstanding blocker
- Directly inspected README and GitHub contents API: https://github.com/MoneyMasteryHub/free-claude-video-skills . Current README lists eight skills (new Entire History distinct from Complete History). Archives are stored under downloads/, not GitHub Releases.
- Complete History: https://github.com/MoneyMasteryHub/free-claude-video-skills/raw/main/downloads/Complete-History-Studio.zip ; 22,022,614 bytes; Git blob SHA d4f19300d2b70faab875c9a963a331c79833bb58 (not ZIP SHA256). Tutorial https://youtu.be/00cld3AvgjE . README confirms real paintings, camera pushes, changing borders on parchment maps, ink/wash drawings.
- Entire History: https://github.com/MoneyMasteryHub/free-claude-video-skills/raw/main/downloads/Entire-History-Studio.zip ; 17,919,373 bytes; Git blob SHA a77f7f32ccca73fd43b72e164ceb1f93c25b0e7b. Tutorial https://youtu.be/ZtxYPLnF9RY . README confirms satellite map flights, cartoon characters, real art/photo highlights, animated dynasty family trees, upload pack. Separate relationship/visualization reference.
- Terms allow own videos including monetization, prohibit sale/reupload of skills, bundled fonts/data retain individual licenses. Do not vendor or republish these archives or assume general product integration permission.
- **BLOCKED:** binary ZIP retrieval failed (text-only connector, web/raw unavailable, container DNS unavailable). No extraction, file-level code audit, dependency/security validation, render or identification of actual bundled GIS source. Korean tutorial describes Wikimedia sourcing/credits, parallax, border animation, code music, word timing, preview QC, Korean fonts/BCE/TTS/path adaptation, 1279 Goryeo correction. These are tutorial claims, not inspected code. Neither GIS candidate below is established as its actual source.

### Independent GIS research
1. **Cliopatria — preferred evaluation candidate, not canonical:** https://github.com/Seshat-Global-History-Databank/cliopatria ; Bennett et al., Scientific Data 12, 247 (2025-02-12), https://doi.org/10.1038/s41597-025-04516-9 ; CC BY 4.0 release https://zenodo.org/records/13363121 (pin selected release and check exact license/attribution). README documents 1600+ entities, ~14k rows, 3400 BCE–2024 CE; Name, FromYear/ToYear inclusive (negative BCE/positive CE), Type POLITY/RELATION, EPSG:4326 geometry, Area km² via EPSG:6933, Wikipedia/Wikidata and some SeshatID. Paper explains initial 508 manually compiled map snapshots, original regional literature and limitations: uncertainty/disputes not adequately encoded. Do not treat polygon intervals as evidence of exact annual changes or RELATION as polity. No automatic UUID/name-only match or year-zero assumption. Preserve release/row/external identifiers, original geometry, cited evidence and review. https://github.com/Seshat-Global-History-Databank/cliopatria/blob/main/README.md . Related MapLibre time-slider implementation reference: https://github.com/ucmerced-giscenter/cliopatria (code/license review pending).
2. **Historical Basemaps:** https://github.com/aourednik/historical-basemaps ; year snapshots GeoJSON/SVG, D3/rough.js examples, world/continental scale. BORDERPRECISION 1 approximate, 2 moderately precise, 3 determined by international law. Repository GPL-3.0, data-specific applicability questioned in https://github.com/aourednik/historical-basemaps/issues/74 (open in retrieved snapshot); do not redistribute into ATLAS until resolved. Comparison source only.

### ATLAS reuse hypotheses, not inspected skill code
- External source version → candidate geometry staging → exact Polity identity/temporal match → reviewed direct-control, uncertain boundary, influence, contested, unknown claims → existing canonical authority → compile/read-only runtime. Do not overwrite authoritative data or infer sovereign status from external labels. Separate relation overlays. Preserve full geometry, simplify/tile for runtime; check topology/dateline/islands; cache by release/time/LOD. Crossfade/ink reveals are presentation, not historical interpolation. Pilot review 1279 Goryeo/Yuan (including independently documented jurisdictions), Mongol successor identities and Song rupture; no blanket erase/recolor based on the video.
- Commons image retrieval: Action API imageinfo + extmetadata https://commons.wikimedia.org/wiki/Commons:Machine-readable_data ; preserve file page, source URL, creator/date, collection/inventory, license URL, credit, attribution, retrieval revision/date, derivative changes. Verify individual assets; distinguish direct depiction from reconstruction; follow existing historical portrait charter. Cache, identifiable User-Agent, 429/Retry-After, maxlag for noninteractive requests: https://www.mediawiki.org/wiki/API:Etiquette and https://www.mediawiki.org/wiki/Wikimedia_APIs/Rate_limits .
- Presentation: independent camera/keyframe engine, base map, temporal polity layer, place/event markers, portrait overlays, citations, optional dynasty tree from canonical relations, parallax and source-aware captions. Keep main Person table portrait-free and existing stable spacetime coordinates. Contact-sheet preview QC checks clipping, overlap, Korean glyphs and BCE, timing, citations and factual claims. Narration/export optional and separate from core UI/data. Future scene manifests may reference existing IDs; no new schema approval.
- Other upstream references: Finance Documentary (source-backed animated charts), Heist & Dark History (evidence board), Orbit (camera/illustration), Engineering Failures (report sourcing), Footage Editor (zoom/captions), Clipper (low relevance). No installation necessary for research.

### Exact next research checkpoint
Acquire original Complete-History-Studio.zip via authorized binary-capable environment or user upload. Record SHA256 and inventory safely without executing scripts; inspect SKILL.md, setup/dependencies, licenses and every relevant map/media/animation/render source. Identify actual embedded/fetched GIS source/version/license, geometry/time lookup/projection/transition functions, media retrieval/cache/attribution, scene contracts, preview checks, network/subprocess paths and localization. Review Entire History separately for genealogy and satellite imagery. Only after direct inspection report file/function-level findings and compare with current ATLAS code. Preserve existing P14 approval boundary; no automatic implementation.

### Follow-up research 02 — actual GIS implementation and coverage audit (2026-12-01)

**Research-only/PARKED.** Complete History ZIP retrieval rechecked: raw.githubusercontent.com DNS failure in execution container; large binary unsupported by connector. No skill source inspection, execution, security audit or identification of actual GIS provider. This follow-up independently inspects GIS source and existing ATLAS integration boundaries.

**UC Merced GIS Center Aligned Cliopatria v1.2** — https://github.com/ucmerced-giscenter/cliopatria ; https://ucmerced-giscenter.github.io/cliopatria/ ; https://github.com/ucmerced-giscenter/cliopatria/releases/tag/v1.2-dev . Code Apache-2.0 (LICENSE blob 261eeb9e9f8b2b4b0d119366dda99c6fd7d35c64), data CC BY 4.0 per README. Derived from upstream v0.2.1, aligns coastlines, resolves overlap/duplicates, generalizes to 3 km tolerance: processing is not inherently historical correction. Static MapLibre + PMTiles per snapshot, ArcGIS Online for search/detail/download, byte-range support required. Manifest https://github.com/ucmerced-giscenter/cliopatria/blob/main/data/manifest.json generated 2026-11-25 01:15:07 UTC: 508 panels, 159681 polygon records, 158020631 archive bytes, zoom 0–5, 759 color fallbacks; all panels built. Published ZIP SHA256 63008ea422cf4daa33be2ffa0339079b0e66ac4dfffcc8ce6f3908df445c8dec; GeoJSON SHA256 cfa5188dbebf080c5e597787ff6fe093f5da077aad6fdb652f15378f93ba0047 (not independently hashed).

**Directly inspected source (file paths and Git blob SHA):**
- js/lib/map.js (98221b1a1c2f831992884da2730f52b9585bd0b9), HistoryMap.install(): exact manifest entry; remove old layers/sources; add versioned PMTiles source with year + sourceRevision; fill/outline/highlight layers; asynchronously load separate label GeoJSON and discard stale result if source ID or style no longer matches. maxTileCacheSize 64, fadeDuration 0. Adopt revision guards, bounded cache, layer isolation, no stale-year rendering. No need to transfer entire dataset each view.
- js/app.js (0a294f8f6487f72989fde61bb9c5b420929089d0), showYear/changeYear/applyRange/schedulePlayback: clear selection, nearest available snapshot within range, playback advances available snapshots every 2s, waits for load, stops when document hidden or at end. AbortController for search. ATLAS must show selected year vs underlying source snapshot and avoid representing nearest snapshot as exact historical fact. Equal playback interval is not equal historical duration.
- js/lib/core.js: parseYearInput rejects year zero, nearestYear minimizes distance, makeSelection groups equal Year/Type/Name; ATLAS uses reviewed stable UUID crosswalk instead of name-only identity and preserves existing BCE/CE contract.
- js/lib/api.js (bba6b868d3dfcea0c1e1f1b13588ffdfd7f23809), DataService query/count/ids/search/suggestNames: ArcGIS POST queries, no geometry in search, 25 results/page, 12 name suggestions, counts/IDs only for extent, cancellation. Prefer ATLAS compiled read layer/local indexes, not external quota/key dependency.
- scripts/build_polity_display.py (5635bf848d6abf3221629e0795b3b1f88342fabf): ijson streaming, verify actual GeoJSON digest against manifest; POLITY only; largest area per Name/year with OBJECTID tie break; largest geodesic-area MultiPolygon component via pyproj.Geod; shapely representative_point() inside geometry; compact per-year label GeoJSON. Reuse presentation method with canonical UUID. Label point is NOT capital, court, residence or canonical PlaceFunction; never mutate historical spatial placement from this algorithm.

**1279 concrete coverage warning:** available snapshots 1260/1272/1279/1285/1294. 1279 archive 289183 bytes, 311 polygon records, 181 tiles, max tile 25251 bytes, root tile 21831 bytes. Directly read https://github.com/ucmerced-giscenter/cliopatria/blob/main/data/polity-display/1279.json (e8aa1d734b7816cbeab9f24195b7db8b1dd8ac53): 112 named POLITY label features; Mongol Empire exists; no Goryeo/Koryo/Korea or Yuan Dynasty label. Label absence is NOT proof of exact polygon ownership, absence from other feature types or video's source. Geometry not retrieved; review Goryeo–Yuan relations and directly administered jurisdictions with independent scholarship before canonical decisions. No blanket recoloring.

**Additional data sources and rights:**
- OpenHistoricalMap https://www.openhistoricalmap.org/copyright ; https://wiki.openstreetmap.org/wiki/OpenHistoricalMap/Reuse — temporal tags and vector tiles, default CC0 with individual exceptions; granular places/infrastructure, variable coverage; not OSM ODbL blanket.
- ETH CShapes 2.0 https://icr.ethz.ch/data/cshapes/ — independent states/dependencies/capitals 1886–2019, Europe from 1816; CSV/GeoJSON/Shapefile/SQL. LOC https://www.loc.gov/item/2023592015/ specifies CC BY-NC-SA 4.0; commercial/share-alike restrictions; comparison only pending license review.
- World Historical Gazetteer https://whgazetteer.org/ ; https://docs.whgazetteer.org/content/technical/apis.html ; https://whgazetteer.org/licenses/ — historical place identities, variants, temporal/language linkage; aggregate CC BY 4.0 does not remove underlying source restrictions; inspect license.url/rights_holder. Not sovereignty authority.
- Pleiades https://pleiades.stoa.org/ — ancient place gazetteer, CC BY 3.0 unless noted; source-level verification, not global coverage.
- Cliopatria paper https://www.nature.com/articles/s41597-025-04516-9 documents varying temporal/spatial resolution and uncertainty limitations. Zenodo v0.0.1 https://zenodo.org/records/13363121 and v0.1.1 https://zenodo.org/records/14599720 are distinct, not necessarily latest. Aligned v1.2 is separate.

**Current ATLAS direct source comparison:**
- atlas-person-spacetime-political-placement.js (a94daef75900c7e2c4c5b89668ebe2ebe3d1df7b): classifyRelation marks opposes as counterparty, partitionTrack creates primary/counterparty/unclassified segments, explicit fallback and ordinal/spatial extents. Not GIS geometry or proof of physical presence; preserve X/Y model and relation semantics.
- atlas-person-portrait-image.js (cdb7bbea8373dd6af5aa2c34c464e78375ab1126): portraitFileToWebpBase64 accepts up to 20 MiB, center-crops 4:5, targets max 1024x1280, tries .90/.82/.74/.66 quality and 0.8 scaling to <=3 MiB WebP. Reuse existing ingestion after rights/dossier review; not automated discovery or original preservation. Keep source originals and evidence metadata separately; centered crop may omit evidence.
- DATA_MODEL.md (bb6db718bd6c166d6f7fde81e91e075c5b15ecc1) distinguishes Place from Polity/Territory; transitional text not evidence of current live schema. spatial/ projections/reviewed-bindings/taxonomy-migrations are not evidence of completed P14 geometry.
- Later candidate architecture: release-pinned staging + UUID crosswalk → reviewed jurisdiction and temporal evidence → one canonical writer → immutable compiled output → viewport/time/LOD-bounded tiles; explicit unavailable-year state, source revision race protection. Reuse existing details, era formatting and portrait display; no competing database, no inferred capitals, no portraits in main register. Benchmark real byte-range traffic against Vercel transfer budget; 158 MB archive set is not per-session traffic.

**Continuation:** GIS static code inspection complete for named files; no local runtime tests or binary geometry verification. Original ZIP code remains blocked. Acquire ZIP safely without executing scripts, identify actual source/provider/license and compare renderer/media pipeline. This record stays in existing #2924; no production change, schema change, P14 unpark or automatic activation.

### Follow-up research 03 — ATLAS integration design grounded in existing contracts (2026-12-01)

**Research-only, P14 PARKED_BY_USER.** No new active work, implementation, database mutation, paid API, bulk portrait generation or deployment is authorized. Exact upstream skill ZIP remains inaccessible: container curl returned DNS failure, web raw URL cache miss, binary download unavailable. ArcGIS 1279 Korea bbox query could not be opened; geometry remains unverified. Do not repeat failed retrievals unless the access path changes. User-uploaded original ZIP or an authorized binary-capable environment is the exact resume point.

#### A. Existing ATLAS authority and actual gaps (main source inspected)
- ATLAS_REQUIREMENTS.md blob 4b7fb1a3516f1000942b21f16736dc45c16564d7: RQ-0005 Person->Activity->Polity->Territory->Geometry; RQ-0007 independent control, boundary certainty, evidence confidence; RQ-0008 meaningful change interval, not annual duplication. RQ-0224/0225 PARKED, not execution frontier. No invented or placeholder geometry.
- contracts/p14-territory-geometry-contract.v1.json blob 187fbbf62bade4c32acbff164bb39f913806354a: exact territory required fields polity_id, geometry_id, control_type, boundary_certainty, evidence_confidence, valid_start, valid_end, source_refs. Control enum sovereign_control/de_facto_control/tributary_control/occupied_control/contested_control/administrative_control/other_reviewed_control; boundary exact/approximate/disputed/partial/unknown; confidence well_established/probable/uncertain. Geometry geometry_id/kind/ref/provenance; point/line/polygon/multipolygon; no authority fields or display-induced fabrication.
- server/atlas-p14-territory-geometry-contract.js blob f332415f489d14ef51ea707bb8452f175c76a347: assertTerritoryRecord, assertGeometry, assertTerritoryGeometryLink enforce basic required fields/enums/no year 0/order/no Person or Activity ownership/no display authority/no invented flag/exact link. Existing tests/core-unit15-p14-boundary-seal.test.mjs has five contract tests, statically inspected, not run. This is not sufficient import validation: UUID/actual referential integrity, Source locator resolution, geometry existence/hash/CRS/topology, license, temporal semantics and reviewed decision are not established by those checks. Missing evidence stays HOLD; no invented shape or default control type. In particular do not use boundary_certainty=unknown as permission to fabricate Geometry.
- db/schema/atlas_v2.current.sql blob 4694914a0f95778cef3dbfc69725263bc2650b3d does not define Territory/Geometry; listed migrations had no dedicated P14 filename, current requirement explicitly unimplemented. This scoped inspection does not claim a live DB census. Contract is a reusable baseline, not evidence of active writer, storage or map Runtime.
- server/atlas-polity-identity-resolver.js blob e01e362e4c35e651ca1736523aa11592d7718203 resolves current key/name/temporal designations, continuity, retired names/survivors and temporal context. Reuse read-side identity semantics; external ID is a candidate hint, never UUID authority. Exact matched candidates still need temporal/political equivalence; no external auto-create or retire. Cases one-to-many, many-to-one, successor, contested scope, no match -> review.
- server/atlas-polity-place-function-service.js blob 1e0fe7a6f1407dfbe538ffd6b8df45af5505afd2 normalizes UUID + locator Source refs, requires existing Polity/Place/Source, derives fact_key, verifies readback. Reuse for approved historical place functions, not map-label anchors. atlas-place-spatial-registry.js blob 043331b8f205d9c95c8b1a9a3b1e905206193576 validates reviewed coordinate pairs and evidence, allows unknown with no point. atlas-polity-spatial-index.json blob 6e88d1f21a407377deb06c8ceea3176290c1bee2, generated 2026-11-29, contains 1195 broad region and 1195 subregion mapping keys, 13 place-function records; this is repository projection, NOT live Polity count or verified physical geography. Preserve stable spacetime world X and historical Y.
- atlas-person-spacetime-time-projection.js blob e00abc4d16ac2ce4f886b75f80528fedc2e663f5 uses historicalYearToOrdinal/ordinalToHistoricalYear, no year zero. Reuse time semantics, do not import upstream nearest-snapshot display as an historical claim.
- contracts/runtime-projection-contract.v1.json blob 93cc9ea8ba53e95c77396bea851108905aaf8278 and server/atlas-runtime-compile-service.js blob b2e7e4ab6f17f174caa590a35ebcf5f1fee9b350 implement sealed Person Activity projection, stable fingerprints, idempotent atomic activation. GIS could follow this publication pattern with an independent projection; do not modify or overload Person compiler just to add maps. Existing atlas-polity-browser-reader.js blob 26f05d1f820cecd01b0ef9e39e1a4cda32d5fb43 supports UUID detail route; reuse for map feature click/Polity navigation, do not duplicate political data in GIS search.

#### B. Quantified source coverage and correct temporal handling
Computed directly from UC Merced Aligned Cliopatria v1.2 manifest (508 snapshots; source manifest SHA256 metadata recorded above). Nearest-rank lower-index empirical quantiles: archive min 3716 B, median 243378 B, p95 730930 B, max 788924 B; adjacent snapshot gap median 5 historical years, p95 30, maximum 300 (3000 BCE -> 2700 BCE); account for no year zero. Counts/max within-bin gap: 3400–1000 BCE 24/300y; 999–1 BCE 80/100y; 1–499 CE 76/27y; 500–999 88/13y; 1000–1499 65/17y; 1500–1799 75/8y; 1800–1899 44/5y; 1900–2024 56/10y. These are snapshots, not years of known continuous coverage. No geometry for unobserved years inferred from nearest sample. Suggested UI separate "requested year" vs "source snapshot year", observed/reviewed interval vs source-only vs missing; source-only explicitly noncanonical, opt-in research preview if separately approved. Even matching consecutive outlines cannot alone prove continuity. Animate cuts/crossfades as presentation; no morph implying undocumented conquest timing. Raw archive storage ~158 MB decimal, not billed per-session traffic. Full archive-equivalent 20 median snapshots ~4.87 MB, 100 ~24.34 MB; synthetic arithmetic only, not measured transfer. Compare compressed single-snapshot GeoJSON vs PMTiles for small dataset; PMTiles is strongest for viewport/zoom loading at scale, not automatically optimal for a small pilot. Avoid unnecessary tile-server infrastructure.

#### C. Historical adversarial pilot — Korea and Mongol successor scope
Existing research docs/research/mongol/STAGE2_KUBLAI_PRE1271_POLITY_TERRITORY_DECISION_2026-08-12.md blob 8806e2d6b10458b8a8419de080df96452f50db98 already distinguishes Qubilai's overarching claims_rule before 1271 from actual eastern polity authority; source-backed model continuity from 1260, formal Great Yuan designation 1271, unresolved exact pre-1271 geometry. Do not undo via external "Mongol Empire" single-name grouping. That decision is historical model evidence, not proof of latest live UUIDs.
Independent scholarship: https://journal.kci.go.kr/imhc/archive/articleView?artiId=ART002113792 discusses direct-control Ssangseong/Dongnyeong; https://www.kci.go.kr/kciportal/ci/sereArticleSearch/ciSereArtiView.kci?sereArticleSearchBean.artiId=ART002979547 discusses competing local groups and 1356 recovery; https://www.dbpia.co.kr/journal/detail?nodeId=T16795517 describes Dongnyeong 1270–1290 and Ssangseong 1258–1356; https://www.kci.go.kr/kciportal/ci/sereArticleSearch/ciSereArtiView.kci?sereArticleSearchBean.artiId=ART002289525 covers Jeju/Tamna complex jurisdiction. Abstract-level evidence, not exact boundary reconstruction. 1279 should preserve distinct Goryeo political identity and review local direct administration and dependency/influence separately, not recolor entire peninsula as a single sovereign territory either way. Exact shape/degree of control HOLD until reviewed sources. Source 1279 label absence established earlier, ArcGIS actual polygon query failed today. Pilot cases: Goryeo/Yuan/Ssangseong/Dongnyeong/Tamna; eastern Yuan vs Mongol successor polities; later Song/Jin rupture or one modern benchmark where precise boundary evidence exists. Use several small cases only after user reopens P14.

#### D. Proposed integration sequence (not approval, no new schema created)
G1/G2: use approved existing Place and polity-place functions; map-click navigation with real coordinates; skip unknown points; separate cartographic label from capital. G3/G4: one source release pinned by license/hash/citation, external feature locator and type, source geometry and actual source date; candidate crosswalk disposition exact reviewed/multiple/unmatched/HOLD; evidence review independently for political authority, boundary and confidence; map accepted claims to existing P14 fields only where semantics match; do not force Type=RELATION into sovereign territory. Source coverage and inferred interval are different; unresolved fields or conflicting claims reviewed/held. Potential design of candidate provenance (not schema): provider/version/feature_id/original label/source snapshot or supplied interval/Wikidata candidate/source citation/license/hash/geometry CRS/decision reason, target UUID nullable. Canonical storage and writer require separate explicit approval; existing contract validation augmented rather than a second competing writer. Original geometry preserved, derived display simplification/tiles distinct, overlapping jurisdiction layers intentional; source evidence traceable after compilation. Spatial validation coordinate bounds, polygon rings, validity/self-intersection, antimeridian/islands, area drift and simplification tolerance with documented repair; no automatic topology cleanup that changes sovereignty.
G5/G6: versioned immutable manifest, only reviewed published map features, separate uncertain/contested/tributary presentation semantics, coverage badges and source inspector; exact time/UUID filters, viewport LOD, race-safe source switch, no silent nearest-year truth; selected polity preserved by stable UUID across reviewed designation changes where applicable. For comparison same projection/scale, avoid comparing approximate and exact boundaries as precise numeric changes. G7/G8: link existing Person Activity via Polity and verified Places, optional source-backed historical events only once approved model exists; no inferred routes from nationality or place label. Overlay actual historical maps with separate source metadata and georeference quality; do not imply historical accuracy of modern base terrain/coastlines.
Future documentary: deterministic read-only scene description with compile version, year/source interval, selected Polity/Person/Place IDs, media provenance, narration claim citations, camera keyframes and display-only transition. Same canonical facts power browser and optional offline renderer; no AI writes, no duplicated facts, no server video rendering by default. Separate image research pipeline and rights gate; existing WebP thumbnail path only for approved display, preserve evidence originals. Avoid mass asset production or paid TTS.

#### E. Hosting, performance and acceptance plan
scripts/prepare-vercel-public-ui.mjs blob 81c83ca166457deb3dc6b5b0886595cabc1c4642 copies root .html/.css/.js and selected JSON plus ornaments; it does not establish PMTiles packaging. vercel.json blob 7de33d4d2d87567cc91e69dd1d6f653fbeaeee16 marks HTML no-store, JS/CSS/JSON no-cache/revalidate; deployment main only. A future map needs deliberate immutable versioned asset delivery, not dumping ZIPs/tiles into current public tree or weakening admin caching. PMTiles requires byte ranges (206/Content-Range), CORS if cross-origin, ETag/version consistency, cache and license attribution; https://docs.protomaps.com/pmtiles/cloud-storage and https://github.com/maplibre/maplibre-agent-skills/blob/main/skills/maplibre-pmtiles-patterns/SKILL.md . Range GET requests themselves can cost money; external storage not automatically free. Benchmark local HTTP server first, compare GeoJSON vs PMTiles, measure cold/warm actual bytes/request count/parse and first draw/rapid changes/mobile memory, 20 snapshot playback vs repeat, missing tiles/network failure and old responses. No fabricated thresholds or throughput; use current existing quota policy at 60/75/85% (actual usage needed) and #2499, no Vercel Sandbox, no unbounded Production requests. Proposed acceptance: reviewed source+license for every published feature; zero unresolved canonical links/year zero/invented shape/unauthorized mutations; geometry/source version parity; 1279 adversarial cases correctly distinguish identity and control; no historical Y/X change; browser test rapid scrubbing and stale response guards; map-only lazy load, existing register unaffected; accessible Korean labels and source details; measured traffic acceptable within actual remaining free quota before release. Actual code/CI/Production acceptance requires later approved implementation, not this design record.

**Recommendation:** prefer independent reusable research/GIS data over restrictive documentary skill copying. Keep the full P14 effort parked; after explicit approval, implement a small end-to-end reviewed geography slice using existing contract and identity/read surfaces, then scale vetted imports; documentary/advanced animation later. Original skill internals still uninspected; this research is not a claim of completed implementation.

