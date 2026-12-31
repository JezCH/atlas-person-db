"use strict";

const { manifestHash, correctionLedgerExists, readLedger } = require("./atlas-correction-ledger-service.js");
const { normalizeExact, advisoryLocks } = require("./atlas-identity-service.js");

const MANIFEST_V2 = "atlas-correction-manifest/v2";
const MARKER_V2 = "ATLAS_CORRECTION_MANIFEST_V2";
const OPERATION_TYPE = "add_person_alias";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function required(value) {
  if (typeof value !== "string" || !normalizeExact(value) || normalizeExact(value).length > 160) throw new Error("PERSON_ALIAS_TEXT_INVALID");
  return normalizeExact(value);
}

function requireManifest(raw) {
  if (!raw || raw.schema !== MANIFEST_V2 || raw.review_status !== "approved") throw new Error("PERSON_ALIAS_APPROVED_MANIFEST_REQUIRED");
  const requestId = required(raw.request_id);
  if (!Array.isArray(raw.operations) || raw.operations.length < 1 || raw.operations.length > 20) throw new Error("PERSON_ALIAS_OPERATIONS_INVALID");
  const keys = new Set(), cases = new Set(), operations = raw.operations.map((op) => {
    if (!op || op.type !== OPERATION_TYPE || !UUID_RE.test(String(op.person_id || "")) || !["en","ko"].includes(op.locale)) throw new Error("PERSON_ALIAS_OPERATION_INVALID");
    const alias = required(op.alias), caseId = required(op.case_id);
    const expected = { canonical_key: required(op.expected_canonical_key), en: required(op.expected_name_en), ko: required(op.expected_name_ko) };
    if (typeof op.evidence_url !== "string" || !/^https:\/\/[^\s]+$/.test(op.evidence_url)) throw new Error("PERSON_ALIAS_EVIDENCE_REQUIRED");
    if ([expected.en, expected.ko].some(n => n.toLowerCase() === alias.toLowerCase())) throw new Error("PERSON_ALIAS_ALREADY_PREFERRED");
    const key = alias.toLowerCase();
    if (keys.has(key) || cases.has(caseId)) throw new Error("PERSON_ALIAS_DUPLICATE_BATCH_TARGET");
    keys.add(key); cases.add(caseId);
    return { type: OPERATION_TYPE, case_id: caseId, person_id: op.person_id.toLowerCase(), locale: op.locale, alias, expected, evidence_url: op.evidence_url };
  });
  return { requestId, operations };
}

async function targetSnapshot(client, personId) {
  const p = await client.query("select id::text,canonical_key,person_type,historicity from atlas_v2.persons where id=$1::uuid for update", [personId]);
  if (p.rowCount !== 1) throw new Error("PERSON_ALIAS_TARGET_NOT_FOUND");
  const names = await client.query("select id::text,person_id::text,locale,name,name_type,is_preferred from atlas_v2.person_names where person_id=$1::uuid order by id for update", [personId]);
  return { person: p.rows[0], names: names.rows };
}

function assertTarget(snapshot, op) {
  if (snapshot.person.id !== op.person_id || snapshot.person.canonical_key !== op.expected.canonical_key) throw new Error("PERSON_ALIAS_CANONICAL_KEY_DRIFT");
  for (const locale of ["en","ko"]) {
    const preferred = snapshot.names.filter(n => n.locale === locale && n.is_preferred === true);
    if (preferred.length !== 1 || preferred[0].name !== op.expected[locale]) throw new Error("PERSON_ALIAS_PREFERRED_NAME_DRIFT");
  }
}

async function matchingNames(client, alias) {
  const result = await client.query("select id::text,person_id::text,locale,name,name_type,is_preferred from atlas_v2.person_names where lower(name)=lower($1) order by id for update", [alias]);
  return result.rows;
}

async function verifyAlias(client, op, rowId) {
  const snapshot = await targetSnapshot(client, op.person_id);
  assertTarget(snapshot, op);
  const rows = await matchingNames(client, op.alias);
  if (rows.length !== 1 || rows[0].id !== rowId || rows[0].person_id !== op.person_id || rows[0].locale !== op.locale || rows[0].name !== op.alias || rows[0].name_type !== "alias" || rows[0].is_preferred !== false) throw new Error("PERSON_ALIAS_READBACK_DRIFT");
  return rows[0];
}

function createCorrectionPersonAliasV2Service({ client } = {}) {
  if (!client || typeof client.query !== "function") throw new Error("PostgreSQL client is required");

  async function execute(raw, { dryRun = false } = {}) {
    const { requestId, operations } = requireManifest(raw);
    const hash = manifestHash(raw);
    const outcome = (result, replay) => ({ marker: MARKER_V2, request_id: requestId, dry_run: Boolean(dryRun), committed: !dryRun, replay, result });
    await client.query("begin isolation level serializable");
    try {
      await client.query("select pg_advisory_xact_lock(hashtext($1))", [`atlas-correction-manifest:${requestId}`]);
      // Share the existing Person identity name-lock namespace with the canonical creator.
      await advisoryLocks(client, operations.map(op => `atlas-identity:person:name:${op.alias}`));
      const ledger = await readLedger(client, requestId);
      if (ledger) {
        if (ledger.manifest_hash !== hash) throw new Error("CORRECTION_REQUEST_ID_COLLISION");
        if (ledger.manifest_schema !== MANIFEST_V2) throw new Error("CORRECTION_LEDGER_SCHEMA_MISMATCH");
        const prior = ledger.result_snapshot;
        if (prior?.correction_family !== "person_alias_additive" || prior.operations?.length !== operations.length) throw new Error("PERSON_ALIAS_LEDGER_DRIFT");
        for (let i=0; i<operations.length; i++) {
          if (prior.operations[i].case_id !== operations[i].case_id) throw new Error("PERSON_ALIAS_LEDGER_DRIFT");
          await verifyAlias(client, operations[i], prior.operations[i].alias_row.id);
        }
        await client.query(dryRun ? "rollback" : "commit");
        return outcome(prior, true);
      }

      // Lock and check all exact target identities before any insert.
      const before = new Map();
      for (const id of [...new Set(operations.map(op => op.person_id))].sort()) before.set(id, await targetSnapshot(client, id));
      for (const op of operations) {
        assertTarget(before.get(op.person_id), op);
        if ((await matchingNames(client, op.alias)).length) throw new Error("PERSON_ALIAS_NAME_COLLISION");
      }
      const results = [];
      for (const op of operations) {
        const result = await client.query(
          "insert into atlas_v2.person_names(id,person_id,locale,name,name_type,is_preferred) values(gen_random_uuid(),$1::uuid,$2,$3,'alias',false) returning id::text,person_id::text,locale,name,name_type,is_preferred",
          [op.person_id, op.locale, op.alias]
        );
        if (result.rowCount !== 1) throw new Error("PERSON_ALIAS_INSERT_COUNT_DRIFT");
        results.push({ type: op.type, case_id: op.case_id, person_id: op.person_id, evidence_url: op.evidence_url, alias_row: result.rows[0] });
      }
      for (const [id, original] of before) {
        const current = await targetSnapshot(client, id);
        const added = results.filter(row => row.person_id === id).map(row => row.alias_row);
        const sort = names => [...names].sort((a,b) => a.id.localeCompare(b.id));
        if (JSON.stringify(current.person) !== JSON.stringify(original.person) ||
            JSON.stringify(sort(current.names)) !== JSON.stringify(sort([...original.names,...added]))) throw new Error("PERSON_ALIAS_UNRELATED_NAME_OR_IDENTITY_DRIFT");
      }
      for (let i=0; i<operations.length; i++) await verifyAlias(client, operations[i], results[i].alias_row.id);
      const snapshot = { schema: MANIFEST_V2, marker: MARKER_V2, correction_family: "person_alias_additive", operations: results, alias_count_delta: results.length, person_count_delta: 0, activity_count_delta: 0 };
      if (dryRun) {
        await client.query("rollback");
        return outcome(snapshot, false);
      }
      if (!await correctionLedgerExists(client)) throw new Error("CORRECTION_LEDGER_SCHEMA_REQUIRED");
      await client.query("insert into atlas_v2.correction_manifest_runs(request_id,manifest_hash,manifest_schema,result_snapshot) values($1,$2,$3,$4::jsonb)", [requestId, hash, MANIFEST_V2, JSON.stringify(snapshot)]);
      await client.query("commit");
      return outcome(snapshot, false);
    } catch (error) {
      try { await client.query("rollback"); } catch {}
      throw error;
    }
  }
  return Object.freeze({ execute });
}

module.exports = Object.freeze({ OPERATION_TYPE, requireManifest, createCorrectionPersonAliasV2Service });
