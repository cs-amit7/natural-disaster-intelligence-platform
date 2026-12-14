import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parse } from "csv-parse/sync";
import { District } from "../models/District.js";
import { State } from "../models/State.js";
import { logger as defaultLogger } from "../utils/logger.js";

const DEFAULT_STATES_PATH = fileURLToPath(
  new URL("../../seed/data/lgd_states.csv", import.meta.url)
);
const DEFAULT_DISTRICTS_PATH = fileURLToPath(
  new URL("../../seed/data/lgd_districts.csv", import.meta.url)
);
const DEFAULT_ALIASES_PATH = fileURLToPath(
  new URL("../../seed/data/district_aliases.csv", import.meta.url)
);

const STATE_TYPE_MAP = {
  S: "state",
  U: "ut",
};

const NUMERIC_CODE_REGEX = /^\d+$/;

function stripBom(content) {
  return content.replace(/^\uFEFF/, "");
}

function readCsvEntries(filePath, { fromLine }) {
  const raw = stripBom(readFileSync(filePath, "utf-8"));
  return parse(raw, {
    bom: true,
    columns: true,
    from_line: fromLine,
    skip_empty_lines: true,
    trim: true,
    relax_column_count: true,
    info: true,
  }).map((entry) => ({
    line: entry.info?.lines ?? 0,
    row: entry.record ?? {},
  }));
}

function parseStatesEntries(entries, logger) {
  const statesByCode = new Map();
  const skipped = [];

  for (const { line, row } of entries) {
    const code = String(row["State Code"] ?? "").trim();
    if (!NUMERIC_CODE_REGEX.test(code)) {
      skipped.push({
        file: "states",
        line,
        code,
        reason: "non_numeric_state_code",
      });
      continue;
    }

    const versionRaw = String(row["State Version"] ?? "").trim();
    if (!NUMERIC_CODE_REGEX.test(versionRaw)) {
      skipped.push({
        file: "states",
        line,
        code,
        reason: "invalid_state_version",
      });
      continue;
    }
    const version = Number.parseInt(versionRaw, 10);

    const name = String(row["State Name (In English)"] ?? "").trim();
    if (!name) {
      skipped.push({
        file: "states",
        line,
        code,
        reason: "missing_state_name",
      });
      continue;
    }

    const stateOrUt = String(row["State or UT"] ?? "").trim();
    const type = STATE_TYPE_MAP[stateOrUt];
    if (!type) {
      logger.warn(
        { line, stateCode: code, stateOrUt },
        "Unexpected State or UT value in states CSV; skipping row"
      );
      skipped.push({
        file: "states",
        line,
        code,
        reason: `unexpected_state_type:${stateOrUt || "empty"}`,
      });
      continue;
    }

    const census2011Code = String(row["Census 2011 Code"] ?? "").trim();
    const candidate = {
      line,
      version,
      doc: {
        code,
        name,
        type,
        census2011Code,
      },
    };

    const existing = statesByCode.get(code);
    if (!existing) {
      statesByCode.set(code, candidate);
    } else if (version > existing.version) {
      skipped.push({
        file: "states",
        line: existing.line,
        code,
        reason: "superseded_state_version",
      });
      statesByCode.set(code, candidate);
    } else {
      skipped.push({
        file: "states",
        line,
        code,
        reason: "superseded_state_version",
      });
    }
  }

  return { statesByCode, skipped };
}

function parseAliasesFile(aliasesPath, logger) {
  const aliasesByDistrict = new Map();
  const skipped = [];

  if (!aliasesPath || !existsSync(aliasesPath)) {
    return { aliasesByDistrict, skipped };
  }

  const entries = readCsvEntries(aliasesPath, { fromLine: 1 });
  for (const { line, row } of entries) {
    const districtCode = String(row.districtCode ?? "").trim();
    const alias = String(row.alias ?? "").trim();

    if (!NUMERIC_CODE_REGEX.test(districtCode) || !alias) {
      logger.warn(
        { line, districtCode, alias },
        "Invalid row in district_aliases.csv; skipping"
      );
      skipped.push({
        file: "aliases",
        line,
        code: districtCode,
        reason: "invalid_alias_row",
      });
      continue;
    }

    const list = aliasesByDistrict.get(districtCode) ?? [];
    if (!list.includes(alias)) {
      list.push(alias);
      aliasesByDistrict.set(districtCode, list);
    }
  }

  return { aliasesByDistrict, skipped };
}

function parseDistrictEntries(
  entries,
  statesByCode,
  aliasesByDistrict,
  logger
) {
  const districtsByCode = new Map();
  const skipped = [];
  const warnings = [];

  for (const { line, row } of entries) {
    const districtCode = String(row["District Code"] ?? "").trim();
    if (!NUMERIC_CODE_REGEX.test(districtCode)) {
      skipped.push({
        file: "districts",
        line,
        code: districtCode,
        reason: "non_numeric_district_code",
      });
      continue;
    }

    const stateCode = String(row["State Code"] ?? "").trim();
    if (!NUMERIC_CODE_REGEX.test(stateCode)) {
      skipped.push({
        file: "districts",
        line,
        code: districtCode,
        reason: "non_numeric_state_code",
      });
      continue;
    }

    const stateEntry = statesByCode.get(stateCode);
    if (!stateEntry) {
      skipped.push({
        file: "districts",
        line,
        code: districtCode,
        stateCode,
        reason: "orphan_state_code",
      });
      continue;
    }

    const name = String(row["District Name(In English)"] ?? "").trim();
    if (!name) {
      skipped.push({
        file: "districts",
        line,
        code: districtCode,
        reason: "missing_district_name",
      });
      continue;
    }

    const rowStateName = String(row["State Name (In English)"] ?? "").trim();
    if (rowStateName && rowStateName !== stateEntry.doc.name) {
      const warning = {
        file: "districts",
        line,
        code: districtCode,
        stateCode,
        reason: "state_name_mismatch",
        expected: stateEntry.doc.name,
        actual: rowStateName,
      };
      warnings.push(warning);
      logger.warn(warning, "District state name differs from states CSV");
    }

    if (districtsByCode.has(districtCode)) {
      skipped.push({
        file: "districts",
        line,
        code: districtCode,
        reason: "duplicate_district_code",
      });
      continue;
    }

    const census2011Code = String(row["Census 2011 Code"] ?? "").trim();
    const aliases = aliasesByDistrict.get(districtCode) ?? [];

    districtsByCode.set(districtCode, {
      code: districtCode,
      name,
      aliases,
      stateCode,
      census2011Code,
    });
  }

  for (const [aliasDistrictCode] of aliasesByDistrict.entries()) {
    if (!districtsByCode.has(aliasDistrictCode)) {
      const warning = {
        file: "aliases",
        code: aliasDistrictCode,
        reason: "unknown_district_code_for_alias",
      };
      warnings.push(warning);
      logger.warn(warning, "Alias references unknown district code");
    }
  }

  return { districtsByCode, skipped, warnings };
}

async function upsertStates(stateDocs) {
  if (stateDocs.length === 0) {
    return { inserted: 0, updated: 0 };
  }

  const ops = stateDocs.map((doc) => ({
    updateOne: {
      filter: { code: doc.code },
      update: { $set: doc },
      upsert: true,
    },
  }));

  const result = await State.bulkWrite(ops, { ordered: true });
  return {
    inserted: result.upsertedCount ?? 0,
    updated: result.modifiedCount ?? 0,
  };
}

async function upsertDistricts(districtDocs) {
  if (districtDocs.length === 0) {
    return { inserted: 0, updated: 0 };
  }

  const ops = districtDocs.map((doc) => ({
    updateOne: {
      filter: { code: doc.code },
      update: {
        $set: doc,
        $setOnInsert: {
          coastal: false,
          boundaryReady: false,
        },
      },
      upsert: true,
    },
  }));

  const result = await District.bulkWrite(ops, { ordered: true });
  return {
    inserted: result.upsertedCount ?? 0,
    updated: result.modifiedCount ?? 0,
  };
}

export async function runGeoSeed({
  statesPath = DEFAULT_STATES_PATH,
  districtsPath = DEFAULT_DISTRICTS_PATH,
  aliasesPath = DEFAULT_ALIASES_PATH,
  logger = defaultLogger,
} = {}) {
  const stateEntries = readCsvEntries(statesPath, { fromLine: 2 });
  const districtEntries = readCsvEntries(districtsPath, { fromLine: 2 });

  const { statesByCode, skipped: stateSkipped } = parseStatesEntries(
    stateEntries,
    logger
  );
  const { aliasesByDistrict, skipped: aliasSkipped } = parseAliasesFile(
    aliasesPath,
    logger
  );
  const {
    districtsByCode,
    skipped: districtSkipped,
    warnings,
  } = parseDistrictEntries(
    districtEntries,
    statesByCode,
    aliasesByDistrict,
    logger
  );

  const stateDocs = Array.from(statesByCode.values(), (entry) => entry.doc);
  const districtDocs = Array.from(districtsByCode.values());

  const [statesWrite, districtsWrite] = await Promise.all([
    upsertStates(stateDocs),
    upsertDistricts(districtDocs),
  ]);

  const skippedRows = [...stateSkipped, ...districtSkipped, ...aliasSkipped];

  const summary = {
    states: {
      total: stateDocs.length,
      inserted: statesWrite.inserted,
      updated: statesWrite.updated,
      skipped: stateSkipped.length,
    },
    districts: {
      total: districtDocs.length,
      inserted: districtsWrite.inserted,
      updated: districtsWrite.updated,
      skipped: districtSkipped.length,
    },
    skippedRows,
    warnings,
  };

  if (skippedRows.length > 0) {
    logger.warn({ skippedRows }, "Geo seed skipped invalid or orphan rows");
  }
  logger.info(summary, "Geo directory seed completed");

  return summary;
}
