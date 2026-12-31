"use strict";

const { createCorrectionManifestV2Service } = require("./atlas-correction-manifest-v2-service.js");
const {
  OPERATION_TYPE: POLITY_RETIRE_OPERATION_TYPE,
  createCorrectionPolityRetireV2Service
} = require("./atlas-correction-polity-retire-v2-service.js");
const {
  OPERATION_TYPE: POLITY_NAME_OPERATION_TYPE,
  createCorrectionPolityNameV2Service
} = require("./atlas-correction-polity-name-v2-service.js");
const {
  OPERATION_TYPE: POLITY_RESTORE_OPERATION_TYPE,
  createCorrectionPolityRestoreV2Service
} = require("./atlas-correction-polity-restore-v2-service.js");
const {
  OPERATION_TYPE: SOURCE_CITATION_OPERATION_TYPE,
  createCorrectionSourceCitationV2Service
} = require("./atlas-correction-source-citation-v2-service.js");
const {
  OPERATION_TYPE: POLITY_DESIGNATION_RETIRE_OPERATION_TYPE,
  createCorrectionPolityDesignationRetireV2Service
} = require("./atlas-correction-polity-designation-retire-v2-service.js");
const {
  OPERATION_TYPE: POLITY_DESIGNATION_REWRITE_OPERATION_TYPE,
  createCorrectionPolityDesignationRewriteV2Service
} = require("./atlas-correction-polity-designation-rewrite-v2-service.js");
const {
  OPERATION_TYPE: PERSON_DOMAIN_OPERATION_TYPE,
  createCorrectionPersonDomainV2Service
} = require("./atlas-correction-person-domain-v2-service.js");
const {
  OPERATION_TYPE: PERSON_NAMUWIKI_REVIEW_OPERATION_TYPE,
  createCorrectionPersonNamuWikiReviewV2Service
} = require("./atlas-correction-person-namuwiki-review-v2-service.js");
const {
  OPERATION_TYPE: PERSON_NAMUWIKI_REFERENCE_OPERATION_TYPE,
  createCorrectionPersonNamuWikiReferenceV2Service
} = require("./atlas-correction-person-namuwiki-reference-v2-service.js");
const {
  OPERATION_TYPE: PERSON_TIMELINE_OPERATION_TYPE,
  createCorrectionPersonTimelineV2Service
} = require("./atlas-correction-person-timeline-v2-service.js");

const {
  OPERATION_TYPE: PERSON_ALIAS_OPERATION_TYPE,
  createCorrectionPersonAliasV2Service
} = require("./atlas-correction-person-alias-v2-service.js");

const {OPERATION_TYPE:POLITY_REGISTER_OPERATION_TYPE,createCorrectionPolityRegisterV2Service}=require("./atlas-correction-polity-register-v2-service.js");

function operationTypes(rawManifest) {
  return Array.isArray(rawManifest?.operations)
    ? rawManifest.operations.map((operation) => String(operation?.type || "").trim())
    : [];
}

function createCorrectionManifestV2DispatchService({ client } = {}) {
  const standardService = createCorrectionManifestV2Service({ client });
  const polityRegisterService=createCorrectionPolityRegisterV2Service({client});
  const polityRetireService = createCorrectionPolityRetireV2Service({ client });
  const polityNameService = createCorrectionPolityNameV2Service({ client });
  const polityRestoreService = createCorrectionPolityRestoreV2Service({ client });
  const sourceCitationService = createCorrectionSourceCitationV2Service({ client });
  const polityDesignationRetireService = createCorrectionPolityDesignationRetireV2Service({ client });
  const polityDesignationRewriteService = createCorrectionPolityDesignationRewriteV2Service({ client });
  const personDomainService = createCorrectionPersonDomainV2Service({ client });
  const personNamuWikiReviewService = createCorrectionPersonNamuWikiReviewV2Service({ client });
  const personNamuWikiReferenceService = createCorrectionPersonNamuWikiReferenceV2Service({ client });
  const personTimelineService = createCorrectionPersonTimelineV2Service({ client });
  const personAliasService = createCorrectionPersonAliasV2Service({ client });

  return Object.freeze({
    execute(rawManifest, options) {
      const types = operationTypes(rawManifest);
      if(types.includes(POLITY_REGISTER_OPERATION_TYPE)){
        if(types.length!==1||types[0]!==POLITY_REGISTER_OPERATION_TYPE)throw Error("CORRECTION_V2_POLITY_REGISTER_MIXED_OPERATION_FAMILY_FORBIDDEN");
        return polityRegisterService.execute(rawManifest,options);
      }
      const hasPolityRetire = types.includes(POLITY_RETIRE_OPERATION_TYPE);
      const hasPolityName = types.includes(POLITY_NAME_OPERATION_TYPE);
      const hasPolityRestore = types.includes(POLITY_RESTORE_OPERATION_TYPE);
      const hasSourceCitation = types.includes(SOURCE_CITATION_OPERATION_TYPE);
      const hasPolityDesignationRetire = types.includes(POLITY_DESIGNATION_RETIRE_OPERATION_TYPE);
      const hasPolityDesignationRewrite = types.includes(POLITY_DESIGNATION_REWRITE_OPERATION_TYPE);
      const hasPersonDomain = types.includes(PERSON_DOMAIN_OPERATION_TYPE);
      const hasPersonNamuWikiReview = types.includes(PERSON_NAMUWIKI_REVIEW_OPERATION_TYPE);
      const hasPersonNamuWikiReference = types.includes(PERSON_NAMUWIKI_REFERENCE_OPERATION_TYPE);
      const hasPersonTimeline = types.includes(PERSON_TIMELINE_OPERATION_TYPE);
      const hasPersonAlias = types.includes(PERSON_ALIAS_OPERATION_TYPE);

      if (hasPolityRetire && !types.every((type) => type === POLITY_RETIRE_OPERATION_TYPE)) {
        throw new Error("CORRECTION_V2_POLITY_RETIRE_MIXED_OPERATION_FAMILY_FORBIDDEN");
      }
      if (hasPolityName && !types.every((type) => type === POLITY_NAME_OPERATION_TYPE)) {
        throw new Error("CORRECTION_V2_POLITY_NAME_MIXED_OPERATION_FAMILY_FORBIDDEN");
      }
      if (hasPolityRestore && !types.every((type) => type === POLITY_RESTORE_OPERATION_TYPE)) {
        throw new Error("CORRECTION_V2_POLITY_RESTORE_MIXED_OPERATION_FAMILY_FORBIDDEN");
      }
      if (hasSourceCitation && !types.every((type) => type === SOURCE_CITATION_OPERATION_TYPE)) {
        throw new Error("CORRECTION_V2_SOURCE_CITATION_MIXED_OPERATION_FAMILY_FORBIDDEN");
      }
      if (hasPolityDesignationRetire && !types.every((type) => type === POLITY_DESIGNATION_RETIRE_OPERATION_TYPE)) {
        throw new Error("CORRECTION_V2_POLITY_DESIGNATION_RETIRE_MIXED_OPERATION_FAMILY_FORBIDDEN");
      }
      if (hasPolityDesignationRewrite && !types.every((type) => type === POLITY_DESIGNATION_REWRITE_OPERATION_TYPE)) {
        throw new Error("CORRECTION_V2_POLITY_DESIGNATION_REWRITE_MIXED_OPERATION_FAMILY_FORBIDDEN");
      }
      if (hasPersonDomain && !types.every((type) => type === PERSON_DOMAIN_OPERATION_TYPE)) {
        throw new Error("CORRECTION_V2_PERSON_DOMAIN_MIXED_OPERATION_FAMILY_FORBIDDEN");
      }
      if (hasPersonNamuWikiReview && !types.every((type) => type === PERSON_NAMUWIKI_REVIEW_OPERATION_TYPE)) {
        throw new Error("CORRECTION_V2_PERSON_NAMUWIKI_REVIEW_MIXED_OPERATION_FAMILY_FORBIDDEN");
      }
      if (hasPersonNamuWikiReference && !types.every((type) => type === PERSON_NAMUWIKI_REFERENCE_OPERATION_TYPE)) {
        throw new Error("CORRECTION_V2_PERSON_NAMUWIKI_REFERENCE_MIXED_OPERATION_FAMILY_FORBIDDEN");
      }
      if (hasPersonTimeline && !types.every((type) => type === PERSON_TIMELINE_OPERATION_TYPE)) {
        throw new Error("CORRECTION_V2_PERSON_TIMELINE_MIXED_OPERATION_FAMILY_FORBIDDEN");
      }

      if (hasPersonAlias && !types.every((type) => type === PERSON_ALIAS_OPERATION_TYPE)) {
        throw new Error("CORRECTION_V2_PERSON_ALIAS_MIXED_OPERATION_FAMILY_FORBIDDEN");
      }
      if (hasPersonAlias) return personAliasService.execute(rawManifest, options);
      if (hasPolityRetire) return polityRetireService.execute(rawManifest, options);
      if (hasPolityName) return polityNameService.execute(rawManifest, options);
      if (hasPolityRestore) return polityRestoreService.execute(rawManifest, options);
      if (hasSourceCitation) return sourceCitationService.execute(rawManifest, options);
      if (hasPolityDesignationRetire) return polityDesignationRetireService.execute(rawManifest, options);
      if (hasPolityDesignationRewrite) return polityDesignationRewriteService.execute(rawManifest, options);
      if (hasPersonDomain) return personDomainService.execute(rawManifest, options);
      if (hasPersonNamuWikiReview) return personNamuWikiReviewService.execute(rawManifest, options);
      if (hasPersonNamuWikiReference) return personNamuWikiReferenceService.execute(rawManifest, options);
      if (hasPersonTimeline) return personTimelineService.execute(rawManifest, options);
      return standardService.execute(rawManifest, options);
    }
  });
}

module.exports = Object.freeze({
  POLITY_REGISTER_OPERATION_TYPE,
  POLITY_RETIRE_OPERATION_TYPE,
  POLITY_NAME_OPERATION_TYPE,
  POLITY_RESTORE_OPERATION_TYPE,
  SOURCE_CITATION_OPERATION_TYPE,
  POLITY_DESIGNATION_RETIRE_OPERATION_TYPE,
  POLITY_DESIGNATION_REWRITE_OPERATION_TYPE,
  PERSON_DOMAIN_OPERATION_TYPE,
  PERSON_NAMUWIKI_REVIEW_OPERATION_TYPE,
  PERSON_NAMUWIKI_REFERENCE_OPERATION_TYPE,
  PERSON_TIMELINE_OPERATION_TYPE,
  PERSON_ALIAS_OPERATION_TYPE,
  operationTypes,
  createCorrectionManifestV2DispatchService
});
