import mongoose from "mongoose";
import { geoPointSchema } from "./geoPoint.js";

const districtSchema = new mongoose.Schema(
  {
    code: {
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
    aliases: {
      type: [String],
      default: [],
    },
    stateCode: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
    },
    census2011Code: {
      type: String,
      trim: true,
      default: "",
    },
    centroid: {
      type: geoPointSchema,
      default: undefined,
    },
    coastal: {
      type: Boolean,
      default: false,
    },
    boundaryReady: {
      type: Boolean,
      default: false,
    },
  },
  {
    collection: "districts",
  }
);

districtSchema.index({ code: 1 }, { unique: true });
districtSchema.index({ stateCode: 1 });
districtSchema.index({ name: "text", aliases: "text" });

export const District =
  mongoose.models.District ?? mongoose.model("District", districtSchema);
