import mongoose from "mongoose";
import {
  REPORT_PRIORITIES,
  REPORT_STATUSES,
  REPORT_TYPES,
} from "./constants.js";
import { geoPointSchema } from "./geoPoint.js";

const statusHistoryEntrySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: REPORT_STATUSES,
      required: true,
    },
    by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    at: {
      type: Date,
      default: Date.now,
      required: true,
    },
    note: {
      type: String,
      trim: true,
    },
  },
  { _id: false }
);

const reportSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    type: {
      type: String,
      enum: REPORT_TYPES,
      required: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
    },
    priority: {
      type: String,
      enum: REPORT_PRIORITIES,
      default: "normal",
      required: true,
    },
    status: {
      type: String,
      enum: REPORT_STATUSES,
      default: "pending",
      required: true,
    },
    location: {
      type: geoPointSchema,
      required: true,
    },
    address: {
      type: String,
      trim: true,
    },
    imageUrl: {
      type: String,
      trim: true,
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    statusHistory: {
      type: [statusHistoryEntrySchema],
      default: [],
    },
  },
  {
    collection: "reports",
    timestamps: true,
  }
);

reportSchema.index({ location: "2dsphere" });
reportSchema.index({ status: 1, createdAt: -1 });
reportSchema.index({ createdAt: -1 });
reportSchema.index({ userId: 1 });

export const Report =
  mongoose.models.Report ?? mongoose.model("Report", reportSchema);
