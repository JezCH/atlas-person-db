# ATLAS 역사 지도·문명 연구 인수인계 — 2026-12-04 KST

## 시작점 (새 대화에서 먼저 읽을 것)
- 저장소: JezCH/atlas-person-db
- 연구 브랜치: research/history-documentary-gis-20261201
- 기존 PR: https://github.com/JezCH/atlas-person-db/pull/2924 (작성 시점 open/unmerged; 새 대화에서 재조회)
- 누적 원장: docs/ATLAS_PRODUCT_UPGRADE_ROADMAP_20261120.md, 위 연구 브랜치. 21차까지 확인 완료. 318,935자(반환 문자열 기준).
- 21차 커밋: 21a42f64a473e5e6893b63b545ca1fcbab52dc6c; 원장 blob 619e0e9383ad94b6309c0ecab4c6cf674411d3e7. 이후 변경 시 최신 원격본 우선.
- 이 문서는 연구 탐색 인덱스이며 새 실행 backlog가 아니다. main의 AGENTS.md, WORK_EXECUTION.md, docs/ATLAS_CURRENT_WORKSTREAMS.md 및 최신 사용자 지시를 먼저 확인할 것. 본 문서는 연구 원장을 대체하지 않는다.

## 사용자가 확정한 결정
향후 ATLAS의 지리적 세계 지도는 Equal Earth 투영법 기반. UN 총회 A/RES/80/307 (2026-09-04) 취지 참고. 지도는 면적 비교에 적합한 고정 Equal Earth를 기본으로 연구한다. 현재 시공간 인물도의 지역·시간 축을 지도 좌표로 변경하지 않는다.
- 중심 경도(0도, -90도, +150도) 및 렌더링 엔진은 미확정. EPSG:8857 기본 후보, 8858/8859 대안.
- 원본 지리 좌표는 WGS84 lon/lat 유지, 투영은 표시/파생 자산에서만 수행. 세계 지도와 시공간표는 별개.
- P14 역사 영토 지도와 대량 초상화는 별도 승인 대기. 연구·저장만으로 보류 해제하지 않는다. 기존 사용자 승인·정치체 식별·인물 등급·등록·정식 writer·보호된 main 규칙 유지. 현재 우선 작업이 정치체 정비라면 그 작업과 충돌하거나 새 기능 개발을 시작하지 않는다.
- 유료 서비스/운영 변경/새 스키마/자동화/무단 병합 금지. 기존 Vercel quota 규칙 유지.

## 빠른 연구 위치
원장의 "Follow-up research NN" 제목을 검색해 필요한 부분만 읽는다.
| 연구 | 내용 및 활용 |
|---|---|
| 01–04 | Complete History / Entire History 영상 스킬 조사, GIS 계약, 영상·초상·출처·장면 활용. 원본 ZIP 미확보, 내부 코드 미검증. |
| 05–08 | BorderDrift, Cliopatria 파생 도형, 시간/정체성/상하관계/coverage, 지오데이터 교차검증. 1279 한국 표본 포함 오류 후보. |
| 09–11 | 국내 AKS/NIKH 원전, CBDB/PASE, 인물·문헌·별칭·동명이인, 권리와 주장 수준 근거. |
| 12–13 | 기존 중복 탐지의 null 날짜·정치체 연산 오류 5개 synthetic 시나리오 재현. 12명 66쌍 vs 13명 0쌍. 운영 영향 미확인, hash adapter 사용. |
| 14 | TimelineJS3, ATLAS Meanwhile/Inspector/LOD/미니맵 실제 코드 및 pure module 실행. 기존 화면 재사용. |
| 15 | Allmaps IIIF 고지도 정합. 예제 기준점 fit RMSE 3.83m, leave-one-out 47.96m. |
| 16 | 박물관 초상 전승·원형·권리, SHA256 vs dHash 실험. 기존 헌장 유지. |
| 17–18 | Historical Basemaps 1200/1279/1300/1400 실제 20점 검사, AtlasPI 73 레코드와 35점 검사. 1400년 Great Khanate 오류 후보, 데이터 파생 관계. |
| 19 | Seshat/Polaris 관측 단위·인구 추정·범위·누락·데이터 생성 소스. 공개 약관과 workbook 미확보. |
| 20 | Equal Earth 사용자 결정, UN 결의, PROJ/Proj4js/D3/OpenLayers/MapLibre 실제 코드. 실제 pyproj 면적·역변환 실험. |
| 21 | Natural Earth 실제 land 원본 110m/50m, D3 실제 구면 면적 알고리즘 실행, winding 반례, 전용 타일 그리드 소스. |

## Equal Earth 최신 검증 사실
- D3 Geo: https://github.com/d3/d3-geo/blob/main/src/projection/equalEarth.js — 구면 화면용. geoPath/stream에서 seam clip/resample 사용. 단순 point projection만으로 polygon 처리 금지.
- PROJ/Proj4js: https://github.com/proj4js/proj4js/blob/master/lib/projections/eqearth.js — 공식 EPSG WGS84 타원체 좌표계와 데모의 구면 +R 정의를 혼동하지 말 것.
- 실제 pyproj WGS84 1도 시험도형 면적: Equal Earth 네 위도 모두 1.000000배(6자리), Mercator 0/30/60/75도 1.006765/1.337892/3.987182/14.848005배. 실제 국가 전체 면적 실험은 아님.
- Natural Earth land 실제 Git blobs: 110m 04811d72fff2701ec67587e30ad8942675b511e3 (127 features, 5143 positions, 138160 text chars); 50m c412c52b5286ba727dcb7047ecd6080bcbeb8298 (1420, 60669, 1636166). 출발점은 110m 물리 지형, 현대 국가 경계 없음. 전송량/브라우저 성능 미측정.
- D3 구면 winding 실제 실행: 작은 CCW 1도 도형 12.56606600467431 sr, CW 0.00030460968486220596 sr. Natural Earth 110m/50m 원본은 모든 feature area finite positive, hemisphere 초과 0. 원본 일괄 반전하면 합계가 지구 면적을 크게 초과. 렌더링 전 공급원별 방향/holes/multipart/pole/seam 검증, 원본 변경 금지.
- OpenLayers 고정 CRS 예제: https://equal.bbox.earth/ol-geojson/ , https://equal.bbox.earth/ol-equal/ , https://equal.bbox.earth/ol-proj-switch/ ; https://github.com/bbox-services/equal-earth-web-mapping. 전용 Equal Earth tile matrix 사례, 실제 브라우저 실행 미검증.
- MapLibre v6.20.0 (2026-11-27 확인 당시 최신): custom CRS 실험적, 기존 Mercator tile 자동 재투영 아님. Native adaptive Equal Earth 제안 https://github.com/maplibre/maplibre-gl-js/issues/8330 및 https://github.com/maplibre/maplibre-style-spec/issues/1865 open 당시 상태. 새 대화에서 현재 버전/상태 필요할 때만 확인. 자동 Mercator 전환은 사용자 선택이 아님.
- 초기 추천 (미확정): D3 geoEqualEarth + 110m land + 검토된 역사 GeoJSON/장소. 규모·기능의 실제 측정 결과에 따라 OpenLayers 또는 MapLibre custom CRS 비교. 새 지도 서버를 전제하지 않는다.
- 미래 후보: EqualMap https://equalmap.org/ (사이트 소개만, 소스 미확인, adaptive 전환); TopoJSON (공유 arc/용량, 실제 압축 효율 미측정); 현재 역사 GeoJSON에서 D3 winding과 seam 검증. 

## 다음 연구 단위
새 대화에서 기존 기록과 중복하지 말고 아래 우선순위를 최신 권한과 자료에 맞게 적용.
1. 기존 GitHub 연구 브랜치 최신 head 및 원장 20–21을 재조회. 사용자가 새 ZIP/데이터를 제공한 경우 실제 원본을 먼저 검사. 실패한 동일 다운로드 경로 반복 금지.
2. 공개 Equal Earth 구현체 중 실제 D3/MapLibre/OpenLayers 렌더링 코드를 확보해 clipping, holes, multipart, polar cap, center switch, hit-test를 검증. 가능한 경우 연구용 격리 실행으로 110m land와 synthetic shape를 비교하되 앱 통합·운영 변경으로 표현하지 않는다. 외부 라이브러리 설치나 비용이 필요한 경우 기존 제약 확인. 브라우저 실행 불가면 실제 코드/데이터 및 독립 계산만 수행, 미실행 명시.
3. Equal Earth 타일 그리드와 기존 Aligned Cliopatria Mercator PMTiles 차이를 검증. 한 해의 승인된 실제 도형 소스가 확보되면 원본 ID/연도/권리/정체성/coverage와 좌표·winding·seam 검사를 우선. 원본 파일 없음이나 역사적 권리 불명확 시 직접 import 금지.
4. 실제 UI에서 필요한 시간 선택, 선택한 polity UUID, 상세 근거, 레이어 표현, 카메라 상태와 기존 ATLAS 기능 연결 지점만 검토. P14 재개/구현은 별도 승인 시. 지도 검증으로 기존 CORE를 반복 재개하지 않는다.
5. 신규 근거·실행 입력·출력·출처/라이선스·제약·적용 조건을 같은 원장에 다음 번호로 append. 변경 전 blob SHA 확인, 기존 기록 보존, 커밋 후 재조회로 검증. 새 대화에서 긴 원장 전체를 반복 요약하지 않도록 이 문서 갱신.

## 아직 해결되지 않은 핵심 문제
- Complete-History-Studio.zip / Entire-History-Studio.zip 원본 미확보. GitHub text-only connector/이전 raw download 실패; 내용 미분석. 새로운 실제 파일이나 접근 경로 생기면 inventory/hash/license/source 확인.
- 최신 Cliopatria raw / 국내 원본 XML CSV / Polaris XLSX 미확보. 기존 파생 파일 및 공개 레코드만 검토. 자료 제공원 라이선스 및 계통 불확실성.
- Equal Earth 실제 브라우저 렌더링 및 mobile 성능·압축 전송량, 도형 교차/holes/타일/클릭 선택 전체 검증 미실시.
- 12–14차 내부 문제 실제 운영 영향 미확인. 기존 승인된 유지보수 범위에서만 검증.
- 연구 PR 미병합, main/Production 미변경. 연구 저장과 기능 완성을 구분.

## 새 대화 재개 문구
문명 ATLAS 프로젝트의 Equal Earth 역사 지도 연구를 이어서 진행해. JezCH/atlas-person-db의 research/history-documentary-gis-20261201 브랜치, docs/research/ATLAS_EQUAL_EARTH_RESEARCH_HANDOFF_20261204.md를 먼저 읽고 PR #2924 및 원장 20~21차 최신 상태를 확인해. 기존 1~21차 연구를 반복하지 말고, 다음 가치 높은 실제 자료·코드·실행 검증을 수행하고 같은 원장에 저장해. Equal Earth 사용자 결정 유지, P14 보류 및 기존 승인·등록·운영 경계 준수. 결과를 실제 원격 저장 후 재조회하고 미확인 사항을 구분해.
