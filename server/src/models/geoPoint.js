import mongoose from "mongoose";

export function isValidLngLat(coords) {
  if (!Array.isArray(coords) || coords.length !== 2) {
    return false;
  }
  const [lng, lat] = coords;
  if (typeof lng !== "number" || typeof lat !== "number") {
    return false;
  }
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) {
    return false;
  }
  return lng >= -180 && lng <= 180 && lat >= -90 && lat <= 90;
}

export const geoPointSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["Point"],
      required: true,
      default: "Point",
    },
    coordinates: {
      type: [Number],
      required: true,
      validate: {
        validator: isValidLngLat,
        message:
          "coordinates must be [longitude, latitude] with valid ranges (-180..180, -90..90)",
      },
    },
  },
  { _id: false }
);
