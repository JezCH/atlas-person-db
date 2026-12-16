"use strict";

const {
  manifestHash,
  correctionLedgerExists,
  readLedger
} = require("./atlas-correction-ledger-service.js");
const {
  MANIFEST_V2,
  MARKER_V2
} = require("./atlas-correction-manifest-v2-service.js");
const {
  discoverPolityReferences,
  quoteIdentifier,
  referenceKey
} = require("./atlas-polity-reference-audit-handler.js");
const { readCorrectionMigrations } = require("./atlas-correction-migrations.js");
const {
  currentSpatialRegistrationDisposition,
  ensureSpatialRetirementArchive,
  matchesSpatialReview,
  archiveReviewedHoldForRetirement,
  retiredSpatialRegistrationDisposition,
  verifySpatialRegistrationDisposition
} = require("./atlas-spatial-registration-disposition-service.js");
const SPATIAL_REVIEW_REFERENCE = "atlas_v2.spatial_registration_dispositions.polity_id";
const CONTEXT_REFERENCE = "atlas_v2.person_politics_context_polities.polity_id";

const OPERATION_TYPE = "retire_polity_if_orphan";
const REVIEW_REASON = "GOVERNANCE_CONTEXT_DUPLICATE_POLITY";
const REVIEW_REASON_SAME_IDENTITY_STATE_FORM = "REVIEWED_SAME_IDENTITY_STATE_FORM_MERGE";
const REVIEW_REASON_UNREFERENCED_ORPHAN = "REVIEWED_UNREFERENCED_ORPHAN_CLEANUP";
const REVIEW_REASONS = new Set([REVIEW_REASON, REVIEW_REASON_SAME_IDENTITY_STATE_FORM, REVIEW_REASON_UNREFERENCED_ORPHAN]);
const SNAPSHOT_SCHEMA = "atlas-correction-polity-retirement/v1";
const MAX_OPERATIONS = 20;
const RETIREMENT_MIGRATION = "20260928_polity_identity_retirements.sql";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const OWNED_COUNT_KEYS = Object.freeze({
  "atlas_v2.polity_names.polity_id": "polity_names",
  "atlas_v2.polity_descriptions.polity_id": "polity_descriptions",
  "atlas_v2.polity_sources.polity_id": "polity_sources"
});

function requireUuid(value, code) {
  const id = String(value || "").trim().toLowerCase();
  if (!UUID_RE.test(id)) throw new Error(code);
  return id;
}

function canonicalize(value) {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonicalize(value[key])]));
  }
  return value;
}

function exactEqual(left, right) {
  return JSON.stringify(canonicalize(left)) === JSON.stringify(canonicalize(right));
}

function requireExpectedPolity(raw, index) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error(`CORRECTION_POLITY_RETIRE_OP${index}_EXPECTED_POLITY_REQUIRED`);
  const canonicalKey = String(raw.canonical_key || "").trim();
  const polityType = String(raw.polity_type || "").trim();
  const historicity = String(raw.historicity || "").trim();
  if (!canonicalKey) throw new Error(`CORRECTION_POLITY_RETIRE_OP${index}_CANONICAL_KEY_REQUIRED`);
  if (!polityType) throw new Error(`CORRECTION_POLITY_RETIRE_OP${index}_POLITY_TYPE_REQUIRED`);
  if (!historicity) throw new Error(`CORRECTION_POLITY_RETIRE_OP${index}_HISTORICITY_REQUIRED`);
  return Object.freeze({
    id: requireUuid(raw.id, `CORRECTION_POLITY_RETIRE_OP${index}_POLITY_ID_INVALID`),
    canonical_key: canonicalKey,
    polity_type: polityType,
    historicity
  });
}

function requirePreferredNames(raw, index) {
  if (!Array.isArray(raw) || raw.length === 0) throw new Error(`CORRECTION_POLITY_RETIRE_OP${index}_PREFERRED_NAMES_REQUIRED`);
  const names = raw.map((row, nameIndex) => {
    if (!row || typeof row !== "object" || Array.isArray(row)) throw new Error(`CORRECTION_POLITY_RETIRE_OP${index}_NAME${nameIndex + 1}_OBJECT_REQUIRED`);
    const locale = String(row.locale || "").trim();
    const name = String(row.name || "").trim();
    if (!locale || !name) throw new Error(`CORRECTION_POLITY_RETIRE_OP${index}_NAME${nameIndex + 1}_INVALID`);
    if (row.is_preferred !== true) throw new Error(`CORRECTION_POLITY_RETIRE_OP${index}_NAME${nameIndex + 1}_MUST_BE_PREFERRED`);
    return Object.freeze({ locale, name, is_preferred: true });
  }).sort((a, b) => `${a.locale}\u0000${a.name}`.localeCompare(`${b.locale}\u0000${b.name}`));
  const keys = names.map((row) => `${row.locale}\u0000${row.name}`);
  if (new Set(keys).size !== keys.length) throw new Error(`CORRECTION_POLITY_RETIRE_OP${index}_PREFERRED_NAME_REUSED`);
  return Object.freeze(names);
}

function requireOperation(raw, index) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("CORRECTION_POLITY_RETIRE_OPERATION_OBJECT_REQUIRED");
  if (String(raw.type || "").trim() !== OPERATION_TYPE) throw new Error("CORRECTION_POLITY_RETIRE_OPERATION_UNSUPPORTED");
  const reviewReason = String(raw.review_reason || "").trim();
  if (!REVIEW_REASONS.has(reviewReason)) throw new Error("CORRECTION_POLITY_RETIRE_REVIEW_REASON_REQUIRED");
  const caseId = String(raw.case_id || "").trim();
  if (!caseId) throw new Error("CORRECTION_POLITY_RETIRE_CASE_ID_REQUIRED");
  const expectedPolity = requireExpectedPolity(raw.expected_polity, index);
  const survivorPolityId = raw.survivor_polity_id == null
    ? null
    : requireUuid(raw.survivor_polity_id, `CORRECTION_POLITY_RETIRE_OP${index}_SURVIVOR_POLITY_ID_INVALID`);
  if (survivorPolityId === expectedPolity.id) throw new Error("CORRECTION_POLITY_RETIRE_SURVIVOR_MUST_DIFFER");
  const expectedOwned = Number(raw.expected_owned_reference_total);
  const expectedExternal = Number(raw.expected_external_reference_total);
  if (!Number.isInteger(expectedOwned) || expectedOwned < 0) throw new Error("CORRECTION_POLITY_RETIRE_EXPECTED_OWNED_REFERENCE_TOTAL_INVALID");
  if (expectedExternal !== 0) throw new Error("CORRECTION_POLITY_RETIRE_EXPECTED_EXTERNAL_REFERENCE_TOTAL_MUST_BE_ZERO");
  let spatialReview = null;
  if (raw.expected_spatial_registration_disposition != null) {
    const review = raw.expected_spatial_registration_disposition;
    if (reviewReason !== REVIEW_REASON_SAME_IDENTITY_STATE_FORM || !survivorPolityId ||
        !review || typeof review !== "object" || Array.isArray(review) ||
        review.state !== "reviewed_hold" ||
        typeof review.evidence !== "string" || !review.evidence.trim() ||
        typeof review.authoring_request_id !== "string" || !review.authoring_request_id.trim()) {
      throw new Error("CORRECTION_POLITY_RETIRE_SPATIAL_REVIEW_INVALID");
    }
    spatialReview = Object.freeze({
      state: review.state, evidence: review.evidence, authoring_request_id: review.authoring_request_id
    });
  }
  let contextReview = null;
  if (raw.expected_context_relink != null) {
    const c = raw.expected_context_relink;
    if (reviewReason !== REVIEW_REASON_SAME_IDENTITY_STATE_FORM || !survivorPolityId || spatialReview ||
        !c || typeof c !== "object" || Array.isArray(c) ||
        Object.keys(c).sort().join(",") !== "activity_id,person_id,relation_type_id") {
      throw new Error("CORRECTION_POLITY_RETIRE_CONTEXT_REVIEW_INVALID");
    }
    contextReview = Object.freeze({
      activity_id: requireUuid(c.activity_id, "CORRECTION_POLITY_RETIRE_CONTEXT_ACTIVITY_INVALID"),
      person_id: requireUuid(c.person_id, "CORRECTION_POLITY_RETIRE_CONTEXT_PERSON_INVALID"),
      relation_type_id: requireUuid(c.relation_type_id, "CORRECTION_POLITY_RETIRE_CONTEXT_RELATION_INVALID")
    });
  }
  return Object.freeze({
    type: OPERATION_TYPE,
    case_id: caseId,
    review_reason: reviewReason,
    expected_polity: expectedPolity,
    survivor_polity_id: survivorPolityId,
    expected_preferred_names: requirePreferredNames(raw.expected_preferred_names, index),
    expected_owned_reference_total: expectedOwned,
    expected_external_reference_total: 0,
    ...(spatialReview ? { expected_spatial_registration_disposition: spatialReview } : {}),
    ...(contextReview ? { expected_context_relink: contextReview } : {})
  });
}
function requireManifest(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("CORRECTION_MANIFEST_OBJECT_REQUIRED");
  if (String(raw.schema || "").trim() !== MANIFEST_V2) throw new Error("UNSUPPORTED_CORRECTION_MANIFEST_SCHEMA");
  if (String(raw.review_status || "").trim().toLowerCase() !== "approved") throw new Error("CORRECTION_MANIFEST_NOT_APPROVED");
  const requestId = String(raw.request_id || "").trim();
  if (!requestId) throw new Error("CORRECTION_REQUEST_ID_REQUIRED");
  if (!Array.isArray(raw.operations) || raw.operations.length === 0 || raw.operations.length > MAX_OPERATIONS) {
    throw new Error("CORRECTION_POLITY_RETIRE_OPERATIONS_INVALID");
  }
  const operations = raw.operations.map((operation, index) => requireOperation(operation, index + 1));
  const ids = operations.map((operation) => operation.expected_polity.id);
  if (new Set(ids).size !== ids.length) throw new Error("CORRECTION_POLITY_RETIRE_POLITY_REUSED");
  return Object.freeze({ schema: MANIFEST_V2, requestId, operations });
}

function normalizePolity(row) {
  if (!row) return null;
  return Object.freeze({
    id: String(row.id).toLowerCase(),
    canonical_key: String(row.canonical_key),
    polity_type: String(row.polity_type),
    historicity: String(row.historicity)
  });
}

async function polityRetirementRegistryReady(client) {
  const result = await client.query(
    "select to_regclass('atlas_v2.polity_identity_retirements') is not null as registry_ready"
  );
  return result.rows[0]?.registry_ready === true;
}

async function ensurePolityRetirementRegistry(client, { dryRun = false } = {}) {
  if (await polityRetirementRegistryReady(client)) return Object.freeze({ staged:false });
  if (!dryRun) throw new Error("CORRECTION_POLITY_RETIRE_REGISTRY_SCHEMA_REQUIRED");

  const migration = readCorrectionMigrations()
    .find((entry) => String(entry.path || "").endsWith(RETIREMENT_MIGRATION));
  if (!migration) throw new Error("CORRECTION_POLITY_RETIRE_REGISTRY_MIGRATION_REQUIRED");

  await client.query(migration.sql);
  if (!(await polityRetirementRegistryReady(client))) {
    throw new Error("CORRECTION_POLITY_RETIRE_REGISTRY_SCHEMA_REQUIRED");
  }
  return Object.freeze({ staged:true });
}

async function loadPolity(client, id, { forUpdate = false } = {}) {
  const result = await client.query(
    `select id::text,canonical_key,polity_type,historicity
       from atlas_v2.polities
      where id=$1::uuid${forUpdate ? " for update" : ""}`,
    [id]
  );
  return normalizePolity(result.rows[0] || null);
}

async function loadPreferredNames(client, polityId, { forUpdate = false } = {}) {
  const result = await client.query(
    `select locale,name,is_preferred
       from atlas_v2.polity_names
      where polity_id=$1::uuid and is_preferred=true
      order by locale,name${forUpdate ? " for update" : ""}`,
    [polityId]
  );
  return Object.freeze(result.rows.map((row) => Object.freeze({
    locale: String(row.locale),
    name: String(row.name),
    is_preferred: Boolean(row.is_preferred)
  })));
}

async function loadIdentityNames(client, polityId, { forUpdate = false } = {}) {
  const result = await client.query(
    `select locale,name,is_preferred
       from atlas_v2.polity_names
      where polity_id=$1::uuid
      order by locale,name${forUpdate ? " for update" : ""}`,
    [polityId]
  );
  return Object.freeze(result.rows.map((row) => Object.freeze({
    locale: String(row.locale),
    name: String(row.name),
    is_preferred: Boolean(row.is_preferred)
  })));
}

// Preserve exact cascade-deleted owned rows in the existing immutable correction
// receipt, not just labels and counts. Historical v1 receipts remain readable:
// absence of this field means provenance was not captured, never zero rows.
async function loadOwnedRowArchive(client, polityId, references, identityNames) {
  const archive = {};
  for (const [table, columns, order] of [
    ["polity_names", "id::text,polity_id::text,locale,name,name_type,is_preferred", "id"],
    ["polity_descriptions", "id::text,polity_id::text,locale,content", "id"],
    ["polity_sources", "polity_id::text,source_id::text", "source_id"]
  ]) {
    const ref = references.references.find(row => OWNED_COUNT_KEYS[row.reference_key] === table);
    if (!ref) throw new Error("CORRECTION_POLITY_RETIRE_OWNED_ARCHIVE_REFERENCE_MISSING:" + table);
    const result = await client.query(
      `select ${columns} from atlas_v2.${table} where polity_id=$1::uuid order by ${order} for update`,
      [polityId]
    );
    const rows = result.rows;
    const key = table === "polity_sources" ? "source_id" : "id";
    if (rows.length !== ref.count || rows.some(row => row.polity_id !== polityId || !UUID_RE.test(row[key] || "")) ||
        new Set(rows.map(row => row[key])).size !== rows.length) {
      throw new Error("CORRECTION_POLITY_RETIRE_OWNED_ARCHIVE_DRIFT:" + table);
    }
    archive[table] = Object.freeze(rows.map(row => Object.freeze({...row})));
  }
  const projectedNames = archive.polity_names.map(({locale,name,is_preferred}) => ({locale,name,is_preferred}))
    .sort((a,b) => a.locale.localeCompare(b.locale) || a.name.localeCompare(b.name));
  const originalNames = identityNames.slice().sort((a,b) => a.locale.localeCompare(b.locale) || a.name.localeCompare(b.name));
  if (!exactEqual(projectedNames, originalNames)) throw new Error("CORRECTION_POLITY_RETIRE_OWNED_ARCHIVE_NAME_DRIFT");
  return Object.freeze(archive);
}

async function loadRetirement(client, retiredPolityId, { forUpdate = false } = {}) {
  const result = await client.query(
    `select retired_polity_id::text,survivor_polity_id::text,canonical_key,polity_type,historicity,
            review_reason,source_request_id,source_case_id
       from atlas_v2.polity_identity_retirements
      where retired_polity_id=$1::uuid${forUpdate ? " for update" : ""}`,
    [retiredPolityId]
  );
  const row = result.rows[0];
  if (!row) return null;
  return Object.freeze({
    retired_polity_id: String(row.retired_polity_id).toLowerCase(),
    survivor_polity_id: row.survivor_polity_id == null ? null : String(row.survivor_polity_id).toLowerCase(),
    canonical_key: String(row.canonical_key),
    polity_type: String(row.polity_type),
    historicity: String(row.historicity),
    review_reason: String(row.review_reason),
    source_request_id: String(row.source_request_id),
    source_case_id: String(row.source_case_id)
  });
}

async function loadRetirementNames(client, retiredPolityId) {
  const result = await client.query(
    `select locale,name,is_preferred
       from atlas_v2.polity_identity_retirement_names
      where retired_polity_id=$1::uuid
      order by locale,name`,
    [retiredPolityId]
  );
  return Object.freeze(result.rows.map((row) => Object.freeze({
    locale: String(row.locale),
    name: String(row.name),
    is_preferred: Boolean(row.is_preferred)
  })));
}

async function recordRetirement(client, operation, prepared, requestId) {
  const insert = await client.query(
    `insert into atlas_v2.polity_identity_retirements(
       retired_polity_id,survivor_polity_id,canonical_key,polity_type,historicity,
       review_reason,source_request_id,source_case_id
     ) values($1::uuid,$2::uuid,$3,$4,$5,$6,$7,$8)
     on conflict (retired_polity_id) do nothing
     returning retired_polity_id::text`,
    [
      operation.expected_polity.id,
      operation.survivor_polity_id,
      operation.expected_polity.canonical_key,
      operation.expected_polity.polity_type,
      operation.expected_polity.historicity,
      operation.review_reason,
      requestId,
      operation.case_id
    ]
  );
  if (insert.rowCount !== 1) {
    throw new Error(`CORRECTION_POLITY_RETIRE_REGISTRY_CONFLICT:${operation.expected_polity.id}`);
  }
  for (const name of prepared.identity_names) {
    await client.query(
      `insert into atlas_v2.polity_identity_retirement_names(
         retired_polity_id,locale,name,is_preferred
       ) values($1::uuid,$2,$3,$4)`,
      [operation.expected_polity.id, name.locale, name.name, name.is_preferred]
    );
  }
}


async function loadReferenceCounts(client, polityId) {
  const references = await discoverPolityReferences(client);
  const rows = [];
  let ownedTotal = 0;
  let externalTotal = 0;
  for (const ref of references) {
    const schema = quoteIdentifier(ref.source_schema);
    const table = quoteIdentifier(ref.source_table);
    const column = quoteIdentifier(ref.source_column);
    const countResult = await client.query(
      `select count(*)::int as reference_count from ${schema}.${table} where ${column}=$1::uuid`,
      [polityId]
    );
    const count = Number(countResult.rows[0]?.reference_count || 0);
    const row = Object.freeze({
      reference_key: referenceKey(ref),
      classification: ref.classification,
      constraint_name: ref.constraint_name,
      constraint_backed: ref.constraint_backed,
      count
    });
    rows.push(row);
    if (ref.classification === "owned") ownedTotal += count;
    else externalTotal += count;
  }
  return Object.freeze({
    owned_reference_total: ownedTotal,
    external_reference_total: externalTotal,
    references: Object.freeze(rows)
  });
}

async function globalCounts(client) {
  const result = await client.query(`select
    (select count(*)::int from atlas_v2.polities) as polities,
    (select count(*)::int from atlas_v2.polity_names) as polity_names,
    (select count(*)::int from atlas_v2.polity_descriptions) as polity_descriptions,
    (select count(*)::int from atlas_v2.polity_sources) as polity_sources`);
  const row = result.rows[0] || {};
  return Object.freeze({
    polities: Number(row.polities || 0),
    polity_names: Number(row.polity_names || 0),
    polity_descriptions: Number(row.polity_descriptions || 0),
    polity_sources: Number(row.polity_sources || 0)
  });
}

function assertExactPolity(actual, expected, code) {
  if (!actual || !exactEqual(actual, expected)) throw new Error(code);
}

function assertExactNames(actual, expected, code) {
  const sorted = actual.slice().sort((a, b) => `${a.locale}\u0000${a.name}`.localeCompare(`${b.locale}\u0000${b.name}`));
  if (!exactEqual(sorted, expected)) throw new Error(code);
}

// Narrow same-identity context migration: the reviewed Activity is already
// attached to the survivor with the same relation, and exactly one historic
// context row is left on the retired UUID. Preserve its full composite key
// except polity_id, and its original timestamp (text retains microseconds).
async function loadContextReference(client, operation, polityId) {
  const c = operation.expected_context_relink;
  const result = await client.query(`
    select c.person_politics_id::text as activity_id,c.polity_id::text,
           c.relation_type_id::text,c.created_at::text,
           a.person_id::text,a.polity_id::text as primary_polity_id,
           a.relation_type_id::text as primary_relation_type_id
      from atlas_v2.person_politics_context_polities c
      join atlas_v2.person_politics_v2 a on a.id=c.person_politics_id
     where c.person_politics_id=$1::uuid and c.polity_id=$2::uuid
       and c.relation_type_id=$3::uuid
     for update of c,a`, [c.activity_id,polityId,c.relation_type_id]);
  if (result.rows.length > 1) throw new Error("CORRECTION_POLITY_RETIRE_CONTEXT_MULTIPLE_ROWS");
  return result.rows[0] || null;
}

function assertContextReference(row, operation, polityId) {
  const c = operation.expected_context_relink;
  if (!row || row.activity_id !== c.activity_id || row.person_id !== c.person_id ||
      row.polity_id !== polityId || row.relation_type_id !== c.relation_type_id ||
      row.primary_polity_id !== operation.survivor_polity_id ||
      row.primary_relation_type_id !== c.relation_type_id ||
      typeof row.created_at !== "string" || !row.created_at) {
    throw new Error("CORRECTION_POLITY_RETIRE_CONTEXT_REFERENCE_DRIFT");
  }
}

async function assertPreflight(client, operation) {
  const polity = await loadPolity(client, operation.expected_polity.id, { forUpdate: true });
  assertExactPolity(polity, operation.expected_polity, `CORRECTION_POLITY_RETIRE_POLITY_DRIFT:${operation.expected_polity.id}`);
  const preferredNames = await loadPreferredNames(client, operation.expected_polity.id, { forUpdate: true });
  assertExactNames(preferredNames, operation.expected_preferred_names, `CORRECTION_POLITY_RETIRE_PREFERRED_NAMES_DRIFT:${operation.expected_polity.id}`);
  const identityNames = await loadIdentityNames(client, operation.expected_polity.id, { forUpdate: true });
  const survivor = operation.survivor_polity_id
    ? await loadPolity(client, operation.survivor_polity_id, { forUpdate: true })
    : null;
  if (operation.survivor_polity_id && !survivor) {
    throw new Error(`CORRECTION_POLITY_RETIRE_SURVIVOR_NOT_FOUND:${operation.survivor_polity_id}`);
  }
  if (await loadRetirement(client, operation.expected_polity.id, { forUpdate: true })) {
    throw new Error(`CORRECTION_POLITY_RETIRE_REGISTRY_CONFLICT:${operation.expected_polity.id}`);
  }
  const references = await loadReferenceCounts(client, operation.expected_polity.id);
  const spatialReview = operation.expected_spatial_registration_disposition;
  const external = references.references.filter(ref => ref.classification !== "owned" && ref.count > 0);
  const onlyApprovedSpatialHold = Boolean(spatialReview &&
    references.external_reference_total === 1 && external.length === 1 &&
    external[0].reference_key === SPATIAL_REVIEW_REFERENCE && external[0].count === 1);
  const onlyApprovedContext = Boolean(operation.expected_context_relink &&
    references.external_reference_total === 1 && external.length === 1 &&
    external[0].reference_key === CONTEXT_REFERENCE && external[0].count === 1);
  if (references.external_reference_total !== 0 && !onlyApprovedSpatialHold && !onlyApprovedContext) {
    const error = new Error(`CORRECTION_POLITY_RETIRE_EXTERNAL_REFERENCES_PRESENT:${operation.expected_polity.id}`);
    // Protected correction transport may report only nonzero external reference
    // identifiers and counts. Never include referenced rows or credentials.
    error.polity_retirement_reference_diagnostics = Object.freeze({
      polity_id: operation.expected_polity.id,
      external_reference_total: references.external_reference_total,
      references: Object.freeze(references.references
        .filter(ref => ref.classification !== "owned" && ref.count > 0)
        .map(ref => Object.freeze({ reference_key:ref.reference_key, count:ref.count })))
    });
    throw error;
  }
  // This narrow opt-in permits one exact hold receipt to be archived before the
  // actual deletion. Every other external reference remains a hard blocker.
  if (spatialReview && (!onlyApprovedSpatialHold ||
      !matchesSpatialReview(await currentSpatialRegistrationDisposition(client, operation.expected_polity.id, { forUpdate:true }), spatialReview))) {
    throw new Error("CORRECTION_POLITY_RETIRE_SPATIAL_REVIEW_DRIFT");
  }
  let contextBefore = null;
  if (operation.expected_context_relink) {
    if (!onlyApprovedContext) throw new Error("CORRECTION_POLITY_RETIRE_CONTEXT_REFERENCE_DRIFT");
    contextBefore = await loadContextReference(client, operation, operation.expected_polity.id);
    assertContextReference(contextBefore, operation, operation.expected_polity.id);
    if (await loadContextReference(client, operation, operation.survivor_polity_id)) {
      throw new Error("CORRECTION_POLITY_RETIRE_CONTEXT_DESTINATION_COLLISION");
    }
  }
  if (references.external_reference_total - (onlyApprovedSpatialHold || onlyApprovedContext ? 1 : 0) !== operation.expected_external_reference_total) {
    throw new Error(`CORRECTION_POLITY_RETIRE_EXTERNAL_REFERENCE_TOTAL_DRIFT:${operation.expected_polity.id}`);
  }
  if (references.owned_reference_total !== operation.expected_owned_reference_total) {
    throw new Error(`CORRECTION_POLITY_RETIRE_OWNED_REFERENCE_TOTAL_DRIFT:${operation.expected_polity.id}`);
  }
  const ownedRowArchive = await loadOwnedRowArchive(client, operation.expected_polity.id, references, identityNames);
  return Object.freeze({ polity, survivor, preferred_names: preferredNames, identity_names: identityNames, references, owned_row_archive: ownedRowArchive,
    ...(contextBefore ? { context_before: Object.freeze({...contextBefore}) } : {}) });
}

async function applyOperation(client, operation, prepared, requestId) {
  await recordRetirement(client, operation, prepared, requestId);
  if (operation.expected_spatial_registration_disposition) {
    await ensureSpatialRetirementArchive(client);
    await archiveReviewedHoldForRetirement(client, operation.expected_polity.id, operation.expected_spatial_registration_disposition);
    const remaining = await loadReferenceCounts(client, operation.expected_polity.id);
    if (remaining.external_reference_total !== 0 || remaining.owned_reference_total !== prepared.references.owned_reference_total) {
      throw new Error("CORRECTION_POLITY_RETIRE_POST_ARCHIVE_REFERENCE_DRIFT");
    }
  }
  if (operation.expected_context_relink) {
    const c = operation.expected_context_relink;
    const moved = await client.query(`update atlas_v2.person_politics_context_polities
      set polity_id=$2::uuid where person_politics_id=$1::uuid and polity_id=$3::uuid
      and relation_type_id=$4::uuid returning person_politics_id`,
      [c.activity_id,operation.survivor_polity_id,operation.expected_polity.id,c.relation_type_id]);
    if (moved.rowCount !== 1) throw new Error("CORRECTION_POLITY_RETIRE_CONTEXT_UPDATE_COUNT_DRIFT");
    const after = await loadContextReference(client, operation, operation.survivor_polity_id);
    assertContextReference(after, operation, operation.survivor_polity_id);
    if (!exactEqual(after,{...prepared.context_before,polity_id:operation.survivor_polity_id})) {
      throw new Error("CORRECTION_POLITY_RETIRE_CONTEXT_POSTWRITE_DRIFT");
    }
    const remaining = await loadReferenceCounts(client, operation.expected_polity.id);
    if (remaining.external_reference_total !== 0 || remaining.owned_reference_total !== prepared.references.owned_reference_total) {
      throw new Error("CORRECTION_POLITY_RETIRE_POST_CONTEXT_REFERENCE_DRIFT");
    }
  }
  const result = await client.query(
    `delete from atlas_v2.polities
      where id=$1::uuid
      returning id::text,canonical_key,polity_type,historicity`,
    [operation.expected_polity.id]
  );
  if (result.rowCount !== 1) throw new Error("CORRECTION_POLITY_RETIRE_DELETE_COUNT_DRIFT");
  const removed = normalizePolity(result.rows[0]);
  assertExactPolity(removed, operation.expected_polity, "CORRECTION_POLITY_RETIRE_DELETE_IDENTITY_DRIFT");
  return removed;
}

async function verifyRetired(client, operation) {
  if (await loadPolity(client, operation.expected_polity.id, { forUpdate: true })) {
    throw new Error(`CORRECTION_POLITY_RETIRE_TARGET_REAPPEARED:${operation.expected_polity.id}`);
  }
  const retirement = await loadRetirement(client, operation.expected_polity.id, { forUpdate: true });
  if (!retirement) throw new Error(`CORRECTION_POLITY_RETIRE_REGISTRY_MISSING:${operation.expected_polity.id}`);
  const expectedRetirement = {
    retired_polity_id: operation.expected_polity.id,
    survivor_polity_id: operation.survivor_polity_id,
    canonical_key: operation.expected_polity.canonical_key,
    polity_type: operation.expected_polity.polity_type,
    historicity: operation.expected_polity.historicity,
    review_reason: operation.review_reason
  };
  for (const [key,value] of Object.entries(expectedRetirement)) {
    if (retirement[key] !== value) throw new Error(`CORRECTION_POLITY_RETIRE_REGISTRY_DRIFT:${operation.expected_polity.id}`);
  }
  if (operation.expected_spatial_registration_disposition &&
      !matchesSpatialReview(await retiredSpatialRegistrationDisposition(client, operation.expected_polity.id), operation.expected_spatial_registration_disposition)) {
    throw new Error("CORRECTION_POLITY_RETIRE_SPATIAL_ARCHIVE_DRIFT");
  }
  const retirementNames = await loadRetirementNames(client, operation.expected_polity.id);
  const retiredPreferredNames = retirementNames.filter((row) => row.is_preferred === true);
  assertExactNames(retiredPreferredNames, operation.expected_preferred_names, `CORRECTION_POLITY_RETIRE_REGISTRY_NAMES_DRIFT:${operation.expected_polity.id}`);
  const references = await loadReferenceCounts(client, operation.expected_polity.id);
  if (references.owned_reference_total !== 0 || references.external_reference_total !== 0) {
    throw new Error(`CORRECTION_POLITY_RETIRE_POSTWRITE_REFERENCE_REAPPEARED:${operation.expected_polity.id}`);
  }
}

function expectedOwnedDecrements(prepared) {
  const totals = { polity_names: 0, polity_descriptions: 0, polity_sources: 0 };
  for (const item of prepared) {
    for (const ref of item.references.references) {
      const key = OWNED_COUNT_KEYS[ref.reference_key];
      if (key) totals[key] += Number(ref.count || 0);
    }
  }
  return totals;
}

function assertGlobalCountDelta(beforeCounts, afterCounts, operationCount, ownedDecrements) {
  if (afterCounts.polities !== beforeCounts.polities - operationCount) throw new Error("CORRECTION_POLITY_RETIRE_POLITY_COUNT_DRIFT");
  for (const key of Object.keys(ownedDecrements)) {
    if (afterCounts[key] !== beforeCounts[key] - ownedDecrements[key]) {
      throw new Error(`CORRECTION_POLITY_RETIRE_${key.toUpperCase()}_COUNT_DRIFT`);
    }
  }
}

function assertReplaySnapshot(snapshot, manifest) {
  if (!snapshot || typeof snapshot !== "object" || Array.isArray(snapshot)) throw new Error("CORRECTION_LEDGER_RESULT_INVALID");
  if (snapshot.schema !== SNAPSHOT_SCHEMA || snapshot.marker !== MARKER_V2) throw new Error("CORRECTION_POLITY_RETIRE_LEDGER_RESULT_SCHEMA_MISMATCH");
  if (!Array.isArray(snapshot.operations) || snapshot.operations.length !== manifest.operations.length) {
    throw new Error("CORRECTION_POLITY_RETIRE_LEDGER_OPERATION_DRIFT");
  }
}

function createCorrectionPolityRetireV2Service({ client } = {}) {
  if (!client || typeof client.query !== "function") throw new Error("PostgreSQL client is required");

  async function execute(rawManifest, { dryRun = false } = {}) {
    const manifest = requireManifest(rawManifest);
    const hash = manifestHash(rawManifest);
    await client.query("begin isolation level serializable");
    try {
      await client.query("select pg_advisory_xact_lock(hashtext($1))", [`atlas-correction-manifest:${manifest.requestId}`]);
      await ensurePolityRetirementRegistry(client, { dryRun });
      const ledger = await readLedger(client, manifest.requestId);
      if (!ledger) {
        for (const operation of manifest.operations) {
          if (operation.review_reason === REVIEW_REASON_SAME_IDENTITY_STATE_FORM && !operation.survivor_polity_id) {
            throw new Error(`CORRECTION_POLITY_RETIRE_SURVIVOR_REQUIRED:${operation.expected_polity.id}`);
          }
        }
      }
      if (ledger) {
        if (ledger.manifest_hash !== hash) throw new Error("CORRECTION_REQUEST_ID_COLLISION");
        if (ledger.manifest_schema !== MANIFEST_V2) throw new Error("CORRECTION_LEDGER_SCHEMA_MISMATCH");
        assertReplaySnapshot(ledger.result_snapshot, manifest);
        for (const [index,operation] of manifest.operations.entries()) {
          await verifyRetired(client, operation);
          if (operation.expected_context_relink) {
            const saved = ledger.result_snapshot.operations[index]?.context_relink;
            const after = await loadContextReference(client, operation, operation.survivor_polity_id);
            assertContextReference(saved?.before, operation, operation.expected_polity.id);
            assertContextReference(after, operation, operation.survivor_polity_id);
            if (!exactEqual(saved?.after,after) || !exactEqual(after,{...saved.before,polity_id:operation.survivor_polity_id})) {
              throw new Error("CORRECTION_POLITY_RETIRE_CONTEXT_LEDGER_DRIFT");
            }
          }
          if (operation.expected_spatial_registration_disposition) {
            const archived = ledger.result_snapshot.operations[index]?.archived_spatial_registration_disposition;
            if (!archived || archived.polity_id !== operation.expected_polity.id ||
                !matchesSpatialReview(archived, operation.expected_spatial_registration_disposition) ||
                archived.materialized_at == null) {
              throw new Error("CORRECTION_POLITY_RETIRE_SPATIAL_ARCHIVE_LEDGER_DRIFT");
            }
            await verifySpatialRegistrationDisposition(client, archived);
          }
        }
        if (dryRun) await client.query("rollback"); else await client.query("commit");
        return Object.freeze({
          marker: MARKER_V2,
          request_id: manifest.requestId,
          dry_run: Boolean(dryRun),
          committed: !dryRun,
          replay: true,
          result: ledger.result_snapshot
        });
      }

      const beforeCounts = await globalCounts(client);
      const prepared = [];
      for (const operation of manifest.operations) prepared.push(await assertPreflight(client, operation));
      const ownedDecrements = expectedOwnedDecrements(prepared);

      const outcomes = [];
      for (let index = 0; index < manifest.operations.length; index += 1) {
        const operation = manifest.operations[index];
        const before = prepared[index];
        const removed = await applyOperation(client, operation, before, manifest.requestId);
        await verifyRetired(client, operation);
        outcomes.push(Object.freeze({
          type: operation.type,
          case_id: operation.case_id,
          review_reason: operation.review_reason,
          survivor_polity_id: operation.survivor_polity_id,
          expected_polity: operation.expected_polity,
          preferred_names: before.preferred_names,
          retired_names: before.identity_names,
          owned_row_archive: before.owned_row_archive,
          reference_snapshot: before.references,
          ...(operation.expected_context_relink ? { context_relink: {
            before:before.context_before,
            after:await loadContextReference(client,operation,operation.survivor_polity_id)
          }} : {}),
          ...(operation.expected_spatial_registration_disposition ? {
            archived_spatial_registration_disposition: await retiredSpatialRegistrationDisposition(client, operation.expected_polity.id)
          } : {}),
          removed_polity: removed
        }));
      }

      const afterCounts = await globalCounts(client);
      assertGlobalCountDelta(beforeCounts, afterCounts, manifest.operations.length, ownedDecrements);
      const snapshot = Object.freeze({
        version: 1,
        schema: SNAPSHOT_SCHEMA,
        marker: MARKER_V2,
        operation_type: OPERATION_TYPE,
        operations: Object.freeze(outcomes),
        before_counts: beforeCounts,
        after_counts: afterCounts,
        polities_removed: manifest.operations.length,
        owned_rows_removed: Object.freeze({ ...ownedDecrements })
      });

      if (dryRun) {
        await client.query("rollback");
        return Object.freeze({
          marker: MARKER_V2,
          request_id: manifest.requestId,
          dry_run: true,
          committed: false,
          replay: false,
          result: snapshot
        });
      }

      if (!await correctionLedgerExists(client)) throw new Error("CORRECTION_LEDGER_SCHEMA_REQUIRED");
      await client.query(`insert into atlas_v2.correction_manifest_runs(
        request_id,manifest_hash,manifest_schema,result_snapshot
      ) values($1,$2,$3,$4::jsonb)`, [manifest.requestId, hash, MANIFEST_V2, JSON.stringify(snapshot)]);
      await client.query("commit");
      return Object.freeze({
        marker: MARKER_V2,
        request_id: manifest.requestId,
        dry_run: false,
        committed: true,
        replay: false,
        result: snapshot
      });
    } catch (error) {
      try { await client.query("rollback"); } catch {}
      throw error;
    }
  }

  return Object.freeze({ execute });
}

module.exports = Object.freeze({
  OPERATION_TYPE,
  REVIEW_REASON,
  REVIEW_REASON_SAME_IDENTITY_STATE_FORM,
  REVIEW_REASON_UNREFERENCED_ORPHAN,
  REVIEW_REASONS,
  SNAPSHOT_SCHEMA,
  MAX_OPERATIONS,
  RETIREMENT_MIGRATION,
  OWNED_COUNT_KEYS,
  requireManifest,
  polityRetirementRegistryReady,
  ensurePolityRetirementRegistry,
  loadPolity,
  loadPreferredNames,
  loadIdentityNames,
  loadRetirement,
  loadRetirementNames,
  recordRetirement,
  loadReferenceCounts,
  globalCounts,
  assertPreflight,
  applyOperation,
  verifyRetired,
  expectedOwnedDecrements,
  assertGlobalCountDelta,
  createCorrectionPolityRetireV2Service
});
