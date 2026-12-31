import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const read=name=>fs.readFileSync(new URL("../"+name,import.meta.url),"utf8");
test("editorial masthead reuses existing authority navigation at wide widths",()=>{
 const css=read("atlas-ui-visual-foundation.css"), html=read("index.html"), shell=read("atlas-responsive-shell.css");
 assert.match(css,/@media \(min-width:1240px\)/);
 assert.match(css,/\.workspace-shell \.sidebar \{ position:relative/);
 assert.match(css,/\.workspace-shell \.sidebar \.nav-list \{ display:flex/);
 assert.match(shell,/@media\(min-width:761px\) and \(max-width:1239px\)/);
 for(const domain of ["dashboard","persons","polities","places","events","sources","geometry"]) assert.equal((html.match(new RegExp('data-atlas-domain="'+domain+'"',"g"))||[]).length,2);
 assert.match(html,/atlas-responsive-shell\.js/);
 assert.match(html,/atlas-main-authority-nav\.js/);
});
test("editorial theme keeps chronology controls, semantic accents and native focus",()=>{
 const css=read("atlas-person-era-navigation.css"), mobile=read("atlas-ui-mobile-v8.css"), reg=read("atlas-person-monumental-register.css");
 assert.match(css,/Editorial chronology index, desktop only/);
 assert.match(css,/\.person-era-jump:focus-visible/);
 assert.match(mobile,/\.person-era-nav-step \{\s*width: 44px/);
 assert.match(mobile,/\.person-domain-filter \{\s*min-height: 44px/);
 for(const d of ["governance","military","science","technology","commerce","culture","religion","exploration"]) assert.ok(reg.includes('data-representative-domain="'+d+'"'));
 assert.match(reg,/grid-template-areas:\s*"identity range"\s*"activities activities"/);
});

test("mobile facet disclosure preserves canonical filter controls and sticky geometry",()=>{
 const nav=read("atlas-person-era-navigation.js"), mobile=read("atlas-ui-mobile-v8.css");
 assert.match(nav,/filterToggle\.setAttribute\("aria-controls", "personEraPolityFilter personEraRelationFilter"\)/);
 assert.match(nav,/controls\.append\(search, filterToggle, select, relation\)/);
 assert.match(nav,/filterToggle\.setAttribute\("aria-expanded", String\(expanded\)\);\s*syncFilterDisclosureLabel\(filterToggle\);\s*syncStickyGeometry\(\);\s*scheduleViewportUpdate\(\);/);
 assert.match(nav,/button\.setAttribute\("aria-label", count \?/);
 assert.match(mobile,/\.person-era-filter-toggle\s*\{\s*display:none;/);
 assert.match(mobile,/\.person-era-filter-toggle\[aria-expanded="false"\] ~ select \{ display:none;/);
 assert.match(mobile,/\.person-era-filter-toggle\[aria-expanded="true"\] ~ select \{ display:block;/);
 assert.ok(mobile.indexOf("Mobile editorial reading:")<mobile.indexOf("VIS3-05T-D"));
});

test("intermediate register keeps chapter labels readable and native scrollbars in the material palette",()=>{
 const register=read("atlas-person-monumental-register.css"), foundation=read("atlas-ui-visual-foundation.css");
 assert.match(register,/@media \(min-width: 761px\) and \(max-width: 1239px\) \{\s*\.person-card-grid\.person-table-grid\.person-monumental-register \{\s*--atlas-register-era-width: 96px;/);
 assert.match(register,/\.person-monumental-register \.person-era-band > span,\s*\.person-monumental-register \.person-era-band-range \{\s*word-break: keep-all;\s*overflow-wrap: normal;/);
 assert.match(foundation,/scrollbar-color: #71858b var\(--atlas-canvas-deep\);/);
});

test("editorial chronicle separates exploration from authoring while preserving existing detail DOM",()=>{
 const css=read("atlas-person-chronicle-detail.css"), js=read("atlas-person-main.js"), browser=read("scripts/verify-editorial-register-browser.mjs");
 const editorial=css.slice(css.indexOf("/* EDITORIAL-CHRONICLE"));
 assert.match(editorial,/#personMainDetail \.person-chronicle-activity \.person-activity-actions \{[^}]*opacity: 1;/);
 assert.match(editorial,/#personMainDetail \.person-chronicle-activity \.person-activity-world-link \{\s*min-height: 44px;/);
 assert.match(editorial,/#personMainDetail > \.person-detail-overlay-close \{\s*width: 44px;\s*height: 44px;/);
 assert.match(editorial,/\.person-activity-actions \.mini-btn\.delete:focus-visible/);
 assert.match(js,/data-person-open-activity=/);
 assert.match(js,/data-authoring-action="delete"/);
 assert.match(browser,/activities:person\.activity_summaries/);
 assert.match(browser,/detail\.actionHeight>=44&&detail\.closeHeight>=44/);
});

test("editorial spacetime keeps uncertainty disclosure available on mobile and touch controls readable",()=>{
 const mobile=read("atlas-person-spacetime-mobile-v8.css"), canvas=read("atlas-person-spacetime-monumental-canvas.css"), tools=read("atlas-person-spacetime-instrument-tools.css"), view=read("atlas-person-spacetime-view.js");
 assert.match(mobile,/\.spacetime-precision-legend \{\s*display: block;/);
 assert.match(mobile,/\.spacetime-precision-legend\[open\] \.spacetime-precision-content \{\s*position: static;\s*display: grid;/);
 assert.match(mobile,/\.spacetime-precision-legend > summary \{\s*height: 44px;/);
 assert.match(mobile,/\.spacetime-camera button,\s*[^\n]+\.spacetime-camera output \{\s*height: 44px;/);
 assert.match(mobile,/\.spacetime-year-jump button \{\s*min-height: 44px;/);
 assert.match(canvas,/scrollbar-color: #71858b var\(--atlas-canvas-deep\);/);
 assert.match(tools,/\.spacetime-controls input::placeholder \{\s*color: var\(--atlas-text-muted\);/);
 assert.match(view,/점선은 배치 정밀도 범위이며 실제 이동 경로가 아닙니다/);
});

test("editorial world maintains readable context and distinguishes era and region boundaries",()=>{
 const canvas=read("atlas-person-spacetime-monumental-canvas.css"), ticks=read("atlas-person-spacetime-precision-ticks-v2.css"), browser=read("scripts/verify-editorial-register-browser.mjs");
 assert.match(canvas,/\.spacetime-canvas\.has-person-selection \.spacetime-track-label:not\(\.is-selected\) \{\s*opacity: \.68 !important;/);
 assert.match(canvas,/\.spacetime-track-label:not\(\.is-selected\):is\(:hover,:focus-visible\) \{\s*opacity: 1 !important;/);
 const worldStart=canvas.indexOf("/* EDITORIAL-WORLD"), worldEnd=canvas.indexOf("/* Political context remains distinct",worldStart+1);
 assert.ok(worldStart>=0&&worldEnd>worldStart,"Editorial material must remain separate from political context and search layout");
 const world=canvas.slice(worldStart,worldEnd);
 const politicalEnd=canvas.indexOf("/* Search remains a filter",worldEnd+1);
 assert.ok(politicalEnd>worldEnd);
 assert.doesNotMatch(canvas.slice(worldEnd,politicalEnd),/--spacetime-person-domain-[a-z-]+\s*:|\b(?:width|height|top|left|position|transform|font-size|z-index)\s*:/);
 assert.match(world,/\.spacetime-region-line \{\s*background: var\(--atlas-divider\);/);
 assert.match(world,/\.spacetime-era-boundary \{[^}]*var\(--atlas-honor-metal\)/);
 assert.doesNotMatch(world,/\b(?:width|height|top|left|position|transform|font-size|z-index)\s*:|--spacetime-person-domain-[a-z-]+\s*:/);
 assert.match(ticks,/span\.is-major \{\s*color: var\(--atlas-text-strong\);/);
 assert.match(browser,/fixtureSpatialIndex/);
 assert.match(browser,/world\.selected,uid\(7\)/);
});

test("editorial polity distinguishes observed activities from actual polity duration and preserves dossier",()=>{
 const css=read("atlas-polity-review-workbench.css"), js=read("atlas-polity-review-workbench.js"), dossier=read("atlas-polity-dossier-view.js"), browser=read("scripts/verify-editorial-register-browser.mjs");
 assert.match(js,/class="polity-browser-observed"><small>관측 활동 범위<\/small><b>/);
 assert.match(dossier,/표시 범위는 명칭 자체의 존속기간이 아니라/);
 assert.match(css,/\.polity-browser-shell \.polity-browser-card > summary::after \{\s*content: "\+"/);
 assert.match(css,/\.polity-browser-shell \.polity-browser-card\[open\] > summary::after \{\s*content: "−"/);
 assert.match(css,/\.polity-browser-shell \.polity-dossier-section-head h4 \{\s*font-size: 17px;/);
 assert.match(browser,/polity\.sections,5/);
 assert.match(browser,/polity\.activities,2/);
});

test("editorial dashboard provides native distribution jumps and truthful whole-person shares",()=>{
 const css=read("atlas-dashboard-monumental-v11.css"), js=read("atlas-dashboard.js"), browser=read("scripts/verify-editorial-register-browser.mjs");
 assert.match(js,/const domainTotal = k\.persons;/);
 assert.match(js,/Number\.isFinite\(count\) && Number\.isFinite\(domainTotal\) && domainTotal > 0/);
 assert.match(js,/전체 등록 인물 대비/);
 assert.match(js,/미분류 <b>/);
 for(const id of ["dashboardDomainDistribution","dashboardEraRegionDistribution","dashboardPolityDistribution"]){
   assert.ok(js.includes('data-dashboard-section="'+id+'"'));
   assert.ok(js.includes('id="'+id+'"'));
 }
 assert.match(js,/section\.focus\(\{preventScroll:true\}\);/);
 assert.match(css,/\.dashboard-control-center \.dashboard-domain-share-track i \{[^}]*background: var\(--dashboard-domain-color\);/);
 assert.match(browser,/dashboard\.bars,8/);
 assert.match(browser,/document\.activeElement\.id/);
});

test("editorial cross-screen QA keeps native polity control ink readable and both dashboard explanations",()=>{
 const css=read("atlas-polity-review-workbench.css"), dash=read("atlas-dashboard.js"), browser=read("scripts/verify-editorial-register-browser.mjs");
 const qa=css.slice(css.indexOf("/* EDITORIAL-QA"));
 assert.match(qa,/\.polity-browser-filters button:not\(\.is-active\) \{\s*color: var\(--atlas-text-strong\);/);
 assert.match(qa,/input\[type="search"\]::placeholder \{\s*color: var\(--atlas-text-secondary\);/);
 assert.match(dash,/전체 등록 인물 대비 · 분야 8색 체계 적용/);
 assert.match(browser,/polityContrast\.filter>=4\.5&&polityContrast\.placeholder>=4\.5/);
});

test("editorial heatmap QA overrides light-theme ink and measures the actual density overlay",()=>{
 const css=read("atlas-dashboard-monumental-v11.css"), browser=read("scripts/verify-editorial-register-browser.mjs");
 const qa=css.slice(css.indexOf("/* EDITORIAL-HEATMAP-QA"));
 assert.match(qa,/\.dashboard-heatmap tbody td > strong,[\s\S]*?color: var\(--atlas-text-strong\);/);
 assert.match(qa,/data-level="5"\] \{ background: color-mix\(in srgb, #4276bd 76%, #14232c\)/);
 assert.match(browser,/getComputedStyle\(cell,"::before"\)/);
 assert.match(browser,/heatmapContrast\.minimum>=4\.5/);
});

test("phase II identity uses a single geometric vector mark with an accessible forced-colors fallback",()=>{
 const css=read("atlas-ui-phase3-ornaments.css"), html=read("index.html"), browser=read("scripts/verify-editorial-register-browser.mjs");
 const s=css.slice(css.indexOf("/* EDITORIAL-IDENTITY-II"));
 assert.match(css,/\.atlas-o-shell-signet::before \{\s*inset:0;\s*background:url\("\.\/assets\/ui-ornaments\/atlas-identity-seal\.svg"\)/);
 const seal=read("assets/ui-ornaments/atlas-identity-seal.svg");
 assert.match(seal,/viewBox="0 0 36 36"/);
 assert.doesNotMatch(seal,/<(?:script|image|foreignObject|text)\b/);
 assert.match(s,/opacity:calc\(1 - var\(--atlas-o-ornament-presence\)\)/);
 assert.match(s,/@media \(forced-colors:active\)[\s\S]*?opacity:1;color:CanvasText/);
 assert.equal((html.match(/atlas-o-shell-signet" data-atlas-o-decor aria-hidden="true"/g)||[]).length,2);
 assert.match(html,/identity=20261224-v3/);
 assert.match(browser,/identity\.every\(m=>m\.vector/);
});

test("phase II typography preserves semantic ink while separating inscriptions from dates",()=>{
 const foundation=read("atlas-ui-visual-foundation.css"), register=read("atlas-person-monumental-register.css"), detail=read("atlas-person-chronicle-detail.css"), browser=read("scripts/verify-editorial-register-browser.mjs");
 for(const source of [foundation,register,detail])assert.ok(source.includes("/* EDITORIAL-TYPE-II"));
 assert.match(register,/font-variant-numeric: lining-nums tabular-nums/);
 assert.match(detail,/font-variant-numeric: lining-nums tabular-nums/);
 assert.match(browser,/typography\.dateNumerals\.includes\("tabular-nums"\)/);
});

test("phase II material harmony uses established neutral roles without changing semantic domain ownership",()=>{
 const foundation=read("atlas-ui-visual-foundation.css"), reg=read("atlas-person-monumental-register.css"), dash=read("atlas-dashboard-monumental-v11.css"), browser=read("scripts/verify-editorial-register-browser.mjs");
 for(const css of [foundation,reg,dash]){
   const block=css.slice(css.indexOf("/* EDITORIAL-COLOR-II"));
   assert.ok(block.includes("var(--atlas-"));
   assert.doesNotMatch(block,/--atlas-person-domain-[a-z-]+\s*:/);
 }
 assert.match(browser,/assert.equal\(material.nav,material.expectedNav/);
 assert.match(browser,/assert.equal\(material.register,material.expectedRegister/);
});

test("phase II engraving reuses the noninteractive chapter margin and keeps the factual timeline separate",()=>{
 const reg=read("atlas-person-monumental-register.css"), detail=read("atlas-person-chronicle-detail.css"), html=read("index.html"), browser=read("scripts/verify-editorial-register-browser.mjs");
 const start=reg.indexOf("/* EDITORIAL-ENGRAVING-II"), next=reg.indexOf("/* EDITORIAL-LAYOUT-II",start+1);
 assert.ok(start>=0&&next>start,"Engraving and independent layout sections must remain ordered");
 const block=reg.slice(start,next);
 assert.match(block,/@media \(min-width:761px\) and \(forced-colors:none\)/);
 assert.match(block,/\.person-era-band::after/);
 assert.match(block,/repeating-linear-gradient/);
 assert.match(block,/pointer-events: none/);
 assert.doesNotMatch(block,/\.spacetime-|--atlas-person-domain-|grid-template/);
 assert.match(detail,/EDITORIAL-ENGRAVING-II[\s\S]*?\.person-detail-section-index/);
 assert.equal((html.match(/engraving=20261225-v1/g)||[]).length,2);
 assert.match(browser,/engraving\.pointerEvents==="none"/);
 assert.doesNotMatch(browser,/i\.src="\/assets\/ui-ornaments\/atlas-identity-seal\.svg";\}\)\(\)/);
});

test("phase II register layout shares compact track ownership and adds Person-only mobile reading inset",()=>{
 const reg=read("atlas-person-monumental-register.css"), shell=read("atlas-person-compact-shell.css"), html=read("index.html"), browser=read("scripts/verify-editorial-register-browser.mjs");
 assert.match(reg,/grid-template-columns: var\(--atlas-register-era-width\) var\(--atlas-register-compact-columns,/);
 assert.match(reg,/--atlas-register-compact-columns: minmax\(0, 1\.22fr\) minmax\(142px, \.86fr\) 56px/);
 assert.match(shell,/#personDomainRoot \.person-main-view \{\s*box-sizing: border-box;\s*padding-inline: clamp\(3px, 1\.5vw, 8px\)/);
 assert.equal((html.match(/layout=20261225-v1/g)||[]).length,2);
 assert.match(browser,/columns\.header\.slice\(1\)\.every/);
 assert.match(browser,/inset\.padding>=5/);
});
