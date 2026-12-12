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
