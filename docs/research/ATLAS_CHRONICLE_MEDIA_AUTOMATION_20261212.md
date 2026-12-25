# ATLAS 역사 콘텐츠 자동화 — 선별 기술 연구 및 재사용 가이드 (v4)

- 연구 기준: 2026-12-13 KST. 4차 실험 및 원본 증거는 §9 참조.
- 상태: **RESEARCH ONLY / 신규 개발 승인 아님**. 이 문서는 실행 큐나 요구사항이 아니다.
- 관련: [제품 업그레이드 로드맵](../ATLAS_PRODUCT_UPGRADE_ROADMAP_20261120.md), [현재 작업](../ATLAS_CURRENT_WORKSTREAMS.md), [실행 규칙](../../WORK_EXECUTION.md).
- 이전 조사 원문(1·2차, 변경 전 보존): [27ff328의 44,234자 연구 기록](https://github.com/JezCH/atlas-person-db/blob/27ff328ffa9bbbc755f60480166ca378bf6de27e/docs/research/ATLAS_CHRONICLE_MEDIA_AUTOMATION_20261212.md). 본 문서는 반복 내용을 대체하고 정정하며, 상세 원자료는 Git 이력에 보존한다.
- 직접 입력: 사용자가 제공한 Showcle 표기 영상의 00:01–07:55 전사. 영상 제작자, 원본 URL, 유료 강의, 스위스 완성 영상의 실물·참고문헌 목록은 **미확정**. 숏클메이커(stmaker.kr)는 이름/제품 설명상 후보일 뿐, 동일 제작자라고 확정하지 않는다. 해당 제작자가 아래 외부 프로젝트를 사용했다는 증거 없음.
- 증거 구분: **S** = 실제 구현 소스의 관련 부분을 읽음; **D** = 공식 문서/논문/README 확인; **L** = 탐색 후보만 확인. S도 실행 성공, 전체 저장소 감사, 법적 이용 승인과 다르다. 라이선스는 저장소 메타데이터와 명시적 예외 기준으로 기록하되 의존성/데이터/모델/폰트/미디어는 각각 별개다. 실제 코드 편입 전 고정 커밋의 LICENSE/NOTICE 및 의존 라이선스 확인 필요.

## 1. 결론과 재사용 순서

**ATLAS의 역사 탐험 기능을 재사용하는 것이 핵심이고, 영상 제작 엔진은 선택적 출력 어댑터다.** 현재 승인된 UI/CORE/Polity 작업이 우선이며 P14 재개, 새 canonical 스키마, 대량 영토 수집, 유료 AI 호출, Vercel Sandbox/Production 영상 렌더링은 이 조사로 승인되지 않는다.

| 기능 | 우선 참고 | 판단 | 실제로 가져올 단위 |
|---|---|---|---|
| 웹 역사 탐험 | Strata + ATLAS 기존 읽기/선택/시공간 | 우선 검토 | 챕터 상태 전환, 연도·레이어·포커스, 종료 시 기존 상태 복원 |
| 지도 프레임 평가 | MapStage, Map Animations Kit | 선별 재구현 | 카메라/레이어 시간 평가, 준비 완료 계약, 순수 easing |
| 영상 출력 | MapAnimator, HyperFrames, FFmpeg | 실제 작은 비교 후 하나 선정 | WebCodecs 프레임 타임스탬프/스트리밍 또는 브라우저 캡처/FFmpeg, 지도 사전렌더 대체 경로 |
| 역사 지리 근거 | Borderdrift, Cliopatria, OHM, CShapes | 참고/교차 검증만 | 출처별 독립 경계, reviewed crosswalk, 시기/지역 coverage 측정 |
| 내레이션 정렬 | WhisperX, 한국어 TTS 후보 | 조건부 | 승인 원고·음성·cue 시간 정렬 |
| 품질/재현성 | AI Video Factory, MapStage verify-render | 선별 재구현 | 입력 fingerprint·미리보기·QC·실제 오류 분리 |
| 사실 검증 | 기존 ATLAS Source/Activity 계약 | ATLAS 원본 우선 | assertion→evidence locator→review status; AI verifier는 비권위 후보 |
| 장편 자동화 전체 스택 | 외부 AI video factory류 | 전체 도입 보류 | 필요한 작은 조각만; 유료 모델, 업로드, 자체 DB, 중복 UI 제외 |

## 2. 전사에서 실제로 확인된 요구와 적용 기준

| 전사 시점 | 제작자 설명 | ATLAS 적용/제한 |
|---|---|---|
| 00:01–01:32 | 한 줄 주제, 2시간에 17분; 숫자와 역설; 복수 출처 교차 확인 | 성과는 자가보고. 과장된 역설 금지. 사료의 독립성, 1차 자료 및 학술 연구의 맥락 확인 |
| 01:34–02:21 | 20분 9천 글자 목표; intro 4–8컷, 본문 5–8챕터·각 5–11컷; 실제 13챕터·138컷·11초 무음 오프닝 | 목표 분량은 프리셋이며 실제 결과와 다름. 글자수보다 실제 음성 길이와 설명 밀도 기준 |
| 02:25–03:06 | 사실 원장, 문장별 ID, 한 숫자/인용에 한 기준 출처, 참고문헌 63줄 | 수치 출처 일관성과 교차검증 양립. 인용 위치/판본/날짜/단위·분모·상충 정보 보존. 단순 참고문헌 수는 품질 지표 아님 |
| 03:10–03:56 | 1–2문장/컷, 어미 변화, 발음 별도 원고, 호흡 123초 제거 | 발음·표시 원고 분리; 편집 후 cue 재정렬. 허구 내적 독백은 역사 사실로 제시하지 않음 |
| 04:00–05:06 | 2가지 화풍, 하단 20% 자막 공간, 116개 시각 요소, 반복 등장 인물 5자세, 실제 GIS | 공통 스타일·자산 ID·별도 텍스트 레이어; 이미 있는 ATLAS 초상 활용; 생성 이미지·추정 지도는 실제 사료 아님 |
| 05:09–05:50 | 목적에 따라 지도·표·인용·숫자·연표 선택, 음성에 맞춰 강조 | 개념의 의미가 시각 형식 결정. 다섯 단어는 연출 문구 규칙이지 자막 길이의 절대 규칙 아님 |
| 05:54–06:45 | 화면 겹침·잘림·무음·정지 검사, 동일 데이터 재조회 제거로 지도 230→9초 | 필수 오류와 편집 취향 분리, cache/read-once, 원인 수정. 25.6배 개선은 해당 지도 사례 자가보고만 |
| 06:48–07:55 | 고급반 프리셋 및 자료 안내 | 원본 강의·소스는 접근/확인하지 않음 |

17분 = 1,020초, 138컷이라면 전체 평균 7.39초/컷. 30fps = 30,600프레임. 1920×1080 RGB8 원시 프레임 전부 보관 시 약 190GB(십진), 중간 이미지 압축/스트리밍은 별도. 2시간 전체를 프레임 렌더링에만 사용한다면 평균 약 235ms/프레임 이하가 필요하지만 조사/음성/검수 시간은 별도이므로 이 값은 측정된 성능이 아니다.

## 3. 소스 레지스트리: 실제 재사용 대상과 배제 사유

아래 링크는 이번 조사에서 확인한 고정 ref/경로를 직접 열도록 구성했다. 이전 2차 조사에서 일부 tree SHA를 branch head로 적은 오류 가능성을 발견했으므로 구분한다. 주요 새 조사 저장소는 branch endpoint에서 확인한 commit SHA 사용. HyperFrames의 현행 branch commit은 99b2a08… 이지만 읽은 소스는 이전 8e4aad… ref이므로 최신 구현에 동일하다고 단정하지 않는다. 다른 구 ref도 실제 코드 편입 전 commit ref인지 재검증한다.

### S01 MapStage — 핵심 지도 장면 패턴 (MIT; 데이터/쇼케이스 예외)
- Repo: https://github.com/hopechen067/MapStage ; commit `de55c81d1aa3f2ada429a1c3d5eb920a74e4c36a`.
- [실제 엔진 1,433행](https://github.com/hopechen067/MapStage/blob/de55c81d1aa3f2ada429a1c3d5eb920a74e4c36a/mapstage/tuner/assets/mapstage-story.js), blob bc00c4596b70493afed094f9ed75cc35a52d24c6.
- [map-fx.js](https://github.com/hopechen067/MapStage/blob/de55c81d1aa3f2ada429a1c3d5eb920a74e4c36a/mapstage/tuner/assets/map-fx.js), blob 13f843f2acde6305b967bd964859152593b9b3de.
- [Story schema](https://github.com/hopechen067/MapStage/blob/de55c81d1aa3f2ada429a1c3d5eb920a74e4c36a/mapstage/schemas/story.schema.json), [API](https://github.com/hopechen067/MapStage/blob/de55c81d1aa3f2ada429a1c3d5eb920a74e4c36a/mapstage/references/api-story.md), [story test](https://github.com/hopechen067/MapStage/blob/de55c81d1aa3f2ada429a1c3d5eb920a74e4c36a/mapstage/tuner/assets/mapstage-story.test.mjs), [verify-render](https://github.com/hopechen067/MapStage/blob/de55c81d1aa3f2ada429a1c3d5eb920a74e4c36a/mapstage/runtime/verify-render.mjs).
- 실제 구현: L256 cameraAt, L313 labelStates, L342 countsAt, L542 validateStory, L1264–1277 render(t)는 jumpTo와 route/label/card 상태 계산. L1281–1318 seek(t)는 이전 zoomHistory, terrain render texture, marker opacity 등 이전 프레임의 영향을 지우고 map idle 및 font/card readiness 대기. L1321–1334 precache는 샘플 카메라와 shot 지점을 로드. L1336–1360 check/destroy 및 API. 단위 테스트와 preview→approve→final fingerprint 검사 소스 존재.
- **재사용**: 독립적인 카메라 상태 계산, 필요한 자산만 준비시키기, frame-time render/async seek 분리, 이전 프레임 상태 독립성, preview fingerprint.
- **차단 1: 정치적 지리 표현.** L1256의 tenDash 기본 활성(명시 false만 비활성), L1258 addTenDash, L1267 표시 제어, L1363–1378 compliance 검사. 중국의 남중국해 10단선 표시 및 해당 전용 규정은 ATLAS의 중립적 사료 중심 지도 계약과 맞지 않는다. 원본 엔진/스타일/폴리곤/규정 그대로 채택 금지. 지역별 실제 주장은 출처와 시간·관할·분쟁 상태로 분리해 표시할 대상이지 강제 기본 오버레이가 아니다.
- **차단 2: timeout이 성공처럼 넘어갈 수 있음.** map-fx.js L254–285 waitIdle은 실패 시 경고하고 {ok:false,reason:'timeout'}으로 resolve; 엔진 L1290–1300은 결과 ok를 확인하지 않고 계속. precache도 동일. ATLAS 출력은 필수 타일/지리/폰트 실패 시 해당 scene HOLD; 오프라인 승인된 fallback은 명시. 단순 Promise resolve를 성공으로 보지 않는다.
- **차단 3: private API 결합.** zoomHistory.first, tile.rtt, marker._updateOpacity 등을 직접 수정. MapLibre 버전 변화 시 깨질 수 있다. 안정된 public API + 실제 readiness + 격리한 capture 환경 우선. 필요할 때만 제한 버전 adapter 및 테스트.
- **차단 4: 스키마 alone 불충분.** additionalProperties 허용, 출처·기간·정치체/Geometry identity 의미는 ATLAS 검증기 사용. 테스트도 역사적 사실·픽셀 정확성 보증 아님.
- [HyperFrames template](https://github.com/hopechen067/MapStage/blob/de55c81d1aa3f2ada429a1c3d5eb920a74e4c36a/mapstage/templates/hyperframes/index.html) L5–31: 개발자 환경에서 live MapLibre black frame / live_map_detected를 기록하여 사전 렌더된 map.mp4와 overlay를 합성. 이것은 현재 모든 HyperFrames 버전에 대한 결론 아님.
- [LICENSE-EXCEPTIONS](https://github.com/hopechen067/MapStage/blob/de55c81d1aa3f2ada429a1c3d5eb920a74e4c36a/LICENSE-EXCEPTIONS.md): 일부 Natural Earth public domain, OSM 파생 ODbL, showcase 미디어 별도 권리, 외부 타일/CDN 별도. 데모 자산 무단 복제 금지.

### S02 Map Animations Kit — 작은 결정론적 프레임 인터프리터 (MIT)
- Repo https://github.com/bhauptvogel/map-animations-kit ; commit b488632d74547ed786dd78c68eb244f6a61088a7.
- [interpreter.js](https://github.com/bhauptvogel/map-animations-kit/blob/b488632d74547ed786dd78c68eb244f6a61088a7/render/interpreter.js) L4–19, 50–115: frame/24로 계산, 독립 easing, zero fade 분모 0 방지. [render.mjs](https://github.com/bhauptvogel/map-animations-kit/blob/b488632d74547ed786dd78c68eb244f6a61088a7/render/render.mjs) L15–63,113–191: geography resolve, timecode 변환, page/geo readiness, FFmpeg. [validate-for-render.mjs](https://github.com/bhauptvogel/map-animations-kit/blob/b488632d74547ed786dd78c68eb244f6a61088a7/render/validate-for-render.mjs): 한 validator 위임.
- 선별: frame-first 계산, no duplicated validation, 첫 프레임·0초 transition 회귀 사례. 24fps 고정과 장르별 pin·경로 규격은 차용하지 않음.

### S03 Strata — 웹 역사 탐험 UX (MIT)
- Repo https://github.com/dr-nico-f/strata ; commit 4d129a0ec2f103e43a7e8f8a41be0b1f553961fa.
- [StoryPlayer.tsx](https://github.com/dr-nico-f/strata/blob/4d129a0ec2f103e43a7e8f8a41be0b1f553961fa/src/components/StoryPlayer.tsx) L19–98: 챕터 연도·레이어·카메라·tooltip, 진입 시 이전 레이어 snapshot. [stories.ts](https://github.com/dr-nico-f/strata/blob/4d129a0ec2f103e43a7e8f8a41be0b1f553961fa/src/data/stories.ts) L14–49: chapter schema.
- 재사용: 현재 ATLAS UI의 state action을 챕터가 호출하도록 하는 설계, 투어 종료 시 복귀. 역사 내용/경계는 검증 없이 import하지 않음. React 전체 프레임워크 도입 불필요.

### S04 MapAnimator — 브라우저 자체 영상 출력, 신규 유력 대안 (MIT)
- Repo https://github.com/sololzano/MapAnimator ; commit 331d89d07cf2e521ed0cf6f7978d95a78c6541d1.
- [src/render/exporter.ts](https://github.com/sololzano/MapAnimator/blob/331d89d07cf2e521ed0cf6f7978d95a78c6541d1/src/render/exporter.ts), blob 336b5c5845163a4f26743f3f11b919bb087afaab, 276행. L45–56: readiness polling/abort/timeout; L82–99 codec capability; L99–128 숨겨진 export map; L144–184 tile/capture; L205–243 StreamTarget/BufferTarget·audio·frame timestamps·finalize/cancel/finally.
- 실제 기술: 별도 hidden MapLibre, Canvas 합성, Mediabunny/WebCodecs 지원 codec 탐지, frame i/fps의 타임스탬프, writable stream으로 출력 가능, 자원 해제. 브라우저가 지원하면 별도 렌더링 서버 없이 사용자가 직접 영상 내보내기 가능하다는 구현 경로. ATLAS에서 실제 Android/desktop 성공은 미검증. 장편 메모리, 파일 쓰기 API/codec, 모바일 발열/중단, 폰트/타일 CORS 검증 필요.
- **중요한 결함**: L179–180 tile readiness timeout을 catch하는 부분은 abort 외 오류를 허용할 수 있으므로 필수 역사 지리 레이어에서는 fail-closed로 바꾼다. 파일이 실제 끝까지 저장되고 재생 가능한지 ffprobe 등으로 수용 확인.
- 비교 대안 S05와 동일 scene을 사용해 직접 출력과 headless 렌더러의 비용/성공률을 측정한 후 선택. 전체 travel/GPS 기능은 불필요.

### S05 HyperFrames / Remotion / FFmpeg — 영상 합성 대안
- HyperFrames repo https://github.com/heygen-com/hyperframes ; Apache-2.0. 읽은 ref 8e4aad01cc337398d3bda8e135ae8d855a8677ca (이전 tree/ref 응답; 해당 파일 조회 성공, commit identity 재확인 필요). 조사 시 branch endpoint head 99b2a08ab569cfdd64d69a440c3ea4418da9a45f.
- [maplibre.ts](https://github.com/heygen-com/hyperframes/blob/8e4aad01cc337398d3bda8e135ae8d855a8677ca/packages/core/src/runtime/adapters/maplibre.ts) L8–27: 초기 load readiness, 프레임별 tile/camera 보장 아님. [seek-dispatch.ts](https://github.com/heygen-com/hyperframes/blob/8e4aad01cc337398d3bda8e135ae8d855a8677ca/packages/core/src/runtime/adapters/seek-dispatch.ts) L5–72: 동일 seek event dedup/async completion barrier. [producer README](https://github.com/heygen-com/hyperframes/blob/8e4aad01cc337398d3bda8e135ae8d855a8677ca/packages/producer/README.md) L13: Node >=22.19, FFmpeg, pinned Chrome headless shell. 재사용: HTML overlay renderer, explicit readiness, frame capture/encode. map 직접 합성 성공은 실험 필요, 실패 시 baked layer 사용.
- Remotion [MapLibre composition](https://github.com/remotion-dev/maplibre-example/blob/350bea45a8a43c59c0d6ff7d09df0a5ede658741/src/Composition.tsx) L19–67: useCurrentFrame, Turf route slice, memoized geometry 및 첫 프레임 zero-length guard. 예제 코드 라이선스 미확정; [Remotion 이용 조건](https://www.remotion.dev/pricing) 확인 후 도입 판단. React 전환/유료 인프라 불필요.
- FFmpeg/ffprobe: [filters](https://ffmpeg.org/ffmpeg-filters.html), [probe](https://ffmpeg.org/ffprobe.html). 오디오/비디오 길이, blackdetect, silencedetect, loudnorm, freezedetect. 의도된 무음/정지 제외; 정확한 빌드·codec 라이선스 확인.

### S06 OpenAnimateMyMaps — 보조 브라우저 합성 레퍼런스 (MIT)
- Repo https://github.com/bouclem/OpenAnimateMyMaps ; commit a7e1c670d77733f183f72804f373674ee018952f.
- [lib/exporter.ts](https://github.com/bouclem/OpenAnimateMyMaps/blob/a7e1c670d77733f183f72804f373674ee018952f/lib/exporter.ts) L27–44,70–126: stage resize, map/overlay/3D canvas 합성, Mediabunny timestamp, finalize, finally. [lib/render/frame.ts](https://github.com/bouclem/OpenAnimateMyMaps/blob/a7e1c670d77733f183f72804f373674ee018952f/lib/render/frame.ts) L23–49,165–187: 글로벌 시간 기반 overlay. [lib/history.ts](https://github.com/bouclem/OpenAnimateMyMaps/blob/a7e1c670d77733f183f72804f373674ee018952f/lib/history.ts) L2–20: stylized hand-authored approximations.
- **영상 합성만 참고.** 경계 library 전체 제외. waitRender가 timeout으로 resolve, waitTilesLoaded 시간 상한; 사실 표현 누락을 허용하지 않도록 실제 결과 검증. S04보다 추가 가치 있을 때만 적용.

### S07 Borderdrift — 역사 GIS 출처·상충·coverage 구조 (MIT 코드, 데이터 별도)
- Repo https://github.com/borderdrift-org/borderdrift ; commit 55959203171bf8f503f8e6a52d09935b62b7f55a.
- [data-sources.md](https://github.com/borderdrift-org/borderdrift/blob/55959203171bf8f503f8e6a52d09935b62b7f55a/docs/data-sources.md) L10–16,24–60,64–129: OHM/CShapes/Cliopatria 범위·정밀도·라이선스·공백 평가. 자체 데이터 CC0이지만 third-party imports 각각 별도 조건.
- [coverage.ts](https://github.com/borderdrift-org/borderdrift/blob/55959203171bf8f503f8e6a52d09935b62b7f55a/scripts/lib/coverage.ts) L24,53–102: 지역/기간 overlap 기준으로 경계 coverage, noStart/unparsed/noBounds 따로 계수. 전체 역사적 완전성 지표로 오해 금지.
- [suggest-crosswalk.ts](https://github.com/borderdrift-org/borderdrift/blob/55959203171bf8f503f8e6a52d09935b62b7f55a/scripts/suggest-crosswalk.ts) L1–31,108–144: 공간/시간 교집합으로 후보 생성, Markdown/YAML suggestion, data 직접 변경 없음. [review protocol](https://github.com/borderdrift-org/borderdrift/blob/55959203171bf8f503f8e6a52d09935b62b7f55a/docs/crosswalk-review/README.md) L11–29: accepted mapping마다 근거/날짜/검토 범위; 서로 다른 출처의 경계 불일치와 de jure/de facto를 따로 표현.
- **ATLAS 적용**: P14가 승인된다면 Source별 geometry/territory assertion 및 시간제 식별자 후보, 지역별 빈 구간 검출, reviewed mapping만 합치기. 공간 overlap 또는 Wikidata ID 일치로 canonical Polity를 합치지 않는다. 특히 현재 사용자 원칙(다른 실재 국호는 별개 UUID)을 외부 사이트의 국가 동일성 기준으로 덮어쓰지 않는다. 기존 정책은 [현재 작업](../ATLAS_CURRENT_WORKSTREAMS.md) 2026-12-07 정정 참고.
- **데이터 검증**: [Cliopatria 논문](https://www.nature.com/articles/s41597-025-04516-9) / [Seshat](https://seshat-db.com/core/cliopatria/) / [Zenodo v0.0.1](https://zenodo.org/records/13363121) — 3400 BCE–2024 CE 논문 범위, 원본 샘플 간격 불균일, 일정 규모/존속기간 기준으로 소규모·단명 정치체 누락 가능, 역사적 경계 불확실성 및 분쟁을 자체적으로 충분히 표현하지 못함. CC BY 4.0은 Borderdrift의 기록 기준; 해당 릴리스 license 확인 후 사용. [CShapes 논문](https://journals.sagepub.com/doi/full/10.1177/00220027211013563) — 근현대 주권국/종속지역, 1886–2019, 비상업 조건. [OHM copyright](https://www.openhistoricalmap.org/copyright) — 기본 CC0, 개별 예외 존재. 셋은 동일한 정치체 모델/시간정밀도를 사용하지 않으므로 한 파일로 일괄 import 금지. OSM 현대 지도 역시 역사 영토 근거 아님. P14 parked 유지.

### S08 AI Video Factory — 오케스트레이션·QC (MIT)
- Repo https://github.com/summitsingh/ai-video-factory ; 읽은 ref fc4388b90418e0d3e749c628baa431e213783f4a (이전 tree/ref, 파일 조회 성공).
- [source_verifier.py](https://github.com/summitsingh/ai-video-factory/blob/fc4388b90418e0d3e749c628baa431e213783f4a/src/ai_video_factory/source_verifier.py) L85–180: HTTP HEAD/GET 200 검증, 죽은 URL 제외. **URL 생존과 사실 지지의 혼동 금지.** 사료가 offline/paywall/아카이브일 수 있고, HTTP 200이어도 주장을 반박할 수 있음. URL health metadata로만 활용.
- [pipeline.py](https://github.com/summitsingh/ai-video-factory/blob/fc4388b90418e0d3e749c628baa431e213783f4a/src/ai_video_factory/pipeline.py) L139–141,206–276,299–341: 입력/renderer/lockfile/toolchain fingerprint. [qc_final.py](https://github.com/summitsingh/ai-video-factory/blob/fc4388b90418e0d3e749c628baa431e213783f4a/src/ai_video_factory/qc_final.py) L65–80,136–217: duration·loudness/probe; upstream ±5%, −16 LUFS ±1은 예시 preset. asset_memory.py, duration_enforcer.py도 읽은 범위는 2차 원문 참고. 대본 분량을 맞추기 위해 사실을 추가 생성하지 않는다.

### S09 Pancodo historical-document documentary — 사실 원장과 멀티에이전트 한계 (MIT)
- Repo https://github.com/pancodo/gemini-live-agent-challenge ; commit 4f76430b12d250f15f3a733c40e6c006afdf10fb.
- [fact_validator_agent.py](https://github.com/pancodo/gemini-live-agent-challenge/blob/4f76430b12d250f15f3a733c40e6c006afdf10fb/backend/agent_orchestrator/agents/fact_validator_agent.py) L77–160,229–241: Gemini 2.0 Flash를 사용하는 대본/조사결과 비교 프롬프트, unsupported specific 제거, plausible unsupported 완화 등 분류. **LLM의 지원 판정/그럴듯하다는 말은 독립 검증이 아니다.** plausible claim을 단지 완화해 남기지 말고 실제 evidence 없으면 제외/명시적 가설로만 분류. 원자료를 조작하거나 확실성을 높이지 않음.
- [research_deduplicator.py](https://github.com/pancodo/gemini-live-agent-challenge/blob/4f76430b12d250f15f3a733c40e6c006afdf10fb/backend/agent_orchestrator/agents/research_deduplicator.py) L43,65–94,164–247: Gemini embedding cosine similarity로 scene research 중복 감소. 외부 모델 비용/개인자료 전송/유사하지만 다른 시대·수치·상충 주장의 손실 위험. ATLAS canonical ID+predicate+time+source 정규화 먼저, embedding은 비권위 후보 제안에 한정.
- [storyboard_types.py](https://github.com/pancodo/gemini-live-agent-challenge/blob/4f76430b12d250f15f3a733c40e6c006afdf10fb/backend/agent_orchestrator/agents/storyboard_types.py) L23–75,109–139: typed visual plan과 temporal context. 세 번 검색/네 장면 고정 같은 제약은 도입하지 않음. 외부 유료/클라우드 모델 및 전체 멀티에이전트 스택 불필요.

### S10 WhisperX — 단어 시간 정렬 (BSD-2-Clause)
- Repo https://github.com/m-bain/whisperX ; commit 8d8e43bf3698dd1df4b011c0f1a8dd1d468ae365.
- [alignment.py](https://github.com/m-bain/whisperX/blob/8d8e43bf3698dd1df4b011c0f1a8dd1d468ae365/whisperx/alignment.py) L71–149: ko 모델 kresnik/wav2vec2-large-xlsr-korean, local cache option. 모델 라이선스·발음 품질/리소스 별도 확인. 승인된 원고 기준으로 음성 편집 후 cue 정렬, 불확실한 타이밍은 문장 단위로 표시/검토. 사실 검증 기능 아님.
- D: [MeloTTS](https://github.com/myshell-ai/MeloTTS), [Chatterbox](https://github.com/resemble-ai/chatterbox), [WebVTT](https://www.w3.org/TR/webvtt/). 한국어 샘플/모델별 이용조건/실제 GPU·CPU 시간 미검증. 음성 복제/실존인 흉내 대신 허용된 일반 음성.

### D/L 보조 후보: 별도 라이선스/소스 감사 전 의존성 도입 금지
- [OpenHistoricalMap TimeSlider](https://github.com/OpenHistoricalMap/mbgl-timeslider): 시점별 필터 패턴 (문서 수준).
- [MapLibre Storymaps](https://github.com/opengeos/maplibre-gl-storymaps): 읽기/스크롤형 챕터, tree/README 수준.
- [MoneyPrinterTurbo](https://github.com/harry0703/MoneyPrinterTurbo): 범용 대본/음성/자막/합성; 역사 고증 대체 불가.
- [Mapcast](https://github.com/21prnv/mapcast), [Video GeoMap Animator](https://github.com/tri-ctrl/Video-GeoMap-Animator), [warmap](https://github.com/Fansist/warmap): 탐색만. warmap의 연속 국경 morph는 역사적 주장으로 해석하면 안 됨. 별도 구현 소스 미검증.
- 2차 원문의 SynthReel/Chronicle/AI Documentary Studio/YouTube Documentary Automation 등은 추가 참고 후보 기록이며 현재 선택된 기술 아님.

## 4. ATLAS 실제 코드와 직접 연결: 새 시스템을 만들기 전에

현행 ATLAS commit e822e0a7c5487df42df9362f3375f2ccfc57b1fa 기준 소스 조회. 이전 2차에서 읽은 브라우저 파일 blob은 이전 원문에도 기록됨. 아래 계약은 소스에 근거한 설계 후보이며 Production 데이터 조회·코드 편입·사용자 수용은 하지 않았다.

| 현행 파일 | 확인한 사실 | 적용/금지 |
|---|---|---|
| [atlas-client-data-store.js](https://github.com/JezCH/atlas-person-db/blob/e822e0a7c5487df42df9362f3375f2ccfc57b1fa/atlas-client-data-store.js#L20-L106) | cache, inFlight, generation guard, shared(), loadPersons() | 동일 데이터 조회 반복 금지. 기존 공유 읽기 재사용. stale completion이 새 데이터 덮지 않도록 session generation 유지 |
| [runtime-publication-read-service.js](https://github.com/JezCH/atlas-person-db/blob/e822e0a7c5487df42df9362f3375f2ccfc57b1fa/server/atlas-runtime-publication-read-service.js#L128-L211) | 활성 compile_key 유일성 검사, input/output_fingerprint, 활성 compile ledger, authoring/projection 비교, publication_current | **새 release DB 불필요.** 기존 active_compile.compile_key/output_fingerprint를 활동 projection의 식별자로 활용. Git SHA는 실행 코드 버전이지 데이터 버전이 아님. 해당 서비스가 Authoring snapshot을 다시 compile하므로 프레임마다 호출 금지. story 시작/완료 경계에서 최소 호출. 동일 compile_key가 모든 Place/Source/geometry를 원자적으로 고정한다는 근거는 없음 |
| atlas-reader.js / api/atlas-read.js | normalized runtime-person-politics-v1 검증 및 runtime-identity/publication handler | 읽기 전용 계약 재사용; Authoring 직접 읽는 새 public route 금지 |
| atlas-person-spacetime-model.js / time-projection.js | BCE/CE ordinal 변환 및 year 0 금지; source-backed placement·historical Y | 원래 좌표 보존. media t와 historical time 분리 |
| atlas-person-spacetime-exploration.js / view.js | focusScrollTarget, optional runtime load, historical/display evidence 구분 | 기존 선택·검색·탐색 상태 위에 story session만 추가하는 안. 실제 public adapter 계약 검증 전 구현 확정 금지 |
| atlas-person-domain-registry.js / 시대 모델 | 기존 공통 분야색·시대 표현 | story별 별도 의미 팔레트 금지 |
| [server/atlas-p14-territory-geometry-contract.js](https://github.com/JezCH/atlas-person-db/blob/e822e0a7c5487df42df9362f3375f2ccfc57b1fa/server/atlas-p14-territory-geometry-contract.js) L5–27 | Territory에 polity·유효기간·control/certainty/source, Geometry 별도; person/activity 소유 영토·invented geometry 금지 | **현행 P14 계약 파일 존재 ≠ 실제 영토 지도/Runtime 완성.** 지도 개발 승인까지 해당 계약 변경/활성화 금지. 인물표의 공간 anchor를 실제 개인 이동/지배 영토로 변환하지 않음 |

핵심: 기존 Runtime의 active compile 식별자와 실제 사용한 자산/Source payload의 별도 hash를 함께 저장한다. 현재 여러 read의 원자적 snapshot 능력은 미검증이다. 한 번의 read bundle이 보장되지 않으면 승인된 read contract 내에서 일관성 확인 후 추출한 manifest의 입력을 불변 보존하거나 중단한다. publication_current 조회를 장면/프레임마다 반복하는 구조는 금지.

## 5. 구현 시 최소 공통 계약 — 연구용 제안

한 스토리는 canonical 역사 원본이 아니라 읽기 전용 파생물이다. 이미 있는 canonical UUID와 reviewed Source 관계를 사용한다. 별도 사실 DB를 만들지 않는다.

```text
Story manifest (proposed; not existing schema)
  story_id, locale, renderer_version, preset_version
  input_identity:
    active_compile_key, output_fingerprint, git_commit_sha
    source/asset/geometry refs and version/hash receipts
  claim_receipts:
    claim_ref, canonical_source_id, locator,
    support / contradict / qualify / unresolved, review_reference
  scenes[]:
    id, frame_start, frame_end_exclusive, semantic_scene_type
    historical_state: canonical time/entity/geometry references
    claim_refs, display_text, spoken_text, visual_asset_refs
    cues: semantic_target_ref, aligned_start_frame, action
  output: width, height, rational_fps, duration_frames
```

- 명확한 역사 사실만 출력. 불확실성·달력·연대 정밀도·역사성은 기존 표시 계약 유지. 독립 자료 간 충돌은 숨기지 않고 선택된 출처/대안 분리. Source를 페이지/구절로 추적. 출처 전문을 무단 복제하지 않음.
- Scene clock은 presentation frame, 역사 시간은 별개. 같은 t와 같은 inputs면 같은 사실·camera target·visible state. 화면 이동·opacity easing만 연속 보간, 실제 국경/재위/활동을 가짜로 보간하지 않는다. 점, 지도, 경로는 서로 다른 역사적 주장.
- 텍스트(자막, 숫자, 주석)는 SVG/HTML/Canvas로 별도 렌더. 초상 reconstruction metadata 유지. 실제 사진/인용과 상상화 혼동 금지. 하단 20%는 비디오 초기 프리셋, mobile/web UI는 별도.
- 웹에서는 기존 UI로 탐험; 사용자 개입 시 story pause/exit, 브라우저 Back/Forward 보존. 음성 없이도 접근 가능한 transcript·출처·키보드 조작 필요.
- 영상 출력은 웹 story와 역사적 사실·시각 자산을 공유하지만 layout을 그대로 녹화할 필요 없음. renderer adapter만 분리. 같은 데이터를 두 번 조사하는 별도 video DB 금지.

### 출력 경로 비교 (구현 전 미검증)
| 경로 | 이점 | 제약/탈락 기준 |
|---|---|---|
| 기존 브라우저 UI + WebCodecs/Mediabunny | 사용자의 PC/브라우저에서 실행, 추가 렌더 서버 불필요 | codec/file stream 미지원, CORS, hidden tab, memory, mobile heat, tile timeout 시 안전 중단 |
| Headless Chrome + FFmpeg/HyperFrames | 고정 환경에서 scene/frame 재현, 자막/음성 합성 | 로컬/허용된 compute 필요, 실제 WebGL capture 실패, 장편 비용. Vercel Production에서 실행 금지 |
| 사전 렌더된 map layer + overlay 합성 | GPU/HTML capture 불일치 격리, overlay 수정 시 지도 재사용 | map camera/geometry 변경 시 map layer 재렌더; audio/video timing exact 검증 |
| 전체 외부 영상 생성 앱 | 빠른 기존 기능 활용 가능 | 별도 데이터/외부 모델/라이선스/중복 UI, 실제 검증되지 않은 역사 주장. 기본 미선정 |

선택 기준은 10–20초 동일 scene의 cold/warm time, frame error/timeout, 실제 pixel capture, memory/파일 크기, audio sync, 추가 의존성과 유지보수/라이선스. 수치 결과는 아직 없음. 기존 Plus/Vercel/GitHub 무료 quota로 17분 렌더링 가능하다고 약속하지 않는다.

## 6. 검증과 단계별 무효화

| 변경 | 반드시 다시 검증할 대상 | 그대로 둘 것 |
|---|---|---|
| 역사 사실/출처 | 관련 claim, scene, display/spoken text, 그 cue | 무관한 장면/자산 |
| 발음/음성 편집 | 실제 음성 길이, alignment, 자막/강조 cue, 관련 scene timing | 사실 원본 |
| 지도 데이터 | 해당 time/geometry/attribution/scene cache | 무관한 인물/대본 |
| 카메라·스타일 | 해당 프레임 구성/가독성 | 역사 날짜/경계 |
| 오디오 믹스 | 음량·클리핑·동기 | 지도/텍스트 렌더 |

Hard fail: unsupported factual assertion, unknown ID, invalid year/calendar, 필수 geometry/asset/source 불일치, 잘못된 political boundary, 필수 map tile/geometry timeout, 실제 빈 화면, frame interval gap/overlap, audio truncation, out-of-bounds captions, license/attribution missing. URL offline는 semantic evidence의 부재와 별개. 의도된 무음/정지, 사진의 자연스러운 재등장, 움직임 없는 학습 화면은 편집 판단으로 분리. 모든 프레임을 사람 눈으로 보겠다는 약속보다 deterministic checks + first/last/cut/random/reverse seek + contact sheet와 위험 timestamp 표본 검사. 표시상 최초·마지막 frame, 0초 transition, backward seek, history restore, 390px/desktop keyboard, missing font/data, abort/cleanup 포함.

## 7. 다음 실제 개발 선택지 (승인 시에만)

1. 기존 Person/Activity/Source/Meanwhile 데이터로 60–90초 웹 탐험 3–5장면을 만든다. 지도 영토 없이도 가능. 실제 검증된 주제를 선택하고 현재 탐색 기능과 비교해 독자적 사용자 가치가 있는지 확인한다. 별도 새 스키마/대량 초상 생성 금지.
2. 같은 manifest에서 10–20초 scene export를 비교한다: S04 브라우저 방식 vs 기존 허용된 로컬/headless 방식. 구현은 하나만 선택. 비용/실패 위험이 커서 출력 자체가 목표에 기여하지 않으면 웹 탐험만 유지한다.
3. 데이터/정치체 지도 작업은 P14 승인 및 기존 Territory/Geometry 계약 범위 확인 이후에만. Borderdrift의 reviewed crosswalk 방식은 연구 참고, 자동 대량 import 또는 국가 identity 변경 아님.
4. 한국어 음성 샘플에서 실제 길이/발음/인명/숫자/BC와 AD, cue 정렬 검증. 기존 사용 가능 음성 경로 우선. 유료 호출 없음.
5. 단일 source of truth는 기존 GitHub 문서와 roadmap 링크. 연구를 새 backlog로 복제하거나 자동화의 우선순위를 바꾸지 않는다.

## 8. 저장 및 확인 범위

v3는 1·2차 연구의 반복 부분을 정리했고 원문은 27ff328 커밋에 보존한다. 소스별 취사선택·불허 근거·exact ref·ATLAS 연결점·남은 검증을 한 문서에 유지한다. 본 연구에서 실제 읽은 최신 신규 소스는 MapStage 엔진/FX, Borderdrift coverage/crosswalk, MapAnimator/OpenAnimateMyMaps exporter, Pancodo fact/dedup/visual plan 및 ATLAS publication/client store/P14 contract. 위 소스의 테스트 파일은 읽었지만 외부 프로그램 설치·실행·렌더링·테스트는 하지 않았다. 원본 영상 확정, 장편 렌더 성능/비용, license 전체 감사, 실제 ATLAS snapshot consistency, 브라우저 기기별 호환성은 미확인이다.

---

## 9. 4차 연구: 실제 실행 증거와 기술 선정 정정 (2026-12-13 KST)

**실행 결과 R01 — 독립 연구용 프레임 출력 실험 PASS, 실제 ATLAS/MapLibre/WebCodecs는 미검증.** 연구자료의 1~3차 버전은 PR #3111의 ATLAS Integrity 성공(run 48998020543) 후 main에 squash 병합(7b20bd5680c9185c29b8b08b85341d3e260c9843)하고 main의 원문/로드맵 링크를 readback 완료했다. 이 절의 추가 내용은 기존 기능의 구현 승인이 아니다.

### 9.1 실험 원본과 재현 절차

- [실제로 실행한 Python 소스](chronicle-validation/probe.py), Git blob SHA ae337ebf8c845f85eba39761ccbc3aab83c88f11, SHA-256 9031aefc37cb013140220101181d288c7970d2fc9ec6d09b84329a54618f9317.
- [실제 측정 원본 JSON](chronicle-validation/results.json), Git blob SHA 729335c757ffce5abcc3a648362ba333fc4c4736, SHA-256 632a12cf478897634ec7d512c5f3ea460d0d1d183f5b1b3bd6884ed0e900e570.
- 위 두 파일은 로컬 원본을 GitHub에 저장한 후 Git blob SHA를 각각 대조하여 바이트 동일성 확인 완료.
- 생성 MP4 SHA-256 74f6d644f658c9d512ef600c7b87cdb622b0d64348fb5d84d2a6bf6180f48e17. 99,945 bytes, 10초. 영상 바이너리는 저장소 부피와 배포 자산 혼입을 방지하기 위해 커밋하지 않음. 원본 스크립트로 재생성 가능. 동일 환경/버전/폰트가 아니면 픽셀/파일 해시 일치 보장하지 않음.
- 재현: 허용된 격리 로컬 환경에서 Python 3 + Playwright + Chromium(/usr/bin/chromium) + FFmpeg(libx264)/ffprobe + 한글 폰트를 준비하고, 연구 디렉터리의 사본에서 `python probe.py` 실행. 출력 파일 capture.mp4/results.json(기존 JSON 덮어씀) 생성. 실험 스크립트는 sandbox 내부 실행용 옵션(--no-sandbox 등)을 포함하므로 공개 인터넷/신뢰하지 않는 HTML에는 사용 금지. 정상 환경에서는 브라우저 sandbox 유지. 운영 서버/CI에 자동으로 설치하거나 실행하지 않는다. 외부 다운로드 및 실제 역사 데이터 없이 합성 도형·카메라 이동·한글 라벨·2장면 전환을 실행한다.
- 실행 환경: Chromium 144.0.7559.96, Debian 13, FFmpeg 7.1.5, Node 22.16.0 (실험에는 Node 미사용), 한글 fontconfig fallback NanumGothic. 네트워크/모델/API 호출, 유료 비용, Vercel Sandbox, Production 데이터 호출 없음.

| 실제 검증 항목 | 관측값 | 해석 |
|---|---|---|
| 프레임 범위 | 1280×720, 30fps, 300프레임 | 10초 단순 Canvas2D 장면 |
| 랜덤/역방향 탐색 | 0→149→150→299→150→0→299→149, 반복 시 PNG SHA-256 4개 모두 일치; 서로 다른 4개 프레임 구분 | 동일 브라우저 세션에서 선택한 시점의 화면이 탐색 순서에 영향 받지 않음. 모든 프레임/다른 시스템/실제 지도는 보증하지 않음 |
| 캡처 및 인코딩 | 11.657초(1회), 약 38.86ms/frame, 25.74frames/s | 페이지 캡처 PNG 전송→FFmpeg image2pipe→libx264 veryfast threads=2→MP4, 초기 설정/자료 조사/음성 등 제외 |
| ffprobe decode/count | h264, 1280×720, 30/1, 300 frames, duration 10.000000s, 99,945 bytes | 출력 길이·프레임 수·코덱 확인, 음성 미포함 |
| 로컬 HTTP | ERR_BLOCKED_BY_ADMINISTRATOR | 보안 정책 그대로 준수. 외부/로컬 URL 탐색을 우회하지 않음; 브라우저의 일반 set_content API로 독립 합성 HTML 캡처만 진행 |
| WebCodecs | isSecureContext=false, VideoEncoder undefined | 실행 불가; 실제 지원 기기에서 검증 필요. 비교 승자 결정 불가 |
| WebGL2 | false | 실시간 MapLibre 직접 캡처, 타일 로드, 지도 사전렌더는 실행하지 못함 |
| 음성/정렬 | 미실행 | 한국어 TTS 발음·품질 및 실제 시간 맞춤 미확인 |

R01은 원본 영상의 2시간 제작 주장 검증이 아니다. 720p 단순 도형 한 번을 장편 고품질 역사 영상으로 선형 외삽하면 안 된다. 데이터 조회/지도 GPU/폰트/고해상도 초상/음성/압축 복잡도/메모리/비용/수동 검수는 별도. 코드의 WebCodecs VP8→IVF→FFmpeg mux 경로는 능력 탐지 후 실행되는 실험용 분기이고 이번에는 실행되지 않았다. 이것은 브라우저 단독 MP4 또는 Mediabunny의 구현/벤치마크가 아니다.

### 9.2 출력 경로: 새로 확인한 공식 기술 근거와 도입 조건

- [MDN WebCodecs API](https://developer.mozilla.org/en-US/docs/Web/API/WebCodecs_API): 저수준 인코더/디코더와 프레임 API이며, 재생 가능한 파일에는 컨테이너 muxing이 별도로 필요하다. API 존재/코덱 지원/실제 하드웨어 가속은 서로 다른 조건. 사용자 브라우저에서는 HTTPS 등 secure context와 `VideoEncoder.isConfigSupported` 및 실제 작은 encode/decode 시험 필요. 인코딩 queue backpressure, VideoFrame.close, 취소/실패 시 정리 포함.
- [Mediabunny official media sources](https://mediabunny.dev/guide/media-sources), [writing](https://mediabunny.dev/guide/writing-media-files), [format/codec support](https://mediabunny.dev/guide/supported-formats-and-codecs): Canvas 기반 media source, 시간 지정 프레임 추가, 컨테이너 트랙 및 파일 출력 지원을 문서에서 확인. 단일 2D 캔버스를 매 프레임 업데이트하고 미디어 source로 넘기는 방식은 R01의 상태 계산을 재사용할 수 있다. 브라우저 출력에서 전체 파일 메모리 적재 대신 가능한 경우 stream target을 선택하고 디스크 쓰기 완료/취소를 확인한다. 폴백 시 사용자에게 명시.
- [Mediabunny LICENSE](https://github.com/Vanilagy/mediabunny/blob/main/LICENSE), [package metadata](https://github.com/Vanilagy/mediabunny/blob/main/package.json): **MPL-2.0**으로 확인. MapAnimator/OpenAnimateMyMaps 자체 코드 MIT와 별개다. MPL 적용 파일을 배포할 때 해당 소스 제공/고지 등 의무를 검토하고, 의존 라이선스와 codec 구현 조건도 별개로 확인해야 한다. 유료 의존성이 없다고 해서 비용·권리 검토가 사라지지 않는다.
- 판단 업데이트: R01에서 검증된 최소 경로는 기존 Chromium 캡처 + FFmpeg. 외부 전체 영상 프레임워크를 필수 의존성으로 선정할 근거는 없다. 브라우저 단독 export를 선택할지 여부는 실제 지원 환경에서 동일 장면·동일 출력 사양의 R02 실행 이후 결정. Node 22.16.0은 S05 HyperFrames 문서의 Node >=22.19 요구와 맞지 않아 이 환경에서 그대로 설치해 검증됐다고 할 수 없다.

### 9.3 사실 원장: 원본 영상의 주제 자체를 반증한 미니 사례

원본 동영상 ID 재검색: 한국어/영어 Showcle/숏클메이커, 스위스, 138컷, 17분, 2시간, 고급반 등의 조합에서 유일한 원본 영상 또는 제작자 직접 소스는 여전히 확인되지 않았다. 아래는 그 영상의 내용이라고 주장하지 않으며, 사용자가 제공한 주제 표현을 검증하는 별도 연구 사례다. **ATLAS canonical DB에 등록한 사실이 아니다.** 출처 locator는 확인한 웹 문서 내 절 또는 해당 문단을 나타낸다. 원문 인용 대신 한국어 요약을 기록한다.

| 연구 assertion ID | 판단 | 사료 및 locator | 표시/표현 결정 |
|---|---|---|---|
| CH-CH-01 | 지지 | [스위스 연방 정부: neutrality](https://www.admin.ch/en/switzerlands-policy-of-neutrality), History 절 1815년 문단; [스위스 국립박물관](https://blog.nationalmuseum.ch/en/2025/12/defending-switzerland-against-attacks-that-never-happened/), 1815년 빈회의 관련 문단 | 1815년 유럽 강대국이 스위스의 영세중립을 인정했다는 역사적 맥락. 빈회의와 11월 파리 문서의 정확한 법적 단계는 별도 원문 확인 없이 하나의 날짜로 합치지 않음 |
| CH-CH-02 | 지지, 범위 한정 | [연방 정부: Key facts / permanent·armed neutrality](https://www.admin.ch/en/switzerlands-policy-of-neutrality); [ICRC 1907 Hague Convention V Article 1](https://ihl-databases.icrc.org/en/ihl-treaties/hague-conv-v-1907/article-1) | 중립은 국가 간 무력충돌에 대한 정책이며 무장 방어를 부정하지 않는다. 제1조는 중립국 영토 불가침을 뒷받침하지만 이것만으로 스위스의 모든 역사나 영세중립 인정 시점을 증명하지 않는다 |
| CH-CH-03 | 지지 | [스위스 연방 기록원: Era of change](https://www.bar.admin.ch/en/era-of-change-switzerland-between-1798-and-1848), 1847년 Sonderbund 해산·내전 문단; [국립박물관: policy of concordance](https://blog.nationalmuseum.ch/en/2023/06/the-confederations-policy-of-concordance/), 1798–1848 정치 격변 문단; [Historical Dictionary of Switzerland, Neutralität](https://hls-dhs-dss.ch/de/articles/016572/2010-11-09), 1815/1848 관련 문단 | 1847년 Sonderbund 내전은 영세중립 인정 이후에도 발생. 대외 중립과 국내 내전을 구분 |
| CH-CH-04 | 기각/수정 | CH-CH-02 및 03, HLS Neutralität의 프랑스 혁명기/연합전쟁 관련 문단 | '스위스는 어떤 전쟁에도 참여하지 않았다'는 시대·전쟁 종류가 없는 절대 주장은 부적절. 질문은 '스위스는 어떻게 대외 중립을 발전시켰는가?'처럼 범위를 명시 |
| CH-CH-05 | 보류 | 위 문서들은 중립의 발전·규범을 설명하지만 모든 전쟁 불참의 단일 원인/반사실적 효과를 증명하지 않음 | '중립 때문에 모든 침략을 피했다' 등의 인과 단정 금지. 직접 원인별 전문 연구를 별도 확인 |

연방 기록원, 국립박물관, HLS는 별도 발행 주체이지만 인용의 독립성을 자동으로 보증하지 않는다. 동일 자료의 재인용일 수 있으므로 원 사료·연구 계보를 확인해야 한다. 향후 정확한 Runtime UUID/Source locator가 없으면 이 사례를 ATLAS의 승인된 스토리로 자동 컴파일하지 않는다.

**평가법 개선:** [Gao et al., EMNLP 2023, ALCE](https://aclanthology.org/2023.emnlp-main.398/)의 사실 답변과 인용 품질을 별개 평가하는 접근 참고. 본 연구는 ALCE 모델을 설치하거나 실행한 것이 아니다. ATLAS에서는 claim마다 인용 존재 여부와 실제 지지 여부를 분리한다. 지지·반박·조건부·미확정 판정의 차이를 검증. URL 200·출처 수·LLM 점수만으로 사실성을 판정하지 않는다.

### 9.4 시각 자산 고증: 별도 생성물 원장의 근거

- [Archival Producers Alliance GenAI Toolkit](https://www.archivalproducersalliance.com/tool-kit-for-documentaries), [Transparency](https://www.archivalproducersalliance.com/tool-kit-for-documentaries/transparency), [MIT CoCreate Reality Check](https://cocreationstudio.mit.edu/reality-check/): 역사적 영상에서 생성/편집된 자료와 원 사료를 구분하고 사용 내역을 cue sheet로 추적하는 접근 확인.
- ATLAS 기존 portrait provenance 및 Source 계약을 우선 재사용한다. 이미 사료 provenance가 관리되는 초상/지도/문서의 원장을 새로 복제할 필요 없다. 영상에 새로 생성/변형된 자료만 파생 사용 기록으로 asset_ref, 기존 provenance_ref, 생성/변형 유형, 도구 및 버전(알려진 경우), rights, scene frame 범위, 화면 표시/크레딧 여부를 연결한다.
- C2PA 등 서명된 제작 이력은 출처·변형 추적에 도움이 되지만 그 이미지가 실제 역사적 사건을 묘사했는지 증명하지 않는다. 역사적 사실 검증은 Source 계약에서 유지한다.
- [MeloTTS-Korean 모델 카드](https://huggingface.co/myshell-ai/MeloTTS-Korean)는 MIT 표시와 한국어 음성 생성 사용 예시를 확인했다. 모델 카드의 라이선스와 모든 모델/토크나이저/의존성/음성 이용조건이 동일하다는 뜻은 아니다. 다운로드, 발음·실행속도 실험은 하지 않았다.

### 9.5 남은 실험 중 결과를 바꿀 것만

R01 = 최소 Canvas 프레임 캡처 경로 성공(실측), R02 = 실제 지원 브라우저와 실제 검증 지도 레이어의 반복 탐색·WebCodecs vs headless 비교(미실행), R03 = 기존 ATLAS 공개 Runtime으로 실제 사람/활동/출처 UI를 재생하는 작은 수직 슬라이스(별도 범위 승인), R04 = 한국어 TTS와 cue 실제 동기화(모델·환경 별도 검증). 이 순서를 새로운 자동 작업 큐로 만들지 않는다. 이번에는 R01의 원본 증거를 보존하고, 현재 환경에 없는 WebGL/secure context를 확보하려고 정책을 우회하거나 비용을 발생시키지 않았다. R02가 가능할 때는 10초 합성 장면, 실제 지리 장면(허용된 source), 1회 변경 장면의 cold/warm 결과를 같은 fps·해상도·codec·검증 조건에서 비교한다. 모바일/데스크톱 및 장편 안정성은 이후 별개. 지금은 연구 보존 단계에서 종료한다.
