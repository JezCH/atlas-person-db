import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';

const navSource = fs.readFileSync(new URL('../atlas-person-era-navigation.js', import.meta.url), 'utf8');
const navCss = fs.readFileSync(new URL('../atlas-person-era-navigation.css', import.meta.url), 'utf8');
const eraModelSource = fs.readFileSync(new URL('../atlas-person-era-model.js', import.meta.url), 'utf8');
const tableSource = fs.readFileSync(new URL('../atlas-person-table-view.js', import.meta.url), 'utf8');
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('era navigation consumes rendered era bands instead of creating a second chronology model', () => {
  assert.match(navSource, /\.person-era-group\[data-atlas-era\]/);
  assert.match(navSource, /\.person-era-band/);
  assert.match(navSource, /aria-label/);
  assert.match(navSource, /atlasEra/);
  assert.doesNotMatch(navSource, /BC 1000|AD 599|AD 1492|AD 1750|AD 1914|AD 1945|AD 1991/);
  assert.match(eraModelSource, /const ERAS = Object\.freeze\(\[/);
  assert.match(tableSource, /window\.ATLAS_PERSON_ERA_MODEL/);
  assert.match(tableSource, /eraModel\.eraForYear\(year\)/);
  assert.doesNotMatch(tableSource, /const ERAS\s*=/);
});

test('era navigation owns Person search, persistent Polity/Relation filters, domain strip, and current-result status', () => {
  assert.match(navSource, /person-era-search/);
  assert.match(navSource, /search\.id = "personMainSearch"/);
  assert.match(navSource, /intro\.append\(title, status, summary\)/);
  assert.match(navSource, /controls\.append\(search, filterToggle, select, relation\)/);
  assert.match(navSource, /atlas-person-search-change/);
  assert.match(navSource, /person-era-polity-filter/);
  assert.match(navSource, /모든 정치체/);
  assert.match(navSource, /인물 \$\{state\.visibleCount\}명 · 정치체 \$\{state\.visiblePolityCount\}개/);
  assert.match(navSource, /atlas-person-polity-filter-change/);
  assert.match(navSource, /person-era-relation-filter/);
  assert.match(navSource, /모든 관계/);
  assert.match(navSource, /atlas-person-relation-filter-change/);
  assert.match(navSource, /selectedPolityId/);
  assert.match(navSource, /polityOptions/);
  assert.match(navSource, /selectedRelationId/);
  assert.match(navSource, /relationOptions/);
  assert.match(navSource, /person-domain-filter-row/);
  assert.match(navSource, /person-domain-filter-list/);
  assert.match(navSource, /ATLAS_PERSON_DOMAIN_REGISTRY/);
  assert.match(navSource, /atlas-person-domain-filter-change/);
  assert.match(navSource, /selectedDomain/);
  assert.match(navSource, /domainCounts/);
  assert.doesNotMatch(html, /atlas-person-summary-counts\.js/);
});

test('era navigation keeps search available even when the current query has no era results', () => {
  assert.match(navSource, /if \(!state\.entries\.length\)/);
  assert.match(navSource, /현재 조건에 해당하는 시대가 없습니다/);
  const zeroResultBody = navSource.slice(navSource.indexOf('if (!state.entries.length)'), navSource.indexOf('const preserved'));
  assert.doesNotMatch(zeroResultBody, /nav\.remove|existing\?\.remove/);
});

test('era navigation remains a presentation enhancement on the Person Main render lifecycle', () => {
  assert.match(navSource, /atlas-person-main-rendered/);
  assert.match(navSource, /personMainGroups/);
  assert.match(navSource, /scrollIntoView/);
  assert.match(navSource, /prefers-reduced-motion/);
  assert.doesNotMatch(navSource, /fetch\s*\(|ATLAS_SERVER_WRITE_ADAPTER|listPersons|readPerson|data-authoring-action/);
});

test('era navigation tracks current location without repeating the era count', () => {
  assert.match(navSource, /aria-current/);
  assert.match(navSource, /이전 시대로 이동/);
  assert.match(navSource, /다음 시대로 이동/);
  assert.match(navSource, /ArrowLeft/);
  assert.match(navSource, /ArrowRight/);
  assert.match(navSource, /현재 위치:/);
  assert.match(navSource, /visiblePersonCount/);
  assert.match(navSource, /const text = \[entry\.label, entry\.range\]/);
  assert.doesNotMatch(navSource, /const text = \[entry\.label, entry\.range, `\$\{entry\.count\}명 표시`\]/);
});

test('era navigation is sticky, keeps visible facet status, and pins the table header beneath its live height', () => {
  assert.match(navCss, /\.person-era-navigator\{position:sticky/);
  assert.match(navCss, /\.person-era-nav-top/);
  assert.match(navCss, /\.person-era-nav-track/);
  assert.match(navCss, /\.person-era-search/);
  assert.match(navCss, /\.person-era-polity-filter/);
  assert.match(navCss, /\.person-era-relation-filter/);
  assert.match(navCss, /\.person-domain-filter-row/);
  assert.match(navCss, /\.person-domain-filter-list\{[^}]*overflow-x:auto/);
  assert.match(navCss, /\.person-domain-filter\.is-active/);
  assert.match(navCss, /\.person-era-nav-summary/);
  assert.match(navCss, /\.person-era-nav-intro>strong\{[^}]*font-size:14px/);
  assert.match(navCss, /\.person-era-nav-current\{[^}]*font-size:11px/);
  assert.match(navCss, /\.person-era-jump-label\{[^}]*font-size:13px/);
  assert.match(navCss, /\.person-era-jump-count\{[^}]*font-size:10\.5px/);
  assert.match(navCss, /@media\(max-width:760px\)[\s\S]*\.person-era-nav-intro\{display:none\}/);
  assert.match(navCss, /@media\(max-width:760px\)[\s\S]*\.person-era-jump-label\{font-size:9px\}/);
  assert.match(navCss, /\.person-era-jump-list\{[^}]*overflow-x:auto/);
  assert.match(navCss, /\.person-era-group\{scroll-margin-top:calc\(var\(--person-table-sticky-top/);
  assert.match(navSource, /--person-table-sticky-top/);
  assert.match(navSource, /ResizeObserver/);
  assert.match(navCss, /@media\(max-width:760px\)/);
  assert.match(navCss, /@media\(max-width:520px\)/);
  assert.match(navCss, /top:62px/);
});

test('mobile Person facet controls stay inside the viewport without browser focus zoom', () => {
  const start = navCss.indexOf('@media(max-width:760px)');
  const end = navCss.indexOf('@media(max-width:520px)');
  const mobileCss = navCss.slice(start, end);
  assert.match(mobileCss, /\.person-era-navigator\{[^}]*max-width:100%[^}]*text-size-adjust:100%/);
  assert.match(mobileCss, /\.person-era-nav-controls\{[^}]*min-width:0[^}]*max-width:100%/);
  assert.match(mobileCss, /\.person-era-search,\.person-era-polity-filter,\.person-era-relation-filter\{[^}]*min-width:0[^}]*max-width:100%[^}]*font-size:16px/);
  assert.doesNotMatch(mobileCss, /\.person-era-search,\.person-era-polity-filter,\.person-era-relation-filter\{[^}]*font-size:8\.5px/);
  assert.match(mobileCss, /grid-template-columns:minmax\(0,1\.18fr\) minmax\(0,\.9fr\) minmax\(0,\.72fr\)/);
  const narrowStart = navCss.indexOf('@media(max-width:520px)');
  const narrowEnd = navCss.indexOf('@media(max-width:390px)');
  const narrowCss = navCss.slice(narrowStart, narrowEnd);
  assert.match(narrowCss, /\.person-era-search\{grid-column:auto\}/);
  assert.doesNotMatch(narrowCss, /\.person-era-search\{grid-column:1\/-1\}/);
});

test('REG-M2 applies museum instrument material without changing navigation geometry', () => {
  const start = navCss.indexOf('UI REG-M2 — Museum instrument chrome');
  const end = navCss.indexOf('@media(max-width:900px)', start);
  assert.ok(start >= 0 && end > start);
  const material = navCss.slice(start, end);

  assert.match(material, /polished|instrument|background-image/);
  assert.match(material, /\.person-era-navigator\{/);
  assert.match(material, /\.person-era-jump\.is-current/);
  assert.match(material, /\.person-domain-filter\.is-active/);
  assert.match(material, /inset 2px 0 0 var\(--person-filter-domain-color\)/);
  assert.match(material, /border-radius:3px/);

  assert.doesNotMatch(material, /grid-template-columns\s*:/);
  assert.doesNotMatch(material, /\n\s*width\s*:/);
  assert.doesNotMatch(material, /\n\s*height\s*:/);
  assert.doesNotMatch(material, /\n\s*padding\s*:/);
  assert.doesNotMatch(material, /\n\s*font-size\s*:/);
  assert.doesNotMatch(material, /\n\s*line-height\s*:/);
});

test('MOBILE-NAV1 keeps mobile navigation geometry while adopting instrument material parity', () => {
  const start = navCss.indexOf('MOBILE-NAV1 — Mobile instrument material parity');
  const end = navCss.indexOf('@media(prefers-reduced-motion:reduce)', start);
  assert.ok(start >= 0 && end > start);
  const material = navCss.slice(start, end);

  assert.match(material, /var\(--atlas-material-hairline\)/);
  assert.match(material, /var\(--atlas-material-sheen\)/);
  assert.match(material, /var\(--atlas-material-wash-hover\)/);
  assert.match(material, /var\(--atlas-material-wash-selected\)/);
  assert.doesNotMatch(material, /var\(--atlas-material-wash-active\)/);
  assert.match(material, /var\(--atlas-material-glint\)/);
  assert.match(material, /var\(--person-filter-domain-color\)/);

  assert.doesNotMatch(material, /grid-template-columns\s*:/);
  assert.doesNotMatch(material, /border-radius\s*:/);
  assert.doesNotMatch(material, /padding\s*:/);
  assert.doesNotMatch(material, /font-size\s*:/);
  assert.doesNotMatch(material, /line-height\s*:/);
  assert.doesNotMatch(material, /\n\s*width\s*:/);
  assert.doesNotMatch(material, /\n\s*height\s*:/);
  assert.doesNotMatch(material, /min-height\s*:/);
});

test('era navigation assets load after the shared era model/table grouping and before Person Main initializes', () => {
  const eraModelJs = 'atlas-person-era-model.js?v=20260909-era-10-band-v1';
  const tableJs = 'atlas-person-table-view.js?v=20261004-ui-p13-column-balance-polity-height-v1';
  const navJs = 'atlas-person-era-navigation.js?v=20260920-person-facets-sticky-v1';
  const mainJs = html.match(/atlas-person-main\.js\?v=[^"'\s>]+/)?.[0] || '';
  const paletteCss = 'atlas-person-era-palette.css?v=20260909-era-10-band-v2';
  const navCssAsset = 'atlas-person-era-navigation.css?v=20261007-era-m4-unknown-material-v1';
  const geometryCss = 'atlas-person-table-alignment.css?v=20260921-mobile-card-fit-v1';

  for (const asset of [eraModelJs, tableJs, navJs, mainJs, paletteCss, navCssAsset, geometryCss]) assert.ok(html.includes(asset));
  assert.ok(html.indexOf(eraModelJs) < html.indexOf(tableJs));
  assert.ok(html.indexOf(tableJs) < html.indexOf(navJs));
  assert.ok(html.indexOf(navJs) < html.indexOf(mainJs));
  assert.ok(html.indexOf(paletteCss) < html.indexOf(navCssAsset));
  assert.ok(html.indexOf(navCssAsset) < html.indexOf(geometryCss));
  assert.doesNotMatch(html, /atlas-person-mobile-column-widths\.css/);
});


test('era domain strip styles canonical science and rejects retired knowledge', () => {
  const canonical = ['governance','military','science','technology','commerce','culture','religion','exploration'];
  for (const code of canonical) {
    assert.match(navCss, new RegExp(`\\.person-domain-filter\\[data-domain="${code}"\\]`));
  }
  assert.match(navCss, /data-domain="science"\]\{--person-filter-domain-color:var\(--atlas-person-domain-science\)\}/);
  assert.doesNotMatch(navCss, /data-domain="knowledge"/);
  assert.doesNotMatch(navCss, /--atlas-person-domain-knowledge/);
});


test('ERA-M1 normalizes neutral era hover and current luminance without taking domain semantics', () => {
  const desktopStart = navCss.indexOf('ERA-M1 — Neutral Era navigation interaction luminance');
  const desktopEnd = navCss.indexOf('@media(max-width:900px)', desktopStart);
  assert.ok(desktopStart >= 0 && desktopEnd > desktopStart);
  const desktop = navCss.slice(desktopStart, desktopEnd);

  assert.match(desktop, /\.person-era-nav-step:hover:not\(:disabled\)[\s\S]*?var\(--atlas-material-wash-hover\)/);
  assert.match(desktop, /\.person-era-jump:hover[\s\S]*?var\(--atlas-material-wash-hover\)/);
  assert.match(desktop, /\.person-era-jump\.is-current[\s\S]*?var\(--atlas-material-wash-selected\)/);
  assert.doesNotMatch(desktop, /\.person-era-jump\.is-current[\s\S]*?var\(--atlas-material-wash-active\)/);

  const mobileStart = navCss.indexOf('MOBILE-NAV1 — Mobile instrument material parity');
  const mobileEnd = navCss.indexOf('@media(prefers-reduced-motion:reduce)', mobileStart);
  const mobile = navCss.slice(mobileStart, mobileEnd);
  assert.match(mobile, /\.person-era-nav-step:hover:not\(:disabled\),\s*\.person-era-jump:hover[\s\S]*?var\(--atlas-material-wash-hover\)/);
  assert.match(mobile, /\.person-era-jump\.is-current[\s\S]*?var\(--atlas-material-wash-selected\)/);

  assert.match(navCss, /\.person-domain-filter\.is-active[\s\S]*?var\(--person-filter-domain-color\)/);
});


test('ERA-M2 keeps domain hue semantic while sharing hover and selected surface luminance', () => {
  const desktopStart = navCss.indexOf('ERA-M2 — Semantic domain filter interaction luminance');
  const desktopEnd = navCss.indexOf('.person-domain-filter em{', desktopStart);
  assert.ok(desktopStart >= 0 && desktopEnd > desktopStart);
  const desktop = navCss.slice(desktopStart, desktopEnd);

  assert.match(desktop, /\.person-domain-filter:hover:not\(\.is-active\)[\s\S]*?var\(--atlas-material-wash-hover\)/);
  assert.match(desktop, /\.person-domain-filter\.is-active[\s\S]*?var\(--atlas-material-wash-selected\)/);
  assert.match(desktop, /\.person-domain-filter\.is-active[\s\S]*?var\(--person-filter-domain-color\)/);
  assert.doesNotMatch(desktop, /background-color:#191e21/);

  const mobileStart = navCss.indexOf('MOBILE-NAV1 — Mobile instrument material parity');
  const mobileEnd = navCss.indexOf('@media(prefers-reduced-motion:reduce)', mobileStart);
  const mobile = navCss.slice(mobileStart, mobileEnd);
  assert.match(mobile, /\.person-domain-filter\.is-active[\s\S]*?var\(--atlas-material-wash-selected\)/);
  assert.match(mobile, /\.person-domain-filter\.is-active[\s\S]*?var\(--person-filter-domain-color\)/);
  assert.match(mobile, /@media\(max-width:760px\) and \(hover:hover\)[\s\S]*?\.person-domain-filter:hover:not\(\.is-active\)[\s\S]*?var\(--atlas-material-wash-hover\)/);

  assert.match(navCss, /data-domain="science"\]\{--person-filter-domain-color:var\(--atlas-person-domain-science\)\}/);
  assert.doesNotMatch(navCss, /data-domain="knowledge"/);
});


test('ERA-M3 unifies Era control focus without changing selected-state semantics', () => {
  assert.match(navCss, /ERA-M3 — Focus language consolidation/);
  assert.match(navCss, /\.person-era-search:focus,\.person-era-polity-filter:focus,\.person-era-relation-filter:focus\{[^}]*border-color:var\(--atlas-material-hairline-strong\)[^}]*outline:1px solid var\(--atlas-focus-ring\)[^}]*outline-offset:2px/);
  assert.match(navCss, /\.person-era-nav-step:focus-visible,\.person-era-jump:focus-visible\{outline:1px solid var\(--atlas-focus-ring\);outline-offset:2px\}/);
  assert.match(navCss, /\.person-domain-filter:focus-visible\{outline:1px solid var\(--atlas-focus-ring\);outline-offset:2px\}/);

  const desktopStart = navCss.indexOf('ERA-M3 — Focus language consolidation');
  const desktopEnd = navCss.indexOf('.person-era-nav-step{', desktopStart);
  const desktop = navCss.slice(desktopStart, desktopEnd);
  assert.match(desktop, /border-color:var\(--atlas-material-hairline-strong\)/);
  assert.match(desktop, /outline:1px solid var\(--atlas-focus-ring\)/);
  assert.match(desktop, /box-shadow:inset 0 1px 0 var\(--atlas-material-sheen-strong\)/);
  assert.doesNotMatch(desktop, /rgba\(208,188,145,\.46\)|rgba\(208,188,145,\.11\)/);

  assert.match(navCss, /\.person-era-jump\.is-current\{[^}]*outline:1px solid rgba\(192,174,136,\.78\)/);
  assert.match(navCss, /\.person-era-jump\.is-current\{[\s\S]*?outline-color:rgba\(208,188,145,\.54\)/);
});


test('ERA-M4 keeps unknown chronology recessed on shared material tokens', () => {
  assert.match(navCss, /ERA-M4 — Unknown chronology material normalization/);
  assert.match(navCss, /\.person-era-jump\.person-era-unknown\{[^}]*margin-left:14px[^}]*border-color:var\(--atlas-material-hairline-soft\)[^}]*background:var\(--atlas-canvas-deep\)[^}]*color:#858d92/);
  assert.match(navCss, /\.person-era-jump\.person-era-unknown::before\{[^}]*left:-10px[^}]*width:1px[^}]*background:var\(--atlas-material-hairline-strong\)/);
  assert.doesNotMatch(navCss, /\.person-era-jump\.person-era-unknown\{[^}]*#3a4247|\.person-era-jump\.person-era-unknown\{[^}]*#14181b/);
  assert.doesNotMatch(navCss, /\.person-era-jump\.person-era-unknown::before\{[^}]*#41494e/);
});
