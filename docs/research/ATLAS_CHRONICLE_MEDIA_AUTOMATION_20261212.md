# ATLAS Chronicle / Media Automation — Technical Research
Date: 2026-12-12 KST
Status: RESEARCH REFERENCE ONLY — not an approved feature, dependency, canonical historical claim, or production change.
Scope: User-supplied 00:01–07:55 Showcle transcript, public technical references, current ATLAS repository paths. Original Showcle video URL, source code, paid course, actual final documentary and source list not independently located. No claim that any listed external project is used by Showcle. No runtime benchmark or source-code adoption performed.

## 1. Executive decision
Prefer an ATLAS-native, evidence-backed, seekable history presentation over a separate video-first application. Web playback, interactive exploration and video export should consume one compiled story artifact and one pinned historical Runtime release. Preserve the existing Authoring → Compile → Runtime boundary. Story generation is a derived, read-only activity; missing facts become research candidates, never automatic canonical writes. First use the data and UI already present; no new database engine, no P14 restart, no paid API, no new production worker, no Vercel Sandbox. Video export is optional, after proof of real web experience. This is a research document, not an execution queue.

## 2. What the supplied transcript actually establishes
| Segment | Reported method | ATLAS translation / caveat |
|---|---|---|
| 00:01–00:43 | Topic input followed by unattended production; 17-minute output in 2 hours | Author claim, not reproduced; preparation and human review time/cost unknown |
| 00:46–01:32 | A number and a paradox for topic selection; independent source cross-checking | Useful editorial heuristic; do not manufacture a paradox or imply unsupported causality; primary evidence where available and relevant secondary research |
| 01:34–02:21 | Length budget, intro 4–8 cuts, 5–8 chapters with 5–11 cuts each, ending question; actual example 13 chapters/138 cuts with 11-second silent intro | Defaults are not hard invariants, actual example differs; estimate from measured speech duration not text alone |
| 02:25–03:06 | Fact ledger: every factual sentence linked to an ID, consistent numeric/quote source, reference list 63 lines | Atomic claim IDs, stable source IDs and locators; one chosen source for displayed figure while retaining conflicts and independent corroboration; reference count is not quality |
| 03:10–03:56 | Short varied narration; separate spoken number text; 123 seconds of breaths removed; character speech bubbles | Separate display and speech text, pronunciation dictionary, alignment after editing; preserve natural pause, distinguish quotation from dramatization; no invented inner thoughts as historical fact |
| 04:00–05:06 | Two visual styles, bottom 20% reserved, overlay text instead of image text, 116 separately timed visual pieces, five reusable character poses; real border data | Shared ATLAS design tokens, layer/asset registry, cue-triggered compositing, deterministic GIS geometry only |
| 05:09–05:50 | Alternate maps, illustrations, comparisons, quotes, timelines, numbers according to semantic purpose; at most five display words per cut, timed emphasis | Distinguish sparse callouts from captions; preserve Korean readability and accessible transcript; no mandatory cuts/animations without purpose |
| 05:54–06:45 | Check sound, clipping, overlap, blank screens, pose repetition, long static shots; map processing 230→9 seconds after eliminating repeated reads | Deterministic scene validation, reuse cache, semantic exceptions to false-positive checks; claimed 25.6× improvement only for one map, not entire pipeline |
| 06:48–07:55 | Preset/advanced course promotion | No course access or claims of public source availability |

Derived arithmetic: 17 min = 1,020 s; 138 cuts → ~7.39 s/cut overall; if 11 s intro excluded and all 138 cuts cover the remainder ~7.31 s/cut (actual accounting unknown). 30 fps → 30,600 frames, 60 fps → 61,200. 9,000 characters / 1,200 s = 7.5 chars/s; this is language/voice dependent. 230/9 ≈ 25.56; 96.1% reduction for the claimed map example only. 123 s removed cannot determine baseline duration without knowing the accounting. Do not turn reported values into universal benchmarks.

## 3. External implementation candidates and retrieval targets
Public documentation reviewed via web search on research date; paths listed as inspection targets, not claims of executable integration. Pin upstream SHA, inspect actual license and dependencies before copying. Avoid installing full stacks if a smaller independent pattern suffices.

| Candidate | Specific upstream reference / extraction target | Reuse decision and caveat |
|---|---|---|
| HyperFrames | https://github.com/heygen-com/hyperframes ; https://github.com/heygen-com/hyperframes/blob/main/packages/core/docs/core.md ; https://github.com/heygen-com/hyperframes/blob/main/packages/producer/README.md ; https://github.com/heygen-com/hyperframes/blob/main/packages/core/src/runtime/README.md ; https://github.com/heygen-com/hyperframes/blob/main/docs/concepts/compositions.mdx ; https://www.heygen.com/research/html-to-video | Highest fit for existing web HTML/CSS: externally driven seekable compositions, frame capture, asset-ready signals, FFmpeg encoding/mixing; evaluate optional exporter adapter and exact seek, not entire editor or external services. Check license, Chrome and FFmpeg requirements, font/asset readiness and offline rendering. |
| Remotion | https://github.com/remotion-dev/remotion ; https://www.remotion.dev/docs/maps ; https://github.com/remotion-dev/maplibre-example ; https://github.com/remotion-dev/remotion/blob/main/packages/skills/skills/remotion-maps/techniques/maplibre/TECHNIQUE.md ; https://www.remotion.dev/pricing | Strong alternative for frame-index rendering and camera/geometry interpolation, caption composition. MapLibre example uses modern basemap, not historical borders. React-based composition may duplicate current vanilla web UI. Free eligibility depends on current licensing (individuals and teams of up to three per official page; verify exact use/terms). No paid rendering entitlement assumed. |
| MapStage | https://github.com/hopechen067/MapStage ; https://hopechen067.github.io/MapStage/ | Direct narrative-map reference. Public descriptions discuss MapLibre, camera/path animation and a seek(t) interface. Inspect actual current implementation and provenance before selecting; current public repo description focuses on terrain/map tuner, so exact story API requires source audit. Not a source of verified historical borders. |
| OpenHistoricalMap | https://github.com/OpenHistoricalMap/mbgl-timeslider ; https://wiki.openstreetmap.org/wiki/OpenHistoricalMap/Reuse ; https://www.openhistoricalmap.org/copyright/en?locale=en-GB | Temporal feature filtering by start/end dates is useful; adapt to ATLAS temporal semantics, BCE/calendar/uncertainty and half-open interval rules only after checking current contracts. OHM data generally CC0 except noted exceptions; each geometry needs research, completeness, provenance and license verification. Not automatic authoritative import. |
| WhisperX | https://github.com/m-bain/whisperX ; https://github.com/m-bain/whisperX/blob/main/whisperx/alignment.py ; https://arxiv.org/abs/2303.00747 ; https://github.com/m-bain/whisperX/issues/1298 | Word timestamps through forced alignment/VAD. Korean model mapping exists upstream; test numbers, dates, foreign names, and unaligned tokens. CPU/GPU resource and model-license constraints. Prefer provider timing if available and correct, forced alignment as fallback; no automatic transcription replacing approved script. |
| MoneyPrinterTurbo | https://github.com/harry0703/MoneyPrinterTurbo/blob/main/README-en.md ; https://github.com/harry0703/MoneyPrinterTurbo/blob/main/docs/video-projects.md | Reference for orchestration, narration, subtitle and media jobs. Generic short-video generation is not evidence-backed history; local renderer documentation explicitly limits word alignment, overlays and transitions. Do not import stock-footage keyword matching as historical evidence or its full UI. |
| FFmpeg / ffprobe | https://ffmpeg.org/ffmpeg-filters.html ; https://ffmpeg.org/ffprobe.html | Follow-up reference for loudness normalization, silence/black frame detection, final metadata, audio/video assembly. Check local executable and encoder licensing/build options; do not assume all filters or fonts present. |

Priority: compare HyperFrames vs a minimal ATLAS browser frame exporter with FFmpeg; use Remotion map example as reference even if Remotion not selected. MapStage for camera choreography, OHM for temporal filters; WhisperX only if needed. MoneyPrinterTurbo orchestration reference, not core engine. Do not add all six dependencies.

## 4. Confirmed ATLAS repository surfaces
Current main tree was inspected through GitHub API on 2026-12-12 (recursive tree reported not truncated); paths verified to exist, behavior not fully audited:
- atlas-person-spacetime-view.js / atlas-person-spacetime-view.css / atlas-person-spacetime-label-engine.js: candidate for historical time selection, stable world coordinates, labels and highlighting; inspect public APIs and isolate story controls from normal camera/history.
- atlas-person-chronicle-detail.css / atlas-person-chronicle-source-archive-v2.css: existing chronicle/evidence design surfaces; reuse existing presentation language rather than new card grammar.
- tests/ui-person-chronicle-evidence-readability.test.mjs, tests/ui-v5-person-chronicle-detail.test.mjs, tests/ui-premium-person-detail-chronicle.test.mjs, tests/vis2-10-chronicle-source-archive.test.mjs: existing test anchors for factual/source presentation.
- tests/ui-spacetime-history-state-restore.test.mjs, tests/ui07-person-comparison-history-restore.test.mjs, tests/person-spacetime-overview-ui.test.mjs: existing history/navigation invariants.
- db/migrations/20260920_runtime_projection_activation_history_v1.sql, db/migrations/20260921_person_portrait_history_v2.sql: possible existing release/asset provenance surfaces, not authorization to modify DB.
- docs/ATLAS_PRODUCT_UPGRADE_ROADMAP_20261120.md (read): already describes Curated History, World Moment, historical connection and approved scope limits. Align this research with those proposals rather than starting a parallel system.
- WORK_EXECUTION.md (read): no production quota churn or Vercel Sandbox. Existing runtime/UI work takes precedence. No user approval to implement new scope inferred from this research.
- package.json inspected; existing Node test infrastructure. Exact renderer integration and available public geometry/claim API require focused source read before any future implementation. No assumption all Event/territory/claim data is complete.

## 5. Proposed data contract (illustrative, noncanonical)
One immutable StoryManifest:
```json
{
  "schema_version": 1,
  "runtime_release_id": "PINNED_RELEASE",
  "language": "ko",
  "preset_id": "atlas-chronicle-v1",
  "claims": [{"claim_ref":"EXISTING_REVIEWED_REF","source_refs":["SOURCE_REF"],"locator":"page/section","status":"supported"}],
  "scenes": [{
    "id":"scene-01","type":"map","claim_refs":["EXISTING_REVIEWED_REF"],
    "display_text":"검증된 표시 문구","spoken_text":"발음에 맞춘 원고",
    "historical_state":{"time_ref":"CANONICAL_TIME","entity_refs":["ENTITY_REF"],"geometry_refs":["GEOMETRY_REF"]},
    "assets":[{"asset_ref":"LICENSED_ASSET_REF","provenance_ref":"SOURCE_REF"}],
    "cues":[{"word_ref":"aligned-word-id","action":"highlight","target_ref":"ENTITY_REF"}],
    "timing":{"start_ms":0,"end_ms":7500}
  }]
}
```
All IDs and values above are placeholders, not existing schema, historical evidence, or authorized data. Reuse canonical identifiers and existing claim/source semantics if sufficient; a derived citation map only if necessary. Scene type registry: map, chronology, person, comparison, relation, statistic, quote, title, source. Require evidence for factual text including captions, charts, maps and event order, not for explicit editorial questions. Distinguish documented causation, historical interpretation and chronology/coincidence. If claim needs an unavailable canonical fact, omit, explicitly qualify, or HOLD; research candidate cannot write history itself. Keep quote text verbatim and locator, translation separate. Numeric source conflict must be visible in evidence and must not mix incompatible denominators/calendar dates. Generated images clearly tagged reconstruction (portrait charter) and cannot act as primary evidence. Geometry has version, valid interval, certainty, license, source, and explicit no-data status; do not interpolate historical border topology into fictitious in-between territorial facts.

## 6. Shared playback / export architecture
Reviewed Runtime snapshot → evidence query → claim-linked outline → manifest validation → optional narration → word/cue alignment → seekable scene renderer → browser playback OR optional frame exporter → output QC.
- Keep historical time separate from presentation clock. Same presentation time and same pinned inputs must result in same historical entities, labels, camera and state, allowing deterministic seek; no wall-clock/random/network race. In web playback normal user pan/zoom can pause/exit story; do not silently move historical anchors or overwrite browser history.
- Scene assets independently composed: background, verified vector geometry, shared portraits, UI text, annotation, captions. Use shared domain colors, period icons and current design tokens; do not substitute generated text/AI maps. 20% bottom safe zone as initial video preset, not mandatory for every UI. Do not require character poses where unnecessary.
- Map: fetch versioned geometry once per release/time range; spatial simplification by zoom and source hash; immutable cache keyed by release, geometry version, projection/style and viewport as needed. Ensure modern roads, borders, labels do not appear as historical facts. Camera movement is illustration; factual boundary changes are discrete per evidence unless explicitly modeled as uncertain.
- Narration: generate per scene/chapter; normalize pronunciation for Korean numbers, BCE/CE, names and dates; retain approved display script. If audio trim is used, align again or transform every cue with the same edit map. No blanket deletion of every breath. Silence and static frames sometimes intentional.
- Renderer: prefer native HTML preview + deterministic seek, then optional exporter. For a 17-min 30fps 1080p output 30,600 frame captures; avoid uncapped cloud functions and intermediate frame storage. Render short segments in controlled CPU environment, stream to encoder, cache identical assets and rerender only affected segments. No Vercel production runtime rendering. No guaranteed free long-video compute from existing Plus/GitHub/Vercel quotas.

## 7. Quality checks and failure handling
Hard gates: every factual claim has reviewed source refs; no orphan refs or unsupported claims; dates and geometry valid for historical time; uncertainty carried to display; no invented quotes, faces as evidence, borders, numerical interpolation; asset license recorded; no private or admin data leak; no missing required asset; manifest duration, audio/subtitle ranges and cue ordering valid; reference output resolves to actual sources.
Visual/audio checks: overflow, text overlap, safe margins, portrait face occlusion, caption reading speed, silence/black frames with intentional exemptions, volume/loudness, cut transitions and pronunciation. Treat same pose or two seconds of static screen as editorial suggestions, not universal errors. Compare measured browser screenshots at selected exact timestamps, including mobile and reduced-motion mode. Verify seek forward/back matches state; inspect sample export manually. No source check equals correctness proof.
Repair smallest affected stage. Claim correction invalidates dependent scene(s); speech change invalidates timing/captions/cues; asset change invalidates scene render; style change invalidates dependent visuals only. Cache by content hash and pin renderer/font versions. Store a manifest and citation list, not duplicate copies of historical facts. No broad re-research for a local scene edit.

## 8. Minimal future experiment (requires scope selection, not started)
A 60–90-second Korean narrated exploration using one well-supported existing ATLAS subject (select after examining actual runtime coverage; no Switzerland-specific data assumed). 3–5 scenes: title question, time/region, person or polity, directly sourced relation/comparison, conclusion and references. Use current UI and existing evidence before generating any new portrait or map. First test browser playback and random seek with no paid calls or DB mutations, then compare optional local HTML→MP4 render. Evaluate:
- factual coverage/source links and temporal fidelity, no fake geometry; 100% of factual assertions mapped to reviewed claims as a proposed gate;
- web read/seek consistency, manual 390px + desktop + keyboard/accessibility; no navigation regressions;
- real wall-clock, CPU, peak RAM, output size, cache hit rate, number of geometry reads, per-stage cost; benchmark repeat same story with cold/warm cache and report measured differences;
- exact export/audio/subtitle timing if exporter selected; reference list and reconstruction disclosure.
Stop if missing runtime coverage or license/compute access; report specific missing fact or dependency instead of fabricating a demo. Existing roadmap retains priority. No code, deployment, data mutation, purchases, course enrolment or upstream source copying authorized or performed by this research.

## 9. Next reference lookup
If the user supplies the exact Showcle video/course-material link, compare its actual tools and scene contract against this memo; retain any genuine upstream URLs and license provenance. Before implementation, inspect current exact main delta and choose one existing exploration scenario rather than adding a new permanent subsystem by default.

---

# Part II — Source-level investigation and integration decisions (2026-12-12 KST)

This supplement supersedes Part I only where a more specific source inspection changes the conclusion. Research status only. No dependency installed, external code copied, runtime executed, Production touched, or new implementation authorized. Code references below use upstream commit refs returned by the repository branch API during this research, and source files were read at those refs. The repository-level SPDX values are metadata, not a legal clearance for all dependencies, content, models or data. All performance and compatibility claims from upstream are unreplicated unless explicitly marked otherwise.

## 10. Origin of the supplied video: new lead, not identification
Repeated searches in Korean and English for Showcle, the Switzerland documentary, the advanced course and the quoted subject did not uniquely identify the source video. Search results for Showcle (공연예술 협업 app) are an unrelated apparent namesake: https://apps.apple.com/kr/app/showcle/id6458878210 . A stronger *candidate* for a transcription/translation error is 숏클메이커, a Korean product whose public sales page https://stmaker.kr/ describes one-line video generation, presets, advanced classes and a production engine, and states Claude Max is separately required. However, the Swiss episode, exact channel/video URL, speaker, and original internal implementation have not been connected to that product by evidence. Do not attribute the transcript to it as a confirmed fact, purchase a course, or infer that it uses any OSS listed below. The source transcript remains the evidence for the stated 17-minute, 138-cut, two-hour example.

## 11. Pinned external source inventory (not a vendored copy)
Repository head refs obtained from GitHub's branch endpoint; files below reviewed at those refs unless identified as tree-only. Preserve these refs for a future exact-source review; don't assume latest main will remain the same.
| Repository | Ref | SPDX reported | Role |
|---|---|---|---|
| https://github.com/hopechen067/MapStage | de55c81d1aa3f2ada429a1c3d5eb920a74e4c36a (master) | MIT with explicit exclusions | Historical narrative map scene engine |
| https://github.com/heygen-com/hyperframes | 8e4aad01cc337398d3bda8e135ae8d855a8677ca (main tree/ref used for successful file fetch) | Apache-2.0 | HTML composition / seek / encoding |
| https://github.com/bhauptvogel/map-animations-kit | b488632d74547ed786dd78c68eb244f6a61088a7 | MIT | Declarative frame-exact map scene interpreter |
| https://github.com/dr-nico-f/strata | 4d129a0ec2f103e43a7e8f8a41be0b1f553961fa | MIT | Interactive history-tour UX |
| https://github.com/summitsingh/ai-video-factory | fc4388b90418e0d3e749c628baa431e213783f4a (main tree/ref used for successful file fetch) | MIT | Long-form production orchestration and QC |
| https://github.com/opengeos/maplibre-gl-storymaps | main tree fb73b38a7673d95427216059804bf52dbcce76ff | MIT | Scroll-driven map chapters; tree/README discovery only |
| https://github.com/m-bain/whisperX | 8d8e43bf3698dd1df4b011c0f1a8dd1d468ae365 | BSD-2-Clause | Forced alignment |
| https://github.com/remotion-dev/maplibre-example | 350bea45a8a43c59c0d6ff7d09df0a5ede658741 | Not reported by metadata | Frame-driven map example; code license not established |

For HyperFrames, AI Video Factory and Storymaps, the recorded ref was obtained from the tree response; the former two successfully resolved in file reads. Confirm commit identity independently before copying or pinning a package; tree object identity alone is not a commit guarantee. For a full source URL use repository + /blob/ + ref + / + path. No claim that the repository owner's demo output is independently tested.

## 12. MapStage: strongest direct reference for a historical map stage
Read at de55c81d1aa3f2ada429a1c3d5eb920a74e4c36a:
- https://github.com/hopechen067/MapStage/blob/de55c81d1aa3f2ada429a1c3d5eb920a74e4c36a/mapstage/references/api-story.md (231 lines; relevant 29–95, 174–228)
- https://github.com/hopechen067/MapStage/blob/de55c81d1aa3f2ada429a1c3d5eb920a74e4c36a/mapstage/references/story-spec.md (178 lines; 5–26, 58–69, 134–170)
- https://github.com/hopechen067/MapStage/blob/de55c81d1aa3f2ada429a1c3d5eb920a74e4c36a/mapstage/runtime/render.mjs (173 lines; 36–63, 84–122)
- https://github.com/hopechen067/MapStage/blob/de55c81d1aa3f2ada429a1c3d5eb920a74e4c36a/mapstage/templates/hyperframes/index.html (35 lines; 5–31)
- https://github.com/hopechen067/MapStage/blob/de55c81d1aa3f2ada429a1c3d5eb920a74e4c36a/LICENSE-EXCEPTIONS.md (36 lines; fully read)

Tree confirms implementation/reuse targets mapstage/tuner/assets/mapstage-story.js, mapstage/tuner/assets/mapstage-story.test.mjs, mapstage/schemas/story.schema.json, mapstage/references/camera.md, mapstage/templates/remotion/MapStageScene.tsx, mapstage/runtime/verify-render.mjs, verify-story-hexi.mjs and verify-story-night.mjs. These additional files were located, not fully audited.

### 12.1 Contract and reusable pattern
MapStage documentation describes a synchronous render(t) for preview, and an asynchronous seek(t) that waits for map idle, image/card assets and fonts. A precache operation samples camera positions and warms tiles before seeking back to the start; documented default sample step is 0.5 seconds. Story duration and fps are explicit; t is presentation time measured in seconds. Named places, routes, camera shots and overlays are expressed as data, with validation before rendering. Camera fitting allows padding for safe regions, and camera interpolation is separate from route visualization. The renderer uses FFmpeg to encode captures, optionally compositing separate map and transparent HUD frames; contact-sheet generation supports visual review.

ATLAS adaptation:
- Reuse the *separation* of story specification, pure frame state, async readiness barrier, capture and validation. Avoid making each scene a handwritten imperative animation.
- MapStage's place/source/confidence strings are insufficient for canonical historical truth: use actual ATLAS reviewed Place/Polity/Activity/Source references and calendar/uncertainty rules. Route coordinates or geocoding results are not evidence of historical movement; no invented paths.
- Camera moves may be eased; historical territorial boundaries, actual activities and dates must not become fictitious interpolated facts.
- Precache based on the scene's known geometry and view range, not blindly on every 0.5-second sample for long sequences. Benchmark actual tile/data fetch counts. No Production bulk polling.
- Separate map and overlay render enables text correction without recapturing geography, but camera/geometry changes invalidate the affected map layer.

### 12.2 Important compatibility finding: live map versus baked map
The HyperFrames template's comments report that live MapLibre returned a black background in the author's test, with live_map_detected lint output. The template instead uses a pre-rendered map.mp4 as a timed video clip, with separate HTML overlays. This corrects Part I's initial assumption that an interactive map can always be captured directly by a general HTML video renderer.

However, current HyperFrames source contains a MapLibre readiness adapter. It registers instances via window.__hfMaplibre, resolves immediately if loaded(), otherwise waits for load. That is an initialization barrier, not proof of per-frame tile readiness, stable camera state, GPU compositing or successful capture. Treat the MapStage warning as specific to its tested configuration, not proof of universal current incompatibility. Future decision: test direct map rendering with exact frame/idle readiness first; use baked-map layer when direct capture is not reliable. Both outputs consume the same historical scene state; web remains interactive.

### 12.3 Rights boundary
MapStage MIT applies to code/docs, not everything. Its exceptions explicitly identify external hydrography not distributed, OSM-derived polygons under ODbL, certain Natural Earth shapes as public domain, and showcase media generally reserved. Tile/CDN terms remain separate. Do not copy demo clips, private water data, or Chinese region polygons wholesale. ATLAS must maintain its own territory provenance and attribution.

## 13. HyperFrames: renderer adapter, not ATLAS history authority
Sources read at 8e4aad01cc337398d3bda8e135ae8d855a8677ca:
- https://github.com/heygen-com/hyperframes/blob/8e4aad01cc337398d3bda8e135ae8d855a8677ca/packages/core/src/runtime/adapters/maplibre.ts (27 lines; entire source, initial map-load readiness)
- https://github.com/heygen-com/hyperframes/blob/8e4aad01cc337398d3bda8e135ae8d855a8677ca/packages/core/src/runtime/adapters/seek-dispatch.ts (203 lines; 5–72, deduplicated seek events and asynchronous completion registration)
- https://github.com/heygen-com/hyperframes/blob/8e4aad01cc337398d3bda8e135ae8d855a8677ca/packages/core/src/runtime/README.md (115 lines; 21–54, player/render readiness, assets-ready, canonical renderSeek)
- https://github.com/heygen-com/hyperframes/blob/8e4aad01cc337398d3bda8e135ae8d855a8677ca/packages/producer/README.md (90 lines; line 13 specifies Node >=22.19, FFmpeg and pinned Chrome headless shell)
- Public engine docs: https://hyperframes.heygen.com/packages/engine ; upstream project https://github.com/heygen-com/hyperframes

Key design extraction: distinct playback-ready and render-ready state; named outstanding readiness holds; a single frame-seek completion barrier shared across adapters, not a cascade of timers. Deduplicate redundant GPU seek events at the same time. Render frame t only after required resources resolve, and surface an actual failure if they don't. Use explicit readiness for required scene assets rather than waiting on every unrelated image. Preserve CSP/iframe origin boundaries and only allow trusted renderer inputs; no generated script execution in public ATLAS pages. Prefer optional export package outside production runtime; no dependency or license gate triggered now. Apache-2.0 attribution/notice obligations and third-party licenses must be checked before any reuse.

## 14. Map Animations Kit: smaller reference for deterministic frame calculation
Read at b488632d74547ed786dd78c68eb244f6a61088a7:
- https://github.com/bhauptvogel/map-animations-kit/blob/b488632d74547ed786dd78c68eb244f6a61088a7/docs/SCENE-FORMAT.md (448 lines)
- https://github.com/bhauptvogel/map-animations-kit/blob/b488632d74547ed786dd78c68eb244f6a61088a7/render/interpreter.js (1,077 lines; 4–19, 50–115)
- https://github.com/bhauptvogel/map-animations-kit/blob/b488632d74547ed786dd78c68eb244f6a61088a7/render/render.mjs (236 lines; 15–63, 113–191)
- https://github.com/bhauptvogel/map-animations-kit/blob/b488632d74547ed786dd78c68eb244f6a61088a7/render/validate-for-render.mjs (25 lines)

Interpreter is designed as a function of frame time (24 fps in this upstream contract), using its own easing instead of wall-clock map transitions. Render driver resolves geography, validates scene, normalizes timecodes once, waits for explicit page and geography readiness, captures frames and encodes with FFmpeg. Validation wrapper delegates to one validator rather than maintaining duplicate rules. The source documents a concrete boundary bug: zero-duration fade and frame-zero handling could blank the first frame; code avoids division by zero and checks clamped fade windows.

Adopt the frame evaluation idea and regression cases, not its specific 24fps, two-pin limitation, project-specific map symbols or source data. ATLAS should select output fps as a rational configuration, use integer frame indices and explicit half-open scene intervals, support hard cuts/zero transition duration, and avoid creating duplicate validators. Required tests: frame 0, last frame, exact cut, adjacent cuts, zero-duration fade, reverse/random seek, no NaN at boundaries, no implicit historical-year zero.

## 15. Strata: strongest web-tour UX reference
Read at 4d129a0ec2f103e43a7e8f8a41be0b1f553961fa:
- https://github.com/dr-nico-f/strata/blob/4d129a0ec2f103e43a7e8f8a41be0b1f553961fa/src/components/StoryPlayer.tsx (302 lines; 19–98)
- https://github.com/dr-nico-f/strata/blob/4d129a0ec2f103e43a7e8f8a41be0b1f553961fa/src/data/stories.ts (968 lines; 14–49)
- boundariesManifest.ts also read; tree locates StoryPicker.tsx, TimeSlider.tsx, MapView.tsx and layer hooks.

StoryPlayer applies chapter-specific year, enabled/disabled layers, camera and tooltip pin; saves layer state once per tour for restoration on exit and avoids changing unrelated layers unnecessarily. The chapter schema is a compact bridge between curation and interactive state. For ATLAS, keep existing user controls and history as authoritative outside a story session: enter guided tour -> snapshot restorable state -> apply chapter through existing control actions -> user interaction pauses/exits -> restore agreed prior context. Back/Forward and mobile behavior must stay coherent. Do not import Strata's historical assertions or generated boundaries on the basis of an MIT code license. Its curated tours demonstrate presentation, not verification.

Remotion example source https://github.com/remotion-dev/maplibre-example/blob/350bea45a8a43c59c0d6ff7d09df0a5ede658741/src/Composition.tsx (247 lines, relevant 19–67, 100–150) derives camera and route position from frame progression and memoizes geometry computations. It explicitly guards zero-length route slicing at the first frame. Use that pattern where needed, not the example's modern map or disabled attribution setting. License unresolved; reference only.
MapLibre Storymaps: https://github.com/opengeos/maplibre-gl-storymaps ; chapter-driven scroll alternative to automatic playback, candidate for Curated History reading mode. Source code not audited here.

## 16. AI Video Factory: automation and QC, but not a reliable fact ledger by itself
Read at fc4388b90418e0d3e749c628baa431e213783f4a:
- https://github.com/summitsingh/ai-video-factory/blob/fc4388b90418e0d3e749c628baa431e213783f4a/src/ai_video_factory/source_verifier.py (194 lines; 85–180 fully examined)
- research.py (373 lines; trend providers and topic scoring)
- pipeline.py (509 lines; fixture/render/lockfile hashes, executable/toolchain fingerprinting)
- asset_memory.py (148 lines; asset cache/relevance functions)
- duration_enforcer.py (443 lines; bounded extensions of under-length script)
- qc_final.py (887 lines; media probe, duration/loudness checks)
All five additional paths live under src/ai_video_factory/ at the recorded ref.

Critical source-level correction: verify_url performs HEAD and falls back to GET for selected status errors; accepts final HTTP 200. verify_sources deduplicates URLs and records live/dead lists. This is *URL reachability*, not semantic verification of an assertion. It can accept a page that contradicts the script, and a paywalled or temporarily unavailable source can still be valid evidence. Do not import a rule to drop a source and leave its unsupported claim in the video. Reuse a reachability report as nonauthoritative maintenance metadata. Claim acceptance still depends on evidence passage/locator, interpretation, date, identity, and conflict/uncertainty review.

Useful pipeline patterns: a reproducibility manifest with input hashes, renderer hashes, lockfile and actual executable identity; persistent asset indexing; output QC via media probing; iteration caps on duration adjustment. Upstream qc_final.py sets ±5% duration tolerance, -16 LUFS target and ±1 LU tolerance; these are upstream preset settings, not universal ATLAS standards. Upstream duration extension via LLM risks padding and unsourced claims; favor a shorter truthful narrative or add only independently verified missing content, then measure TTS length. Upstream trend research is not a valid historical-source search method. Generic media retrieval based on relevance cannot establish historical accuracy.

Other discovered candidate repositories (README/search level only, not selected): https://github.com/yashu-7/SynthReel (local-first pipeline), https://github.com/lajwithsingh/Chronicle (visual continuity), https://github.com/Cesium1377/youtube-documentary-automation (chapter-based writing/research), https://github.com/Bilal140202/ai-documentary-studio (multi-agent workflow), https://github.com/bouclem/OpenAnimateMyMaps (browser map export; README warns historical polygons are coarse hand-authored approximations). Do not copy claims or adopt dependencies from those repositories without focused code, provenance and license review.

## 17. Existing ATLAS source inspection: actual integration anchors
Source files read from current main during this research, identified by file blob SHA below; not a Production test and main may advance. Use existing authoritative owner rather than invent new data stores.
| Path / inspected blob | Actual observation | Adaptation |
|---|---|---|
| atlas-reader.js / e1d791cab2af2ca78e61a3519821eed25c3f62b5 | AtlasReader.loadPersonPolitics consumes /api/atlas-read; requires runtime-person-politics-v1 source and validates row shape/chronology/duplicate IDs; no fallback, no-store fetch | Reuse validated read path for activities; cache a bounded verified snapshot in story session only, not stale default public cache. Returned rows alone do not establish all claims/geometry or release pinning. |
| api/atlas-read.js / 46767dc2374d7dd60fb741622f611377a9afb73d | Lines 119–143 return deployment runtime identity including Git commit, provider/environment/region; separate publication read-handler exists | Deployment Git SHA is not automatically historical data release ID. Read publication metadata and verify actual content-version semantics before defining pin. No schema change by default. |
| atlas-person-spacetime-model.js / 9ab0ba3091de161d0efeff726521794df5cbb96b | historicalYearToOrdinal, ordinalToHistoricalYear, yearLabel, normalized intervals, reviewed Place function source refs, source-backed placement segments | Reuse time conversion and evidence. Do not conflate placement evidence with territorial control or person location. |
| atlas-person-spacetime-time-projection.js / e00abc4d16ac2ce4f886b75f80528fedc2e663f5 | createUniformTimeProjection delegates to model; rejects invalid range/year zero; has forward/inverse Y conversion | Share historical coordinate math, never move historical anchors to fit narration. |
| atlas-person-spacetime-exploration.js / 4286904739d77fd3e47f33368f3b18fa03eaf2e8 | focusScrollTarget helper exists | Candidate for guided focus; use existing selection/navigation contract after exact integration review. |
| atlas-person-spacetime-view.js / f030e8f116d95b238749683744ad6f6d7e02e548 | Uses ATLAS_CLIENT_DATA_STORE; separates core/optional asset loads; caches promises; renderSelectionEvidence separates historical and display sources | Preserve shared data store and optional-load pattern; carry separate historical/display provenance; don't force renderer capture code into existing UI. |
| atlas-person-domain-registry.js / 9e450b4e5403af2bd49f04029f344eac0da5ffba | Registry source file exists and was read | Reuse canonical palette, no separate color semantics. |

Existing product roadmap docs/ATLAS_PRODUCT_UPGRADE_ROADMAP_20261120.md already contains proposals for Curated History, World Moment, and verified connections. Align with that scope; history presentation is not a new canonical authority. Actual available geometry, event and source detail coverage remains to be tested from the existing read contracts, not asserted from tree names.

## 18. Korean narration, synchronization, captions, factual source receipts
WhisperX alignment file https://github.com/m-bain/whisperX/blob/8d8e43bf3698dd1df4b011c0f1a8dd1d468ae365/whisperx/alignment.py lines 71–149 includes Korean alignment model kresnik/wav2vec2-large-xlsr-korean and support for a local model cache. Code license BSD-2-Clause; inspect model card/terms separately. Alignment maps recognized speech to expected tokens, not historical truth. Use approved spoken script and check unaligned tokens; Korean spacing/morphemes, dates, foreign names, mixed scripts require sample evaluation.
Local TTS candidates (documentation-level, not installed):
- https://github.com/myshell-ai/MeloTTS and https://huggingface.co/myshell-ai/MeloTTS-Korean : Korean support; lightweight candidate; verify exact model/phonemizer terms and speech quality.
- https://github.com/resemble-ai/chatterbox : multilingual Korean support; evaluate resource requirements and licensed generic voice, no unauthorized voice cloning.
- Web Speech synthesis may be acceptable for optional browser reading, but installed voices and timings vary; not a reproducible offline master audio path by default.
- https://www.w3.org/TR/webvtt/ : use interoperable browser text tracks for captions/chapters; generate SRT or burnt-in captions from the same timing manifest for video. Timed cues must remain valid and captions accessible; retain separate readable transcript and source links.

Suggested source receipt (derived, noncanonical): claim_ref, canonical source_id, locator, evidence_version, support/contradiction/qualification disposition, interpretation note, checked_at; content hash only when permitted and meaningful. URL health recorded separately. Avoid storing copyrighted source text wholesale. Citation completeness counts unique factual claims with support, not number of URLs. An editorial question, transition, or clearly attributed hypothesis need not be misrepresented as a factual assertion.

Audio-first timing: compose display_text/spoken_text separately; synthesize scene narration; measure actual duration; align tokens; resolve semantic cue IDs to time; plan remaining visual scene timing; publish one timing manifest. Editing silence/breaths must update every dependent cue using the same edit map or rerun alignment. Use short samples with BCE, reign years, decimals, percentages, foreign place/person names, and Korean counters. Unaligned factual terms get review or scene-level cue fallback, not invented millisecond timing.

## 19. Concrete future reuse decisions and acceptance protocol
A. Web exploration first: native state adapter inspired by Strata + ATLAS existing time/focus/reader functions; use a compact chapter data fixture of actual reviewed references. No new React/MapLibre dependency solely to reproduce a tour.
B. Map story stage: borrow MapStage's render/seek/readiness and scene spec separation, map-animations-kit's pure frame evaluator, but choose actual existing map layer technology after source audit. Keep interaction and historical time separate from media clock.
C. Export: compare native headless frame capture + FFmpeg with HyperFrames on the same 10–20 s exact scene. If live map capture unreliable, export map layer with native renderer then compose baked map, independent overlays and audio. Prefer lower integration cost that actually meets determinism; do not commit to two production renderers prematurely.
D. Narration: first synthesize a small Korean sample using an available legally usable TTS; derive timing, try alignment only if provider timing insufficient. No paid service or account upgrade.
E. QC: FFmpeg docs https://ffmpeg.org/ffmpeg-filters.html and https://ffmpeg.org/ffprobe.html for stream lengths, blackdetect, silencedetect, loudnorm, freeze detection and encoding. Define intentional opening/closing stills or silence. A blank map layer, text outside frame or missing citation is a failure; a quiet but intentional shot is not. Render contact sheets and manually inspect risk timestamps. No arbitrary quality percentages advertised.

Future comparison matrix (planned, NOT results): same pinned scene, same width/height/fps/assets and fonts, 0/middle/end plus random seek, camera transitions, Korean overlays, explicit missing asset fault. Record first-load and warm-render wall clock, per-frame readiness timeout, CPU peak RSS, GPU renderer identity, output size, request count, exact audio/subtitle offsets, and representative screenshot difference (same pinned environment; cross-platform pixel equality not assumed). At 17 min and 30 fps, raw 1920x1080 RGB buffers total about 190 GB decimal if all frames retained uncompressed; stream or segment instead. 2-hour wall-clock target implies at most ~235 ms/frame on average if ALL time is spent rendering 30,600 frames, leaving less after research/voice/asset creation; this is arithmetic, not a benchmark.

Test cases to preserve: unsupported claim; live-but-irrelevant URL; historical year zero; uncertain boundary; geometry missing; map tile idle timeout; missing font; non-monotonic cue; zero-duration transition; repeated seek; reverse seek; user exits tour; navigation restore; intentional silent intro; unintentional blank map; audio tail truncation; missing attribution. Fail only necessary stage; stop invalid publications; do not expand canonical schema to satisfy one demonstration.

## 20. Work-unit closeout and next source-level frontier
Second-pass research delivered: 8 repository candidates with observed code-license metadata (one unresolved), exact source paths/refs, source-level rendering compatibility correction, URL-verifier limitation, ATLAS code reuse anchors, Korean narration and export/QC protocol. No executable implementation, rendering benchmark, upstream code copied, or Production release; no claim to have found original Showcle video. The initial document is preserved with this supplement and should be read together.
Next *if further research is requested*: identify exact original video via user-provided URL; audit MapStage actual mapstage-story.js + schema and verify-render harness; compare HyperFrames direct/baked map sample using controlled local executor; inspect ATLAS exact read-publication and scene adapter contract. Do not automatically launch these as production development, open a PR, or create a paid job on the strength of this document alone.
