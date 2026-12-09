import mongoose from "mongoose";
import { geoPointSchema } from "./geoPoint.js";

const shelterSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
    },
    location: {
      type: geoPointSchema,
      required: true,
    },
    capacity: {
      type: Number,
      required: true,
      min: 1,
    },
    occupancy: {
      type: Number,
      default: 0,
      min: 0,
    },
    contact: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
    },
    facilities: {
      type: [String],
      default: [],
    },
    regionId: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
    },
    active: {
      type: Boolean,
      default: true,
    },
  },
  {
    collection: "shelters",
  }
);

shelterSchema.index({ location: "2dsphere" });

export const Shelter =
  mongoose.models.Shelter ?? mongoose.model("Shelter", shelterSchema);
