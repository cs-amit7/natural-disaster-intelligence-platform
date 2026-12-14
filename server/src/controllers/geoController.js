import { z } from "zod";
import {
  getDistrictBoundary,
  getDistrictByCode,
  getGeoSummary,
  listDistricts,
  listStates,
} from "../services/geoService.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const GEO_CACHE_CONTROL = "public, max-age=86400";
const NUMERIC_CODE_REGEX = /^\d+$/;

export const listDistrictsSchema = {
  query: z.object({
    stateCode: z
      .string()
      .trim()
      .regex(NUMERIC_CODE_REGEX, "stateCode must be a numeric code")
      .optional(),
  }),
};

export const districtCodeSchema = {
  params: z.object({
    code: z.string().trim().regex(NUMERIC_CODE_REGEX, "Invalid district code"),
  }),
};

export function createGeoController() {
  return {
    listStates: asyncHandler(async (_req, res) => {
      const data = await listStates();
      res.set("Cache-Control", GEO_CACHE_CONTROL);
      res.status(200).json({ data });
    }),

    listDistricts: asyncHandler(async (req, res) => {
      const data = await listDistricts({ stateCode: req.query.stateCode });
      res.set("Cache-Control", GEO_CACHE_CONTROL);
      res.status(200).json({ data });
    }),

    getDistrict: asyncHandler(async (req, res) => {
      const data = await getDistrictByCode(req.params.code);
      res.set("Cache-Control", GEO_CACHE_CONTROL);
      res.status(200).json({ data });
    }),

    getDistrictBoundary: asyncHandler(async (req, res) => {
      const data = await getDistrictBoundary(req.params.code);
      res.set("Cache-Control", GEO_CACHE_CONTROL);
      res.status(200).json({ data });
    }),

    getSummary: asyncHandler(async (_req, res) => {
      const data = await getGeoSummary();
      res.set("Cache-Control", GEO_CACHE_CONTROL);
      res.status(200).json({ data });
    }),
  };
}
