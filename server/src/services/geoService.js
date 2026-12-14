import { District } from "../models/District.js";
import { DistrictBoundary } from "../models/DistrictBoundary.js";
import { State } from "../models/State.js";
import { AppError } from "../utils/AppError.js";
import { logger as defaultLogger } from "../utils/logger.js";

export function normalizeDistrictName(rawName) {
  if (typeof rawName !== "string") {
    return "";
  }

  return rawName
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/['’.\u2019]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export async function matchDistrictName(
  rawName,
  { stateCode, logger = defaultLogger } = {}
) {
  const normalized = normalizeDistrictName(rawName);
  if (!normalized) {
    logger.warn(
      {
        rawName,
        stateCode: stateCode ?? null,
        reason: "empty_after_normalization",
      },
      "Unmatched district name"
    );
    return null;
  }

  const filter = stateCode ? { stateCode } : {};
  const candidates = await District.find(filter, {
    _id: 0,
    code: 1,
    name: 1,
    aliases: 1,
  })
    .sort({ code: 1 })
    .lean();

  const exactMatch = candidates.find(
    (district) => normalizeDistrictName(district.name) === normalized
  );
  if (exactMatch) {
    return exactMatch.code;
  }

  const aliasMatch = candidates.find(
    (district) =>
      Array.isArray(district.aliases) &&
      district.aliases.some(
        (alias) => normalizeDistrictName(alias) === normalized
      )
  );
  if (aliasMatch) {
    return aliasMatch.code;
  }

  logger.warn(
    {
      rawName,
      normalizedName: normalized,
      stateCode: stateCode ?? null,
    },
    "Unmatched district name"
  );
  return null;
}

export async function listStates() {
  return State.find({}, { _id: 0, code: 1, name: 1, type: 1 })
    .sort({ name: 1 })
    .lean();
}

export async function listDistricts({ stateCode } = {}) {
  const filter = stateCode ? { stateCode } : {};
  return District.find(filter, {
    _id: 0,
    code: 1,
    name: 1,
    stateCode: 1,
    coastal: 1,
    boundaryReady: 1,
  })
    .sort({ name: 1 })
    .lean();
}

export async function getDistrictByCode(code) {
  const district = await District.findOne(
    { code },
    {
      _id: 0,
      code: 1,
      name: 1,
      aliases: 1,
      stateCode: 1,
      census2011Code: 1,
      centroid: 1,
      coastal: 1,
      boundaryReady: 1,
    }
  ).lean();

  if (!district) {
    throw new AppError(404, "NOT_FOUND", `District "${code}" not found`);
  }

  return district;
}

export async function getDistrictBoundary(code) {
  const district = await District.findOne(
    { code },
    { _id: 0, code: 1, boundaryReady: 1 }
  ).lean();

  if (!district) {
    throw new AppError(404, "NOT_FOUND", `District "${code}" not found`);
  }

  if (!district.boundaryReady) {
    throw new AppError(
      404,
      "BOUNDARY_UNAVAILABLE",
      `Boundary unavailable for district "${code}"`
    );
  }

  const boundary = await DistrictBoundary.findOne(
    { districtCode: code },
    { _id: 0, districtCode: 1, geometry: 1 }
  ).lean();

  if (!boundary) {
    throw new AppError(
      404,
      "BOUNDARY_UNAVAILABLE",
      `Boundary unavailable for district "${code}"`
    );
  }

  return boundary;
}

export async function getGeoSummary() {
  const [states, districts, boundaryReady] = await Promise.all([
    State.countDocuments(),
    District.countDocuments(),
    District.countDocuments({ boundaryReady: true }),
  ]);

  return {
    states,
    districts,
    boundaryReady,
  };
}
