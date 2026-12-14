import mongoose from "mongoose";

const geoBoundaryGeometrySchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["Polygon", "MultiPolygon"],
      required: true,
    },
    coordinates: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
      validate: {
        validator: (coords) => Array.isArray(coords) && coords.length > 0,
        message:
          "geometry.coordinates must be a non-empty GeoJSON coordinates array",
      },
    },
  },
  { _id: false }
);

const districtBoundarySchema = new mongoose.Schema(
  {
    districtCode: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
    },
    geometry: {
      type: geoBoundaryGeometrySchema,
      required: true,
    },
  },
  {
    collection: "district_boundaries",
  }
);

districtBoundarySchema.index({ districtCode: 1 }, { unique: true });

export const DistrictBoundary =
  mongoose.models.DistrictBoundary ??
  mongoose.model("DistrictBoundary", districtBoundarySchema);
