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
