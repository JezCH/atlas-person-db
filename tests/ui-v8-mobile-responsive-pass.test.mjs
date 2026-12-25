import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("UI V8 loads the static mobile hierarchy layer after Person Chronicle Detail", () => {
  const html = read("index.html");
  const detail = html.indexOf("atlas-person-chronicle-detail.css?v=20261008-detail-lux2-chronicle-v1");
  const mobile = html.indexOf("atlas-ui-mobile-v8.css?v=20261117-vis3-05t-mobile-caption-v1");
  assert.ok(detail >= 0);
  assert.ok(mobile > detail);
  assert.match(html, /atlas-main-authority-nav\.js\?v=[a-z0-9-]+/);
});

test("UI V8 prevents document-width overflow at the 390px acceptance surface", () => {
  const css = read("atlas-ui-mobile-v8.css");
  const spacetime = read("atlas-person-spacetime-mobile-v8.css");

  assert.match(css, /@media \(max-width: 760px\)/);
  assert.match(css, /html,\n  body \{\n    overflow-x: clip;/);
  assert.match(css, /\.person-card-grid\.person-table-grid \{[\s\S]*?max-width: 100%/);
  assert.match(spacetime, /\.person-spacetime-mount\[data-spacetime-tools="instrument-v7"\] \{[\s\S]*?overflow-x: clip/);
  assert.match(spacetime, /\.spacetime-workspace \{[\s\S]*?grid-template-columns: minmax\(0,1fr\)/);
});

test("UI V8 gives Person mobile controls sequential hierarchy instead of three cramped controls", () => {
  const css = read("atlas-ui-mobile-v8.css");

  assert.match(css, /\.person-era-navigator \{[\s\S]*?top: 58px/);
  assert.match(css, /background: rgba\(20,35,44,\.975\)/);
  assert.match(css, /\.person-era-search,[\s\S]*?border-bottom: 1px solid #40484d/);
  assert.match(css, /@media \(max-width: 520px\)[\s\S]*?\.person-era-nav-controls \{[\s\S]*?grid-template-columns: minmax\(0,1fr\) minmax\(0,1fr\)/);
  assert.match(css, /\.person-era-search \{\n    grid-column: 1 \/ -1;/);
  assert.match(css, /\.person-domain-filter\.is-active \{[\s\S]*?border-color: var\(--person-filter-domain-color\)/);
});

test("UI P4 leaves compact Person Register geometry to one canonical mobile owner", () => {
  const shell = read("atlas-ui-mobile-v8.css");
  const register = read("atlas-person-monumental-register.css");

  assert.match(shell, /P4 ownership boundary: compact Person Register geometry is defined only in/);
  assert.doesNotMatch(shell, /\.person-monumental-register \.person-register-entry \{[\s\S]*?grid-template-columns:/);
  assert.match(register, /grid-template-areas: "identity activities range"/);
  assert.doesNotMatch(register, /--atlas-person-mobile-count-width/);
  assert.match(register, /has-multiple-activities \.person-register-activities \{[\s\S]*?grid-column: 2 \/ 4;/s);
  assert.doesNotMatch(register, /grid-template-areas: "identity activities range count"/);
  assert.match(register, /padding: 7px 0/);
  assert.match(register, /\.person-table-identity > \.person-card-canonical,[\s\S]*?\.person-table-status-inline \{\s*display: none;/s);
  assert.match(register, /overflow-x: clip/);

  const view = read("atlas-person-table-view.js");
  assert.match(view, /person-register-activities/);
  assert.match(view, /person-register-count/);
});

test("UI V8 keeps real portraits ahead of identity, but absent portraits yield to historical facts", () => {
  const css = read("atlas-ui-mobile-v8.css");
  const chronicle = read("atlas-person-chronicle-detail.css");

  assert.ok(css.includes("A real portrait leads; the existing Chronicle no-portrait rule"));
  assert.ok(chronicle.includes(".person-detail-portrait:not(.has-portrait)"));
  assert.match(chronicle, /\.person-detail-portrait:not\(\.has-portrait\)\s*\{[\s\S]*?order: 2;/);
  assert.match(css, /#personMainDetail\.person-main-detail \{[\s\S]*?width: calc\(100vw - 8px\)/);
  assert.match(css, /\.person-chronicle-hero \.person-detail-portrait \{\n    width: min\(248px, 70vw\)/);
  assert.match(css, /\.person-chronicle-identity \{\n    text-align: center;/);
  assert.match(css, /\.person-detail-status \{\n    justify-content: center;/);
  assert.match(css, /@media \(max-width: 390px\)[\s\S]*?width: min\(230px, 68vw\)/);
});

test("UI V8 loads Spacetime mobile CSS after V7 and keeps the toolbar two-tier", () => {
  const nav = read("atlas-main-authority-nav.js");
  const v7 = "atlas-person-spacetime-instrument-tools.css?v=20261008-spacetime-l2-instrument-finish-v1";
  const v8 = "atlas-person-spacetime-mobile-v8.css?v=20261007-spacetime-m4-mobile-material-v1";
  const css = read("atlas-person-spacetime-mobile-v8.css");

  assert.ok(nav.includes(v7));
  assert.ok(nav.includes(v8));
  assert.ok(nav.indexOf(v7) < nav.indexOf(v8));
  assert.match(css, /Two-tier toolbar: search \+ region, then camera \+ year/);
  assert.match(css, /\.spacetime-controls \{[\s\S]*?grid-template-columns: minmax\(174px,1\.1fr\) minmax\(0,1fr\)/);
  assert.match(css, /\.spacetime-camera \{[\s\S]*?grid-template-columns: 44px minmax\(38px,1fr\) 44px 44px/);
  assert.match(css, /\.spacetime-precision-legend \{\n    display: block;/);
  assert.match(css, /\.spacetime-precision-legend\[open\] \.spacetime-precision-content \{\s*position: static;/);
});

test("UI V8 prioritizes macroregions on mobile and lets existing semantic LOD restore subregions above overview", () => {
  const css = read("atlas-person-spacetime-mobile-v8.css");
  const view = read("atlas-person-spacetime-view.js");

  assert.match(css, /Macroregion first\. Subregion returns above overview zoom through existing LOD/);
  assert.match(css, /\.spacetime-frame\[data-spacetime-overview="true"\] \.spacetime-region-head-layer\.is-subregion \{\n    opacity: 0 !important;/);
  assert.match(css, /\.spacetime-region-head-layer\.is-place,[\s\S]*?opacity: 0 !important/);
  assert.match(css, /\.spacetime-era-boundary-emblem \{[\s\S]*?width: 5px/);
  assert.match(view, /data-spacetime-overview="\$\{cameraZoom <= CAMERA_DEFAULT_ZOOM \? "true" : "false"\}"/);
  assert.match(view, /style="opacity:\$\{spaceHeader\.subregion_opacity\}"/);
});

test("UI V8 keeps mobile side tools compact and selection-driven", () => {
  const css = read("atlas-person-spacetime-mobile-v8.css");

  assert.match(css, /Sidecar hierarchy: minimap before inspector, selection expands inspector/);
  assert.match(css, /\.spacetime-minimap \{[\s\S]*?order: 1/);
  assert.match(css, /\.spacetime-sticky-inspector \{[\s\S]*?order: 2/);
  assert.match(css, /\.spacetime-minimap-surface \{\n    height: 88px;/);
  assert.match(css, /\.spacetime-sticky-inspector\.is-empty \{[\s\S]*?max-height: 49px/);
  assert.match(css, /@media \(max-width: 390px\)[\s\S]*?\.spacetime-minimap-surface \{\n    height: 76px;/);
});

test("UI V8 syncs mobile appbar title with the active authority domain", () => {
  const nav = read("atlas-main-authority-nav.js");
  assert.match(nav, /const mobileTitle = document\.querySelector\("\.mobile-appbar-title strong"\)/);
  assert.match(nav, /const mobileSubtitle = document\.querySelector\("\.mobile-appbar-title small"\)/);
  assert.match(nav, /mobileTitle\.textContent = meta\?\.label \|\| personHeading\.title/);
  assert.match(nav, /mobileSubtitle\.textContent = "문명 역사 아틀라스"/);
});

test("UI V8 leaves Spacetime geometry constants and data paths unchanged", () => {
  const view = read("atlas-person-spacetime-view.js");
  assert.match(view, /const CAMERA_MIN_ZOOM = 0\.5;/);
  assert.match(view, /const CAMERA_DEFAULT_ZOOM = 5;/);
  assert.match(view, /const CAMERA_MAX_ZOOM = 15;/);
  assert.match(view, /const GLOBAL_EXTENT_COMPRESSION = 0\.748;/);
  assert.match(view, /const MOBILE_AXIS_WIDTH = 80;/);
  assert.match(view, /const MOBILE_ERA_AXIS_WIDTH = 36;/);
  assert.match(view, /const MOBILE_PRESENTATION_SCALE = 0\.46;/);
  assert.match(view, /dataStore\.loadSpatialIndex/);
  assert.match(view, /dataStore\.loadPersons/);
});


test("SPACETIME-M4 keeps mobile late edges on shared material tokens", () => {
  const css = read("atlas-person-spacetime-mobile-v8.css");

  assert.match(css, /SPACETIME-M4 — Mobile late material ownership/);
  assert.match(css, /\.spacetime-camera button,[\s\S]*?\.spacetime-camera output \{[\s\S]*?border-left: 1px solid var\(--atlas-material-hairline-soft\)/);
  assert.match(css, /\.spacetime-camera button:first-of-type \{[\s\S]*?border-left: 1px solid var\(--atlas-material-hairline-soft\)/);
  assert.match(css, /\.spacetime-status-more-content \{[\s\S]*?border-top: 1px solid var\(--atlas-material-hairline-soft\)/);
  assert.doesNotMatch(css, /#2c3338|#2d3439/);
});


test("MOBILE-ERA1 restores shared Era focus and interaction ownership after Mobile V8", () => {
  const css = read("atlas-ui-mobile-v8.css");
  const start = css.indexOf("MOBILE-ERA1 — Late Era ownership repair");
  const end = css.indexOf("@media (prefers-reduced-motion: reduce)", start);
  assert.ok(start >= 0 && end > start);
  const ownership = css.slice(start, end);

  assert.match(ownership, /\.person-era-search:focus,[\s\S]*?outline: 1px solid var\(--atlas-focus-ring\)/);
  assert.match(ownership, /\.person-era-nav-step:hover:not\(:disabled\) \{[^}]*var\(--atlas-material-wash-hover\)/);
  assert.match(ownership, /\.person-era-nav-step:focus-visible \{[^}]*var\(--atlas-focus-ring\)/);
  assert.match(ownership, /\.person-era-jump:hover \{[^}]*var\(--atlas-material-wash-hover\)[^}]*!important/);
  assert.match(ownership, /\.person-era-jump\.is-current \{[^}]*var\(--atlas-material-wash-selected\)[^}]*var\(--atlas-material-rail-soft\)/);
  assert.match(ownership, /\.person-era-jump\.person-era-unknown::before \{[^}]*var\(--atlas-material-hairline-strong\)/);
  assert.match(ownership, /\.person-domain-filter-row \{[^}]*var\(--atlas-material-hairline-soft\)/);
  assert.match(ownership, /\.person-domain-filter\.is-active \{[^}]*var\(--atlas-material-wash-selected\)[^}]*var\(--person-filter-domain-color\)/);
  assert.match(ownership, /@media \(max-width: 760px\) and \(hover: hover\) \{[\s\S]*?\.person-domain-filter:hover:not\(\.is-active\) \{[^}]*var\(--atlas-material-wash-hover\)/);

  assert.doesNotMatch(ownership, /rgba\(255,255,255,\.(?:018|02)\)|rgba\(192,174,136,\.35\)|#343b40|#3a4247|#2d3439/);
  assert.doesNotMatch(ownership, /\n\s*(?:width|height|min-width|min-height|padding|font-size|line-height|border-radius)\s*:/);
});
