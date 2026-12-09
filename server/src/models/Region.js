import mongoose from "mongoose";
import { REGION_TYPES } from "./constants.js";
import { geoPointSchema, isValidLngLat } from "./geoPoint.js";

function isValidBbox(bbox) {
  if (bbox === undefined || bbox === null) {
    return true;
  }
  if (!Array.isArray(bbox) || bbox.length !== 4) {
    return false;
  }
  const [minLng, minLat, maxLng, maxLat] = bbox;
  if (!isValidLngLat([minLng, minLat]) || !isValidLngLat([maxLng, maxLat])) {
    return false;
  }
  return minLng <= maxLng && minLat <= maxLat;
}

const geoPolygonSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["Polygon"],
      required: true,
    },
    coordinates: {
      type: [[[Number]]],
      required: true,
      validate: {
        validator: (rings) =>
          Array.isArray(rings) &&
          rings.length > 0 &&
          rings.every(
            (ring) =>
              Array.isArray(ring) &&
              ring.length >= 4 &&
              ring.every((pt) => isValidLngLat(pt))
          ),
        message: "polygon coordinates must contain valid closed GeoJSON rings",
      },
    },
  },
  { _id: false }
);

const regionSchema = new mongoose.Schema(
  {
    _id: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
    },
    type: {
      type: String,
      enum: REGION_TYPES,
      required: true,
    },
    centroid: {
      type: geoPointSchema,
      required: true,
    },
    bbox: {
      type: [Number],
      default: undefined,
      validate: {
        validator: isValidBbox,
        message:
          "bbox must be [minLng, minLat, maxLng, maxLat] within valid coordinate ranges",
      },
    },
    polygon: {
      type: geoPolygonSchema,
      default: undefined,
    },
    normals: {
      type: mongoose.Schema.Types.Mixed,
      default: undefined,
    },
  },
  {
    collection: "regions",
    _id: false,
  }
);

regionSchema.index({ centroid: "2dsphere" });

export const Region =
  mongoose.models.Region ?? mongoose.model("Region", regionSchema);
