import mongoose from "mongoose";

const ingestRunSchema = new mongoose.Schema(
  {
    startedAt: {
      type: Date,
      required: true,
    },
    finishedAt: {
      type: Date,
    },
    summary: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    failures: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
  },
  {
    collection: "ingest_runs",
  }
);

ingestRunSchema.index({ startedAt: -1 });

export const IngestRun =
  mongoose.models.IngestRun ?? mongoose.model("IngestRun", ingestRunSchema);
