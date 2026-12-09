import mongoose from "mongoose";
import { HAZARD_LEVELS, HAZARD_METHODS } from "./constants.js";
import { geoPointSchema } from "./geoPoint.js";

const hazardRiskSchema = new mongoose.Schema(
  {
    hazard: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
    },
    regionId: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
    },
    location: {
      type: geoPointSchema,
      required: true,
    },
    level: {
      type: String,
      enum: HAZARD_LEVELS,
      required: true,
    },
    score: {
      type: Number,
      required: true,
      min: 0,
      max: 1,
    },
    method: {
      type: String,
      enum: HAZARD_METHODS,
      required: true,
    },
    source: {
      type: [String],
      required: true,
      validate: {
        validator: (arr) =>
          Array.isArray(arr) &&
          arr.length > 0 &&
          arr.every((s) => typeof s === "string" && s.trim().length > 0),
        message: "source must be a non-empty array of strings",
      },
    },
    computedAt: {
      type: Date,
      required: true,
    },
    validUntil: {
      type: Date,
      required: true,
    },
    explain: {
      type: mongoose.Schema.Types.Mixed,
    },
  },
  {
    collection: "hazard_risks",
  }
);

hazardRiskSchema.index({ location: "2dsphere" });
hazardRiskSchema.index({ hazard: 1, regionId: 1 }, { unique: true });

export const HazardRisk =
  mongoose.models.HazardRisk ?? mongoose.model("HazardRisk", hazardRiskSchema);
