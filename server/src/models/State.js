import mongoose from "mongoose";
import { STATE_TYPES } from "./constants.js";

const stateSchema = new mongoose.Schema(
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
    type: {
      type: String,
      enum: STATE_TYPES,
      required: true,
    },
    census2011Code: {
      type: String,
      trim: true,
      default: "",
    },
  },
  {
    collection: "states",
  }
);

stateSchema.index({ code: 1 }, { unique: true });

export const State =
  mongoose.models.State ?? mongoose.model("State", stateSchema);
