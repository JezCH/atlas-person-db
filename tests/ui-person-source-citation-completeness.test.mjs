import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const source = readFileSync(new URL("../atlas-person-main.js", import.meta.url), "utf8");
const section = (start, end) => {
  const a = source.indexOf(start);
  const b = source.indexOf(end, a);
  assert.ok(a >= 0 && b > a, "renderer source must remain available");
  return source.slice(a, b);
};
// Execute the actual shared rendering functions with the same dependency
// contract, without starting network requests or the Person application.
const render = runInNewContext(
  section("  function safeHttpUrl(", "  function validHistoricalYear(") +
  section("  function sourceHtml(", "  const evidenceRenderer =") +
  "\nsourceListHtml",
  {
    URL,
    window: {location: {href: "https://atlas.example/"}},
    escapeHtml: value => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;"),
    metaLabel: (_kind, value) => value
  }
);

test("distinct display reference, title, citation, bibliography and locator all remain visible", () => {
  const html = render([{
    display_reference: "Short reference",
    title: "Full book title",
    citation_text: "Chapter 4, pp. 20–22",
    author_creator: "Author",
    institution: "Archive",
    publisher: "Press",
    publication_year: 1900,
    external_identifier: "ID 123",
    canonical_url: "https://example.org/source",
    locator: "folio 3"
  }]);
  for (const value of ["Short reference", "자료 제목: Full book title", "인용: Chapter 4, pp. 20–22", "저자: Author", "기관: Archive", "출판: Press", "발행: 1900", "식별자: ID 123", "위치: folio 3", 'href="https://example.org/source"']) assert.ok(html.includes(value), value);
});

test("fallback and equal source texts do not create duplicates", () => {
  const html = render([{display_reference:"  Same reference ", title:"Same reference", citation_text:"Same reference"}]);
  assert.equal(html.match(/Same reference/g)?.length, 1);
  assert.doesNotMatch(html, /자료 제목:|인용:/);
  assert.match(render([{display_reference:"   ", title:"Only title"}]), /Only title/);
  assert.match(render([{title:"Only title", citation_text:"Citation first"}]), /자료 제목: Only title/);
  assert.match(render([{title:"Same", citation_text:"Same", display_reference:"Short"}]), /자료 제목: Same/);
  assert.doesNotMatch(render([{title:"Same", citation_text:"Same", display_reference:"Short"}]), /인용:/);
});

test("citation and title remain escaped; unsafe URL is not made a link", () => {
  const html = render([{display_reference:"Reference",title:"<img src=x>",citation_text:"<script>alert(1)</script>",canonical_url:"javascript:alert(1)"}]);
  assert.match(html, /&lt;img src=x&gt;/);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.doesNotMatch(html, /<img|<script|href=/);
});

test("empty sources remain honest and browser asset revision is present", () => {
  assert.match(render([]), /연결된 출처 없음/);
  assert.match(readFileSync(new URL("../index.html", import.meta.url), "utf8"), /atlas-person-main\.js\?[^"]*&sourceCitation=20261203-v1"/);
});
