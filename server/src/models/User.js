import mongoose from "mongoose";
import { USER_ROLES } from "./constants.js";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: [EMAIL_REGEX, "Invalid email format"],
    },
    passwordHash: {
      type: String,
      required: true,
      minlength: 1,
    },
    role: {
      type: String,
      enum: USER_ROLES,
      default: "citizen",
      required: true,
    },
    phone: {
      type: String,
      trim: true,
    },
    regionIds: {
      type: [String],
      default: [],
    },
    refreshTokenHash: {
      type: String,
      default: null,
      select: false,
    },
  },
  {
    collection: "users",
    timestamps: { createdAt: true, updatedAt: false },
    toJSON: {
      transform(_doc, ret) {
        delete ret.passwordHash;
        delete ret.refreshTokenHash;
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      transform(_doc, ret) {
        delete ret.passwordHash;
        delete ret.refreshTokenHash;
        delete ret.__v;
        return ret;
      },
    },
  }
);

export const User = mongoose.models.User ?? mongoose.model("User", userSchema);
