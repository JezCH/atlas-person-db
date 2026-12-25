"use strict";

const { insertExactSource, normalizeBibliographicSource, SOURCE_FIELDS: BIBLIOGRAPHIC_SOURCE_FIELDS } = require("./atlas-source-service.js");

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const STAGE2_ASSERTION_TYPES = new Set([
  "assert_source",
  "assert_governance_context",
  "assert_governance_period",
  "assert_polity_designation",
  "relink_polity_designation",
  "assert_polity_identity_relation",
  "assert_polity_source_link"
]);

const GOVERNANCE_CONTEXT_FIELDS = Object.freeze([
  "id","canonical_key","governance_type","historicity"
]);
const GOVERNANCE_CONTEXT_UUID_FIELDS = new Set(["id"]);
const GOVERNANCE_FIELDS = Object.freeze([
  "id","polity_id","governance_context_id",
  "valid_from_year","valid_from_month","valid_from_day","valid_from_granularity","valid_from_certainty","valid_from_calendar",
  "valid_to_year","valid_to_month","valid_to_day","valid_to_granularity","valid_to_certainty","valid_to_calendar",
  "confidence","notes"
]);
const GOVERNANCE_UUID_FIELDS = new Set(["id","polity_id","governance_context_id"]);
const DESIGNATION_FIELDS = Object.freeze([
  "id","polity_id","designation_type",
  "valid_from_year","valid_from_month","valid_from_day","valid_from_granularity","valid_from_certainty","valid_from_calendar",
  "valid_to_year","valid_to_month","valid_to_day","valid_to_granularity","valid_to_certainty","valid_to_calendar",
  "confidence","notes"
]);
const DESIGNATION_UUID_FIELDS = new Set(["id","polity_id"]);
const IDENTITY_RELATION_FIELDS = Object.freeze([
  "id","predecessor_polity_id","successor_polity_id","relation_type_id",
  "transition_year","transition_month","transition_day","transition_granularity","transition_certainty","transition_calendar",
  "confidence","notes"
]);
const IDENTITY_RELATION_UUID_FIELDS = new Set(["id","predecessor_polity_id","successor_polity_id","relation_type_id"]);
const SOURCE_FIELDS = BIBLIOGRAPHIC_SOURCE_FIELDS;

function requireUuid(value, code) {
  const id = String(value || "").trim().toLowerCase();
  if (!UUID_RE.test(id)) throw new Error(code);
  return id;
}

function normalizeRow(raw, fields, uuidFields, label) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error(`CORRECTION_V2_${label}_ROW_REQUIRED`);
  const out = {};
  for (const field of fields) {
    let value = raw[field] ?? null;
    if (uuidFields.has(field)) value = requireUuid(value, `CORRECTION_V2_${label}_${field.toUpperCase()}_INVALID`);
    out[field] = value;
  }
  return out;
}

function validateInterval(row, prefix, label) {
  const from = row[`${prefix}_from_year`];
  const to = row[`${prefix}_to_year`];
  if (from === 0 || to === 0) throw new Error(`CORRECTION_V2_${label}_ZERO_YEAR_FORBIDDEN`);
  if (from != null && !Number.isInteger(from)) throw new Error(`CORRECTION_V2_${label}_FROM_YEAR_INVALID`);
  if (to != null && !Number.isInteger(to)) throw new Error(`CORRECTION_V2_${label}_TO_YEAR_INVALID`);
  if (from != null && to != null && to < from) throw new Error(`CORRECTION_V2_${label}_INTERVAL_INVALID`);
}

function normalizeTripleSourceLink(raw, parentField, parentId, label) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error(`CORRECTION_V2_${label}_SOURCE_LINK_REQUIRED`);
  if (raw.id != null) throw new Error(`CORRECTION_V2_${label}_SYNTHETIC_LINK_UUID_FORBIDDEN`);
  const declared = raw[parentField] == null ? parentId : requireUuid(raw[parentField], `CORRECTION_V2_${label}_PARENT_ID_INVALID`);
  if (declared !== parentId) throw new Error(`CORRECTION_V2_${label}_PARENT_ID_MISMATCH`);
  const locator = String(raw.source_locator_key || "").trim();
  if (!locator) throw new Error(`CORRECTION_V2_${label}_LOCATOR_REQUIRED`);
  return {
    [parentField]: parentId,
    source_id: requireUuid(raw.source_id, `CORRECTION_V2_${label}_SOURCE_ID_INVALID`),
    source_locator_key: locator
  };
}

function normalizeTripleSourceLinks(rawLinks, parentField, parentId, label) {
  const links = (rawLinks || []).map((item, index) => normalizeTripleSourceLink(item, parentField, parentId, `${label}_${index + 1}`));
  if (!links.length) throw new Error(`CORRECTION_V2_${label}_REQUIRED`);
  const seen = new Set();
  for (const link of links) {
    const key = `${link.source_id}|${link.source_locator_key}`;
    if (seen.has(key)) throw new Error(`CORRECTION_V2_${label}_LINK_REUSED`);
    seen.add(key);
  }
  links.sort((a, b) => a.source_id.localeCompare(b.source_id) || a.source_locator_key.localeCompare(b.source_locator_key));
  return links;
}

function normalizeGovernanceContextName(raw, contextId, label) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error(`CORRECTION_V2_${label}_NAME_REQUIRED`);
  const id = requireUuid(raw.id, `CORRECTION_V2_${label}_NAME_ID_INVALID`);
  const parent = requireUuid(raw.governance_context_id, `CORRECTION_V2_${label}_NAME_PARENT_INVALID`);
  if (parent !== contextId) throw new Error(`CORRECTION_V2_${label}_NAME_PARENT_MISMATCH`);
  const locale = String(raw.locale || "").trim();
  const name = String(raw.name || "").trim();
  const nameType = String(raw.name_type || "").trim();
  if (!locale || !name || !nameType || typeof raw.is_preferred !== "boolean") throw new Error(`CORRECTION_V2_${label}_NAME_INVALID`);
  return { id, governance_context_id:contextId, locale, name, name_type:nameType, is_preferred:raw.is_preferred };
}

function normalizeGovernanceContextBundle(raw, label) {
  const row = normalizeRow(raw?.context, GOVERNANCE_CONTEXT_FIELDS, GOVERNANCE_CONTEXT_UUID_FIELDS, `${label}_CONTEXT`);
  row.canonical_key = String(row.canonical_key || "").trim();
  row.governance_type = String(row.governance_type || "").trim();
  row.historicity = String(row.historicity || "").trim();
  if (!row.canonical_key || !["government","constitutional_regime","governing_regime"].includes(row.governance_type) || !row.historicity) {
    throw new Error(`CORRECTION_V2_${label}_CONTEXT_METADATA_INVALID`);
  }
  const names = (raw?.names || []).map((item, index) => normalizeGovernanceContextName(item, row.id, `${label}_${index + 1}`));
  if (!names.length) throw new Error(`CORRECTION_V2_${label}_NAME_REQUIRED`);
  const seenIds = new Set();
  const preferredLocales = new Set();
  for (const name of names) {
    if (seenIds.has(name.id)) throw new Error(`CORRECTION_V2_${label}_NAME_ID_REUSED`);
    seenIds.add(name.id);
    if (name.is_preferred) {
      if (preferredLocales.has(name.locale)) throw new Error(`CORRECTION_V2_${label}_PREFERRED_LOCALE_REUSED`);
      preferredLocales.add(name.locale);
    }
  }
  names.sort((a,b) => a.locale.localeCompare(b.locale) || a.id.localeCompare(b.id));
  return { context:row, names };
}

function normalizeGovernanceBundle(raw, label) {
  const row = normalizeRow(raw?.period, GOVERNANCE_FIELDS, GOVERNANCE_UUID_FIELDS, `${label}_PERIOD`);
  validateInterval(row, "valid", `${label}_PERIOD`);
  const links = normalizeTripleSourceLinks(raw?.source_links, "polity_governance_period_id", row.id, `${label}_SOURCE`);
  return { period: row, source_links: links };
}

function normalizeDesignationName(raw, designationId, label) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error(`CORRECTION_V2_${label}_NAME_REQUIRED`);
  const id = requireUuid(raw.id, `CORRECTION_V2_${label}_NAME_ID_INVALID`);
  const parent = requireUuid(raw.polity_designation_id, `CORRECTION_V2_${label}_NAME_PARENT_INVALID`);
  if (parent !== designationId) throw new Error(`CORRECTION_V2_${label}_NAME_PARENT_MISMATCH`);
  const locale = String(raw.locale || "").trim();
  const name = String(raw.name || "").trim();
  if (!locale || !name || typeof raw.is_preferred !== "boolean") throw new Error(`CORRECTION_V2_${label}_NAME_INVALID`);
  return { id, polity_designation_id: designationId, locale, name, is_preferred: raw.is_preferred };
}

function normalizeDesignationBundle(raw, label) {
  const row = normalizeRow(raw?.designation, DESIGNATION_FIELDS, DESIGNATION_UUID_FIELDS, `${label}_DESIGNATION`);
  validateInterval(row, "valid", `${label}_DESIGNATION`);
  const names = (raw?.names || []).map((item, index) => normalizeDesignationName(item, row.id, `${label}_${index + 1}`));
  if (!names.length) throw new Error(`CORRECTION_V2_${label}_NAME_REQUIRED`);
  const seenNameIds = new Set();
  const preferredLocales = new Set();
  for (const name of names) {
    if (seenNameIds.has(name.id)) throw new Error(`CORRECTION_V2_${label}_NAME_ID_REUSED`);
    seenNameIds.add(name.id);
    if (name.is_preferred) {
      if (preferredLocales.has(name.locale)) throw new Error(`CORRECTION_V2_${label}_PREFERRED_LOCALE_REUSED`);
      preferredLocales.add(name.locale);
    }
  }
  names.sort((a, b) => a.locale.localeCompare(b.locale) || a.id.localeCompare(b.id));
  const links = normalizeTripleSourceLinks(raw?.source_links, "polity_designation_id", row.id, `${label}_SOURCE`);
  return { designation: row, names, source_links: links };
}

function normalizeIdentityRelationBundle(raw, label) {
  const row = normalizeRow(raw?.relation, IDENTITY_RELATION_FIELDS, IDENTITY_RELATION_UUID_FIELDS, `${label}_RELATION`);
  if (row.predecessor_polity_id === row.successor_polity_id) throw new Error(`CORRECTION_V2_${label}_SELF_RELATION_FORBIDDEN`);
  if (row.transition_year === 0 || (row.transition_year != null && !Number.isInteger(row.transition_year))) throw new Error(`CORRECTION_V2_${label}_TRANSITION_YEAR_INVALID`);
  const links = normalizeTripleSourceLinks(raw?.source_links, "polity_identity_relation_id", row.id, `${label}_SOURCE`);
  return { relation: row, source_links: links };
}

function normalizeSourceBundle(raw, label) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error(`CORRECTION_V2_${label}_SOURCE_REQUIRED`);
  const id = requireUuid(raw.id, `CORRECTION_V2_${label}_SOURCE_ID_INVALID`);
  const sourceKey = String(raw.source_key || "").trim();
  const sourceType = String(raw.source_type || "").trim();
  const title = String(raw.title || "").trim();
  const url = String(raw.canonical_url || "").trim();
  const citation = String(raw.citation_text || "").trim();
  if (!sourceKey || !sourceType || !title) throw new Error(`CORRECTION_V2_${label}_SOURCE_METADATA_REQUIRED`);
  if (raw.sha256 != null || raw.bytes != null) throw new Error(`CORRECTION_V2_${label}_SOURCE_FAKE_MATERIALIZATION_FORBIDDEN`);
  if (!url.startsWith("https://") || !citation) throw new Error(`CORRECTION_V2_${label}_SOURCE_BIBLIOGRAPHIC_EVIDENCE_REQUIRED`);
  const bibliography = normalizeBibliographicSource({
    ...raw, id, source_key:sourceKey, source_type:sourceType,
    title, canonical_url:url, citation_text:citation, sha256:null, bytes:null
  });
  return { source: Object.freeze({ id, ...bibliography }) };
}


/**
 * Canonical Polity provenance is a composite (polity_id, source_id) fact.
 * Unlike Activity/Designation source joins, atlas_v2.polity_sources has no
 * source_locator_key or synthetic UUID. Preserve that schema exactly.
 */
function normalizePolitySourceLinkOperation(raw, index) {
  const label = `OP${index}_POLITY_SOURCE`;
  const link = raw?.exact_after?.link;
  if (!link || typeof link !== "object" || Array.isArray(link) ||
      Object.keys(link).sort().join(",") !== "polity_id,source_id") {
    throw new Error(`CORRECTION_V2_${label}_EXACT_LINK_REQUIRED`);
  }
  const polity_id = requireUuid(link.polity_id, `CORRECTION_V2_${label}_POLITY_ID_INVALID`);
  const source_id = requireUuid(link.source_id, `CORRECTION_V2_${label}_SOURCE_ID_INVALID`);
  const after = raw.exact_after;
  const repository = after.source_repository_identity;
  let sourceEvidence;
  if (repository !== undefined) {
    if (Object.keys(after).sort().join(",") !== "link,source_canonical_url,source_repository_identity" ||
        after.source_canonical_url !== null || !repository || typeof repository !== "object" ||
        Array.isArray(repository) || Object.keys(repository).sort().join(",") !== "bytes,sha256,source_key,source_type" ||
        repository.source_type !== "repository_dataset" ||
        typeof repository.source_key !== "string" || !repository.source_key.startsWith("repository-source:") ||
        typeof repository.sha256 !== "string" || !/^[0-9a-f]{64}$/.test(repository.sha256) ||
        !repository.source_key.endsWith(":" + repository.sha256) ||
        !Number.isSafeInteger(repository.bytes) || repository.bytes <= 0) {
      throw new Error(`CORRECTION_V2_${label}_REPOSITORY_SOURCE_IDENTITY_REQUIRED`);
    }
    sourceEvidence = { source_canonical_url:null, source_repository_identity:{
      source_type:repository.source_type, source_key:repository.source_key,
      sha256:repository.sha256, bytes:repository.bytes
    } };
  } else {
    const canonicalUrl = String(after.source_canonical_url || "").trim();
    if (!/^https:\/\/[^\s]+$/.test(canonicalUrl)) throw new Error(`CORRECTION_V2_${label}_SOURCE_URL_REQUIRED`);
    if (Object.keys(after).sort().join(",") !== "link,source_canonical_url") {
      throw new Error(`CORRECTION_V2_${label}_UNSUPPORTED_AFTER_FIELDS`);
    }
    sourceEvidence = { source_canonical_url:canonicalUrl };
  }
  const absent = raw?.exact_before?.link_absent;
  if (!absent || typeof absent !== "object" || Array.isArray(absent) ||
      Object.keys(absent).sort().join(",") !== "polity_id,source_id" ||
      requireUuid(absent.polity_id, `CORRECTION_V2_${label}_BEFORE_POLITY_ID_INVALID`) !== polity_id ||
      requireUuid(absent.source_id, `CORRECTION_V2_${label}_BEFORE_SOURCE_ID_INVALID`) !== source_id ||
      Object.keys(raw.exact_before).join(",") !== "link_absent") {
    throw new Error(`CORRECTION_V2_${label}_EXACT_BEFORE_MISMATCH`);
  }
  return {
    type:"assert_polity_source_link",
    decision_id:String(raw.decision_id || ""),
    exact_before:{ link_absent:{ polity_id, source_id } },
    exact_after:{ link:{ polity_id, source_id }, ...sourceEvidence }
  };
}

function repositorySourceIdentity(row) {
  return { source_type:row.source_type, source_key:row.source_key,
    sha256:row.sha256, bytes:row.bytes == null ? null : Number(row.bytes) };
}

async function loadPolitySourceLink(client, polityId, sourceId, { forUpdate = false, repositoryIdentity = false } = {}) {
  const found = await client.query(`
    select ps.polity_id::text as polity_id, ps.source_id::text as source_id,
           s.canonical_url as source_canonical_url, s.source_type, s.source_key, s.sha256, s.bytes
      from atlas_v2.polity_sources ps
      join atlas_v2.sources s on s.id=ps.source_id
     where ps.polity_id=$1::uuid and ps.source_id=$2::uuid
     ${forUpdate ? "for update of ps" : ""}`, [polityId, sourceId]);
  if (!found.rowCount) return null;
  if (found.rowCount !== 1) throw new Error("CORRECTION_V2_POLITY_SOURCE_LINK_MULTIPLE");
  const row = found.rows[0];
  return {
    link:{ polity_id:String(row.polity_id).toLowerCase(), source_id:String(row.source_id).toLowerCase() },
    source_canonical_url:row.source_canonical_url,
    ...(repositoryIdentity ? { source_repository_identity:repositorySourceIdentity(row) } : {})
  };
}

async function assertPolitySourceLinkPrerequisites(client, operation) {
  const { polity_id, source_id } = operation.exact_after.link;
  const polity = await client.query("select id::text from atlas_v2.polities where id=$1::uuid for update", [polity_id]);
  if (polity.rowCount !== 1) throw new Error("CORRECTION_V2_POLITY_SOURCE_POLITY_MISSING");
  const source = await client.query("select id::text,canonical_url,source_type,source_key,sha256,bytes from atlas_v2.sources where id=$1::uuid for update", [source_id]);
  if (source.rowCount !== 1) throw new Error("CORRECTION_V2_POLITY_SOURCE_SOURCE_MISSING");
  if (source.rows[0].canonical_url !== operation.exact_after.source_canonical_url) {
    throw new Error("CORRECTION_V2_POLITY_SOURCE_CANONICAL_URL_DRIFT");
  }
  if (operation.exact_after.source_repository_identity &&
      !exactEqual(repositorySourceIdentity(source.rows[0]), operation.exact_after.source_repository_identity)) {
    throw new Error("CORRECTION_V2_POLITY_SOURCE_REPOSITORY_IDENTITY_DRIFT");
  }
}

function normalizeStage2AssertionOperation(raw, index) {
  const type = String(raw?.type || "").trim();
  if (!STAGE2_ASSERTION_TYPES.has(type)) throw new Error("CORRECTION_V2_STAGE2_ASSERTION_OPERATION_UNSUPPORTED");
  const label = `OP${index}`;
  if (type === "assert_polity_source_link") return normalizePolitySourceLinkOperation(raw, index);
  if (type === "assert_source") {
    const bundle = normalizeSourceBundle(raw.exact_after?.source, `${label}_SOURCE`);
    const absent = requireUuid(raw?.exact_before?.source_absent_id, `CORRECTION_V2_${label}_SOURCE_ABSENT_ID_INVALID`);
    if (absent !== bundle.source.id) throw new Error(`CORRECTION_V2_${label}_SOURCE_ID_MISMATCH`);
    return { type, decision_id: String(raw.decision_id || ""), exact_before: { source_absent_id: absent }, exact_after: bundle };
  }
  if (type === "assert_governance_context") {
    const bundle = normalizeGovernanceContextBundle(raw.exact_after, `${label}_GOVERNANCE_CONTEXT`);
    const absent = requireUuid(raw?.exact_before?.governance_context_absent_id, `CORRECTION_V2_${label}_GOVERNANCE_CONTEXT_ABSENT_ID_INVALID`);
    if (absent !== bundle.context.id) throw new Error(`CORRECTION_V2_${label}_GOVERNANCE_CONTEXT_ID_MISMATCH`);
    return { type, decision_id:String(raw.decision_id || ""), exact_before:{ governance_context_absent_id:absent }, exact_after:bundle };
  }
  if (type === "assert_governance_period") {
    const bundle = normalizeGovernanceBundle(raw.exact_after, `${label}_GOVERNANCE`);
    const absent = requireUuid(raw?.exact_before?.period_absent_id, `CORRECTION_V2_${label}_PERIOD_ABSENT_ID_INVALID`);
    if (absent !== bundle.period.id) throw new Error(`CORRECTION_V2_${label}_PERIOD_ID_MISMATCH`);
    return { type, decision_id: String(raw.decision_id || ""), exact_before: { period_absent_id: absent }, exact_after: bundle };
  }
  if (type === "relink_polity_designation") {
    const before = normalizeDesignationBundle(raw.exact_before, `${label}_BEFORE`);
    const after = normalizeDesignationBundle(raw.exact_after, `${label}_AFTER`);
    if (before.designation.polity_id === after.designation.polity_id ||
        !exactEqual({ ...before, designation:{ ...before.designation, polity_id:after.designation.polity_id } }, after)) {
      throw new Error(`CORRECTION_V2_${label}_DESIGNATION_OWNER_ONLY_REQUIRED`);
    }
    return { type, decision_id:String(raw.decision_id || ""), exact_before:before, exact_after:after };
  }
  if (type === "assert_polity_designation") {
    const bundle = normalizeDesignationBundle(raw.exact_after, `${label}_DESIGNATION`);
    const absent = requireUuid(raw?.exact_before?.designation_absent_id, `CORRECTION_V2_${label}_DESIGNATION_ABSENT_ID_INVALID`);
    if (absent !== bundle.designation.id) throw new Error(`CORRECTION_V2_${label}_DESIGNATION_ID_MISMATCH`);
    return { type, decision_id: String(raw.decision_id || ""), exact_before: { designation_absent_id: absent }, exact_after: bundle };
  }
  const bundle = normalizeIdentityRelationBundle(raw.exact_after, `${label}_IDENTITY`);
  const absent = requireUuid(raw?.exact_before?.relation_absent_id, `CORRECTION_V2_${label}_IDENTITY_RELATION_ABSENT_ID_INVALID`);
  if (absent !== bundle.relation.id) throw new Error(`CORRECTION_V2_${label}_IDENTITY_RELATION_ID_MISMATCH`);
  return { type, decision_id: String(raw.decision_id || ""), exact_before: { relation_absent_id: absent }, exact_after: bundle };
}

async function loadSourceBundle(client, id, { forUpdate = false } = {}) {
  const row = await client.query(`select id::text,source_key,source_type,title,author_creator,institution,publisher,
    publication_date::text as publication_date,publication_year,canonical_url,external_identifier,
    citation_text,citation_metadata,artifact_metadata,sha256,bytes
    from atlas_v2.sources where id=$1::uuid${forUpdate ? " for update" : ""}`, [id]);
  if (!row.rowCount) return null;
  const source = Object.fromEntries(SOURCE_FIELDS.map((field) => [field, row.rows[0][field] ?? null]));
  source.id = String(source.id).toLowerCase();
  return { source };
}

async function loadGovernanceContextBundle(client, id, { forUpdate = false } = {}) {
  const row = await client.query(`select id::text,canonical_key,governance_type,historicity
    from atlas_v2.governance_contexts where id=$1::uuid${forUpdate ? " for update" : ""}`, [id]);
  if (!row.rowCount) return null;
  const context = normalizeRow(row.rows[0], GOVERNANCE_CONTEXT_FIELDS, GOVERNANCE_CONTEXT_UUID_FIELDS, "DB_GOVERNANCE_CONTEXT");
  const names = await client.query(`select id::text,governance_context_id::text,locale,name,name_type,is_preferred
    from atlas_v2.governance_context_names where governance_context_id=$1::uuid order by locale,id::text`, [id]);
  return {
    context,
    names:names.rows.map((item) => ({
      id:String(item.id).toLowerCase(),
      governance_context_id:String(item.governance_context_id).toLowerCase(),
      locale:item.locale,
      name:item.name,
      name_type:item.name_type,
      is_preferred:item.is_preferred
    }))
  };
}

async function loadGovernanceBundle(client, id, { forUpdate = false } = {}) {
  const row = await client.query(`select id::text,polity_id::text,governance_context_id::text,
    valid_from_year,valid_from_month,valid_from_day,valid_from_granularity,valid_from_certainty,valid_from_calendar,
    valid_to_year,valid_to_month,valid_to_day,valid_to_granularity,valid_to_certainty,valid_to_calendar,confidence,notes
    from atlas_v2.polity_governance_periods where id=$1::uuid${forUpdate ? " for update" : ""}`, [id]);
  if (!row.rowCount) return null;
  const period = normalizeRow(row.rows[0], GOVERNANCE_FIELDS, GOVERNANCE_UUID_FIELDS, "DB_GOVERNANCE");
  const links = await client.query(`select polity_governance_period_id::text,source_id::text,source_locator_key from atlas_v2.polity_governance_period_sources where polity_governance_period_id=$1::uuid order by source_id::text,source_locator_key`, [id]);
  return { period, source_links: links.rows.map((item) => ({ polity_governance_period_id:String(item.polity_governance_period_id).toLowerCase(), source_id:String(item.source_id).toLowerCase(), source_locator_key:item.source_locator_key })) };
}

async function loadDesignationBundle(client, id, { forUpdate = false } = {}) {
  const row = await client.query(`select id::text,polity_id::text,designation_type,
    valid_from_year,valid_from_month,valid_from_day,valid_from_granularity,valid_from_certainty,valid_from_calendar,
    valid_to_year,valid_to_month,valid_to_day,valid_to_granularity,valid_to_certainty,valid_to_calendar,confidence,notes
    from atlas_v2.polity_designations where id=$1::uuid${forUpdate ? " for update" : ""}`, [id]);
  if (!row.rowCount) return null;
  const designation = normalizeRow(row.rows[0], DESIGNATION_FIELDS, DESIGNATION_UUID_FIELDS, "DB_DESIGNATION");
  const [names, links] = await Promise.all([
    client.query(`select id::text,polity_designation_id::text,locale,name,is_preferred from atlas_v2.polity_designation_names where polity_designation_id=$1::uuid order by locale,id::text`, [id]),
    client.query(`select polity_designation_id::text,source_id::text,source_locator_key from atlas_v2.polity_designation_sources where polity_designation_id=$1::uuid order by source_id::text,source_locator_key`, [id])
  ]);
  return {
    designation,
    names: names.rows.map((item) => ({ id:String(item.id).toLowerCase(), polity_designation_id:String(item.polity_designation_id).toLowerCase(), locale:item.locale, name:item.name, is_preferred:item.is_preferred })),
    source_links: links.rows.map((item) => ({ polity_designation_id:String(item.polity_designation_id).toLowerCase(), source_id:String(item.source_id).toLowerCase(), source_locator_key:item.source_locator_key }))
  };
}

async function loadIdentityRelationBundle(client, id, { forUpdate = false } = {}) {
  const row = await client.query(`select id::text,predecessor_polity_id::text,successor_polity_id::text,relation_type_id::text,
    transition_year,transition_month,transition_day,transition_granularity,transition_certainty,transition_calendar,confidence,notes
    from atlas_v2.polity_identity_relations where id=$1::uuid${forUpdate ? " for update" : ""}`, [id]);
  if (!row.rowCount) return null;
  const relation = normalizeRow(row.rows[0], IDENTITY_RELATION_FIELDS, IDENTITY_RELATION_UUID_FIELDS, "DB_IDENTITY_RELATION");
  const links = await client.query(`select polity_identity_relation_id::text,source_id::text,source_locator_key from atlas_v2.polity_identity_relation_sources where polity_identity_relation_id=$1::uuid order by source_id::text,source_locator_key`, [id]);
  return { relation, source_links: links.rows.map((item) => ({ polity_identity_relation_id:String(item.polity_identity_relation_id).toLowerCase(), source_id:String(item.source_id).toLowerCase(), source_locator_key:item.source_locator_key })) };
}

function exactEqual(left, right) {
  const canonical = (value) => Array.isArray(value) ? value.map(canonical) : value && typeof value === "object" ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonical(value[key])])) : value;
  return JSON.stringify(canonical(left)) === JSON.stringify(canonical(right));
}

// Same conservative year/month/day boundary semantics as temporal Activity reads.
// Do not move a designation onto a destination with an overlapping designation:
// that would introduce ambiguous labels. Review such collisions separately.
async function assertDesignationDestinationClear(client, designation) {
  const overlap = await client.query(`
    select id::text from atlas_v2.polity_designations
    where polity_id=$1::uuid and id<>$2::uuid
      and (valid_from_year is null or $3::integer is null or
           (valid_from_year,coalesce(valid_from_month,1),coalesce(valid_from_day,1))
           <= ($3::integer,coalesce($4::integer,12),coalesce($5::integer,31)))
      and (valid_to_year is null or $6::integer is null or
           (valid_to_year,coalesce(valid_to_month,12),coalesce(valid_to_day,31))
           >= ($6::integer,coalesce($7::integer,1),coalesce($8::integer,1)))
    order by id for update`, [
    designation.polity_id, designation.id,
    designation.valid_to_year, designation.valid_to_month, designation.valid_to_day,
    designation.valid_from_year, designation.valid_from_month, designation.valid_from_day
  ]);
  if (overlap.rowCount) throw new Error(`CORRECTION_V2_DESIGNATION_DESTINATION_OVERLAP:${designation.id}`);
}

async function assertDesignationRelinkBefore(client, operation) {
  const before = operation.exact_before;
  const after = operation.exact_after;
  const polityIds = [before.designation.polity_id, after.designation.polity_id].sort();
  const owners = await client.query(
    "select id::text from atlas_v2.polities where id=any($1::uuid[]) order by id for update", [polityIds]);
  if (!exactEqual(owners.rows.map(row=>String(row.id).toLowerCase()), polityIds)) {
    throw new Error("CORRECTION_V2_DESIGNATION_OWNER_NOT_FOUND");
  }
  const actual = await loadDesignationBundle(client, before.designation.id, { forUpdate:true });
  if (!exactEqual(actual, before)) {
    throw new Error(`CORRECTION_V2_DESIGNATION_EXACT_BEFORE_DRIFT:${operation.decision_id}`);
  }
  await assertDesignationDestinationClear(client, after.designation);
}

async function assertStage2AssertionAbsent(client, operation) {
  if (operation.type === "relink_polity_designation") {
    await assertDesignationRelinkBefore(client, operation);
    return;
  }
  if (operation.type === "assert_polity_source_link") {
    const { polity_id, source_id } = operation.exact_after.link;
    await assertPolitySourceLinkPrerequisites(client, operation);
    if (await loadPolitySourceLink(client, polity_id, source_id, { forUpdate:true })) {
      throw new Error(`CORRECTION_V2_POLITY_SOURCE_LINK_ALREADY_EXISTS:${operation.decision_id}`);
    }
    return;
  }
  let existing;
  if (operation.type === "assert_source") {
    existing = await loadSourceBundle(client, operation.exact_after.source.id, { forUpdate:true });
    if (!existing) {
      const keyCollision = await client.query(`select id::text from atlas_v2.sources where source_key=$1 limit 1`, [operation.exact_after.source.source_key]);
      if (keyCollision.rowCount) throw new Error(`CORRECTION_V2_SOURCE_KEY_ALREADY_EXISTS:${operation.decision_id}`);
    }
  }
  else if (operation.type === "assert_governance_context") {
    existing = await loadGovernanceContextBundle(client, operation.exact_after.context.id, { forUpdate:true });
    if (!existing) {
      const keyCollision = await client.query(`select id::text from atlas_v2.governance_contexts where canonical_key=$1 limit 1`, [operation.exact_after.context.canonical_key]);
      if (keyCollision.rowCount) throw new Error(`CORRECTION_V2_GOVERNANCE_CONTEXT_KEY_ALREADY_EXISTS:${operation.decision_id}`);
    }
  }
  else if (operation.type === "assert_governance_period") existing = await loadGovernanceBundle(client, operation.exact_after.period.id, { forUpdate:true });
  else if (operation.type === "assert_polity_designation") existing = await loadDesignationBundle(client, operation.exact_after.designation.id, { forUpdate:true });
  else existing = await loadIdentityRelationBundle(client, operation.exact_after.relation.id, { forUpdate:true });
  if (existing) throw new Error(`CORRECTION_V2_ASSERTION_ID_ALREADY_EXISTS:${operation.decision_id}`);
}

async function insertStage2AssertionBundle(client, operation) {
  if (operation.type === "relink_polity_designation") {
    const before = operation.exact_before.designation;
    const after = operation.exact_after.designation;
    // Recheck overlap at write time, including earlier operations in this batch.
    await assertDesignationDestinationClear(client, after);
    const result = await client.query(
      "update atlas_v2.polity_designations set polity_id=$1::uuid where id=$2::uuid and polity_id=$3::uuid",
      [after.polity_id, before.id, before.polity_id]);
    if (result.rowCount !== 1) throw new Error("CORRECTION_V2_DESIGNATION_RELINK_COUNT_DRIFT");
    return;
  }
  if (operation.type === "assert_polity_source_link") {
    const { polity_id, source_id } = operation.exact_after.link;
    const result = await client.query("insert into atlas_v2.polity_sources(polity_id,source_id) values($1::uuid,$2::uuid)", [polity_id, source_id]);
    if (result.rowCount !== 1) throw new Error("CORRECTION_V2_POLITY_SOURCE_INSERT_COUNT_DRIFT");
    return;
  }
  if (operation.type === "assert_source") {
    await insertExactSource(client, operation.exact_after.source);
    return;
  }
  if (operation.type === "assert_governance_context") {
    const row = operation.exact_after.context;
    await client.query(`insert into atlas_v2.governance_contexts(${GOVERNANCE_CONTEXT_FIELDS.join(",")}) values(${GOVERNANCE_CONTEXT_FIELDS.map((_, i) => `$${i + 1}`).join(",")})`, GOVERNANCE_CONTEXT_FIELDS.map((field) => row[field]));
    for (const name of operation.exact_after.names) {
      await client.query(`insert into atlas_v2.governance_context_names(id,governance_context_id,locale,name,name_type,is_preferred) values($1::uuid,$2::uuid,$3,$4,$5,$6)`,
        [name.id,name.governance_context_id,name.locale,name.name,name.name_type,name.is_preferred]);
    }
    return;
  }
  if (operation.type === "assert_governance_period") {
    const row = operation.exact_after.period;
    await client.query(`insert into atlas_v2.polity_governance_periods(${GOVERNANCE_FIELDS.join(",")}) values(${GOVERNANCE_FIELDS.map((_, i) => `$${i + 1}`).join(",")})`, GOVERNANCE_FIELDS.map((field) => row[field]));
    for (const link of operation.exact_after.source_links) await client.query(`insert into atlas_v2.polity_governance_period_sources(polity_governance_period_id,source_id,source_locator_key) values($1::uuid,$2::uuid,$3)`, [link.polity_governance_period_id,link.source_id,link.source_locator_key]);
    return;
  }
  if (operation.type === "assert_polity_designation") {
    const row = operation.exact_after.designation;
    await client.query(`insert into atlas_v2.polity_designations(${DESIGNATION_FIELDS.join(",")}) values(${DESIGNATION_FIELDS.map((_, i) => `$${i + 1}`).join(",")})`, DESIGNATION_FIELDS.map((field) => row[field]));
    for (const name of operation.exact_after.names) await client.query(`insert into atlas_v2.polity_designation_names(id,polity_designation_id,locale,name,is_preferred) values($1::uuid,$2::uuid,$3,$4,$5)`, [name.id,name.polity_designation_id,name.locale,name.name,name.is_preferred]);
    for (const link of operation.exact_after.source_links) await client.query(`insert into atlas_v2.polity_designation_sources(polity_designation_id,source_id,source_locator_key) values($1::uuid,$2::uuid,$3)`, [link.polity_designation_id,link.source_id,link.source_locator_key]);
    return;
  }
  const row = operation.exact_after.relation;
  await client.query(`insert into atlas_v2.polity_identity_relations(${IDENTITY_RELATION_FIELDS.join(",")}) values(${IDENTITY_RELATION_FIELDS.map((_, i) => `$${i + 1}`).join(",")})`, IDENTITY_RELATION_FIELDS.map((field) => row[field]));
  for (const link of operation.exact_after.source_links) await client.query(`insert into atlas_v2.polity_identity_relation_sources(polity_identity_relation_id,source_id,source_locator_key) values($1::uuid,$2::uuid,$3)`, [link.polity_identity_relation_id,link.source_id,link.source_locator_key]);
}

async function verifyStage2AssertionApplied(client, operation) {
  if (operation.type === "relink_polity_designation") {
    const after = operation.exact_after;
    const actual = await loadDesignationBundle(client, after.designation.id, { forUpdate:true });
    if (!exactEqual(actual, after)) throw new Error(`CORRECTION_V2_REPLAY_DESIGNATION_RELINK_DRIFT:${operation.decision_id}`);
    await assertDesignationDestinationClear(client, after.designation);
    return;
  }
  if (operation.type === "assert_polity_source_link") {
    const { polity_id, source_id } = operation.exact_after.link;
    const actual = await loadPolitySourceLink(client, polity_id, source_id, {
      forUpdate:true, repositoryIdentity:!!operation.exact_after.source_repository_identity
    });
    if (!exactEqual(actual, operation.exact_after)) throw new Error(`CORRECTION_V2_REPLAY_POLITY_SOURCE_DRIFT:${operation.decision_id}`);
    return;
  }
  let actual;
  if (operation.type === "assert_source") actual = await loadSourceBundle(client, operation.exact_after.source.id, { forUpdate:true });
  else if (operation.type === "assert_governance_context") actual = await loadGovernanceContextBundle(client, operation.exact_after.context.id, { forUpdate:true });
  else if (operation.type === "assert_governance_period") actual = await loadGovernanceBundle(client, operation.exact_after.period.id, { forUpdate:true });
  else if (operation.type === "assert_polity_designation") actual = await loadDesignationBundle(client, operation.exact_after.designation.id, { forUpdate:true });
  else actual = await loadIdentityRelationBundle(client, operation.exact_after.relation.id, { forUpdate:true });
  if (!exactEqual(actual, operation.exact_after)) throw new Error(`CORRECTION_V2_REPLAY_STAGE2_ASSERTION_DRIFT:${operation.decision_id}`);
}

function stage2AssertionCountDelta(operation) {
  const delta = { sources:0, polity_sources:0, governance_contexts:0, governance_context_names:0, governance_periods:0, governance_sources:0, designations:0, designation_names:0, designation_sources:0, identity_relations:0, identity_relation_sources:0 };
  if (operation.type === "relink_polity_designation") return delta;
  if (operation.type === "assert_polity_source_link") {
    delta.polity_sources = 1;
  } else if (operation.type === "assert_source") {
    delta.sources = 1;
  } else if (operation.type === "assert_governance_context") {
    delta.governance_contexts = 1;
    delta.governance_context_names = operation.exact_after.names.length;
  } else if (operation.type === "assert_governance_period") {
    delta.governance_periods = 1;
    delta.governance_sources = operation.exact_after.source_links.length;
  } else if (operation.type === "assert_polity_designation") {
    delta.designations = 1;
    delta.designation_names = operation.exact_after.names.length;
    delta.designation_sources = operation.exact_after.source_links.length;
  } else {
    delta.identity_relations = 1;
    delta.identity_relation_sources = operation.exact_after.source_links.length;
  }
  return delta;
}

function stage2AssertionIdentity(operation) {
  if (operation.type === "assert_polity_source_link") {
    const { polity_id, source_id } = operation.exact_after.link;
    return { id:`polity-source:${polity_id}:${source_id}`, source_links:[], name_ids:[] };
  }
  if (operation.type === "assert_source") return { id:operation.exact_after.source.id, source_links:[], name_ids:[] };
  if (operation.type === "assert_governance_context") return { id:operation.exact_after.context.id, source_links:[], name_ids:operation.exact_after.names.map((name) => name.id) };
  if (operation.type === "assert_governance_period") return { id:operation.exact_after.period.id, source_links:operation.exact_after.source_links, name_ids:[] };
  if (operation.type === "assert_polity_designation" || operation.type === "relink_polity_designation") return { id:operation.exact_after.designation.id, source_links:operation.exact_after.source_links, name_ids:operation.exact_after.names.map((name) => name.id) };
  return { id:operation.exact_after.relation.id, source_links:operation.exact_after.source_links, name_ids:[] };
}

module.exports = Object.freeze({
  STAGE2_ASSERTION_TYPES,
  normalizePolitySourceLinkOperation,
  loadPolitySourceLink,
  assertPolitySourceLinkPrerequisites,
  SOURCE_FIELDS,
  GOVERNANCE_CONTEXT_FIELDS,
  GOVERNANCE_FIELDS,
  DESIGNATION_FIELDS,
  IDENTITY_RELATION_FIELDS,
  normalizeStage2AssertionOperation,
  loadSourceBundle,
  loadGovernanceContextBundle,
  loadGovernanceBundle,
  loadDesignationBundle,
  loadIdentityRelationBundle,
  assertStage2AssertionAbsent,
  insertStage2AssertionBundle,
  verifyStage2AssertionApplied,
  stage2AssertionCountDelta,
  stage2AssertionIdentity
});
