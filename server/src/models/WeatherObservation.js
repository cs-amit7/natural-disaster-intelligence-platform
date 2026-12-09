import mongoose from "mongoose";

const weatherObservationSchema = new mongoose.Schema(
  {
    regionId: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
    },
    ts: {
      type: Date,
      required: true,
    },
    temp: {
      type: Number,
      required: true,
    },
    rain: {
      type: Number,
      required: true,
      min: 0,
    },
    humidity: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    wind: {
      type: Number,
      required: true,
      min: 0,
    },
    pressure: {
      type: Number,
      required: true,
    },
    riverDischarge: {
      type: Number,
      min: 0,
    },
    source: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
    },
  },
  {
    collection: "weather_observations",
  }
);

weatherObservationSchema.index({ regionId: 1, ts: -1 });

export const WeatherObservation =
  mongoose.models.WeatherObservation ??
  mongoose.model("WeatherObservation", weatherObservationSchema);
