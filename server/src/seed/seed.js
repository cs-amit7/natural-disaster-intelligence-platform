import { readFileSync } from "node:fs";
import bcrypt from "bcryptjs";
import { Region } from "../models/Region.js";
import { Shelter } from "../models/Shelter.js";
import { User } from "../models/User.js";
import { logger as defaultLogger } from "../utils/logger.js";

const BCRYPT_ROUNDS = 10;

function readJsonSeed(relativePath) {
  const raw = readFileSync(new URL(relativePath, import.meta.url), "utf-8");
  return JSON.parse(raw);
}

export async function runSeed({
  adminPassword = process.env.SEED_ADMIN_PASSWORD,
  authorityPassword = process.env.SEED_AUTHORITY_PASSWORD,
  logger = defaultLogger,
} = {}) {
  if (!adminPassword || adminPassword.trim() === "") {
    throw new Error(
      "Missing required environment variable: SEED_ADMIN_PASSWORD"
    );
  }
  if (!authorityPassword || authorityPassword.trim() === "") {
    throw new Error(
      "Missing required environment variable: SEED_AUTHORITY_PASSWORD"
    );
  }

  const regionsData = readJsonSeed("../../seed/regions.json").regions;
  const sheltersData = readJsonSeed("../../seed/shelters.json").shelters;

  for (const region of regionsData) {
    await Region.findOneAndUpdate(
      { _id: region._id },
      { $set: region },
      { upsert: true, returnDocument: "after", runValidators: true }
    );
  }

  for (const shelter of sheltersData) {
    await Shelter.findOneAndUpdate(
      { name: shelter.name, regionId: shelter.regionId },
      { $set: shelter },
      { upsert: true, returnDocument: "after", runValidators: true }
    );
  }

  const regionIds = regionsData.map((r) => r._id);
  const [adminHash, authorityHash] = await Promise.all([
    bcrypt.hash(adminPassword, BCRYPT_ROUNDS),
    bcrypt.hash(authorityPassword, BCRYPT_ROUNDS),
  ]);

  const seedUsers = [
    {
      name: "NDIP Admin",
      email: "admin@ndip.local",
      passwordHash: adminHash,
      role: "admin",
      regionIds,
    },
    {
      name: "NDIP Authority",
      email: "authority@ndip.local",
      passwordHash: authorityHash,
      role: "authority",
      regionIds,
    },
  ];

  for (const user of seedUsers) {
    await User.findOneAndUpdate(
      { email: user.email },
      { $set: user },
      { upsert: true, returnDocument: "after", runValidators: true }
    );
  }

  const summary = {
    regions: regionsData.length,
    shelters: sheltersData.length,
    users: seedUsers.length,
  };

  logger.info(summary, "Database seed completed");
  return summary;
}
