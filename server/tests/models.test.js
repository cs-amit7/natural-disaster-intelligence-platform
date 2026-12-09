import bcrypt from "bcryptjs";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { connectDb, disconnectDb } from "../src/config/db.js";
import {
  AuditLog,
  HazardRisk,
  IngestRun,
  Region,
  Report,
  Shelter,
  User,
  WeatherObservation,
} from "../src/models/index.js";
import { runSeed } from "../src/seed/seed.js";
import { createLogger } from "../src/utils/logger.js";

const silentLogger = createLogger({ nodeEnv: "test", level: "silent" });

describe("Mongoose models, indexes, DB connection, and seed", () => {
  let mongoServer;
  let mongoUri;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    mongoUri = mongoServer.getUri();
    await connectDb(mongoUri, { logger: silentLogger });
    await Promise.all([
      User.init(),
      Region.init(),
      Shelter.init(),
      Report.init(),
      HazardRisk.init(),
      WeatherObservation.init(),
      IngestRun.init(),
      AuditLog.init(),
    ]);
  }, 60_000);

  afterAll(async () => {
    await disconnectDb({ logger: silentLogger });
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  beforeEach(async () => {
    const collections = Object.values(mongoose.connection.collections);
    await Promise.all(
      collections.map((collection) => collection.deleteMany({}))
    );
  });

  it("rejects missing URI and redacts connection strings on connection failure", async () => {
    await expect(connectDb("", { logger: silentLogger })).rejects.toThrow(
      /MONGODB_URI is required/
    );

    const fakeUri = "mongodb://secretuser:secretpass@127.0.0.1:1/ndip";
    await expect(
      connectDb(fakeUri, { logger: silentLogger })
    ).rejects.toSatisfy((err) => !err.message.includes("secretpass"));
  });

  it("User validates good data, rejects bad role/email, and enforces unique email", async () => {
    const user = await User.create({
      name: "Asha Citizen",
      email: "Asha@Example.com",
      passwordHash: "hashed-pw",
      role: "citizen",
      regionIds: ["PLACEHOLDER-NORTH"],
    });
    expect(user.email).toBe("asha@example.com");
    expect(user.createdAt).toBeInstanceOf(Date);

    await expect(
      User.create({
        name: "Invalid Role",
        email: "bad@example.com",
        passwordHash: "hashed-pw",
        role: "superuser",
      })
    ).rejects.toThrow();

    await expect(
      User.create({
        name: "Invalid Email",
        email: "not-an-email",
        passwordHash: "hashed-pw",
      })
    ).rejects.toThrow();

    await expect(
      User.create({
        name: "Duplicate",
        email: "asha@example.com",
        passwordHash: "hashed-pw",
      })
    ).rejects.toMatchObject({ code: 11000 });
  });

  it("Region validates good data and rejects invalid type or coordinates", async () => {
    const region = await Region.create({
      _id: "REG-TEST-1",
      name: "Test District",
      type: "district",
      centroid: { type: "Point", coordinates: [77.2, 28.6] },
      bbox: [77.0, 28.4, 77.4, 28.8],
    });
    expect(region._id).toBe("REG-TEST-1");

    await expect(
      Region.create({
        _id: "REG-BAD-1",
        name: "Bad Type",
        type: "city",
        centroid: { type: "Point", coordinates: [77.2, 28.6] },
      })
    ).rejects.toThrow();

    await expect(
      Region.create({
        _id: "REG-BAD-2",
        name: "Bad Coords",
        type: "grid",
        centroid: { type: "Point", coordinates: [200, 28.6] },
      })
    ).rejects.toThrow();
  });

  it("Shelter validates good/bad data and supports 2dsphere $near queries", async () => {
    await expect(
      Shelter.create({
        name: "Invalid Shelter",
        location: { type: "Point", coordinates: [77.2, 95] },
        capacity: 100,
        contact: "112",
        regionId: "REG-TEST-1",
      })
    ).rejects.toThrow();

    await expect(
      Shelter.create({
        name: "Zero Capacity",
        location: { type: "Point", coordinates: [77.2, 28.6] },
        capacity: 0,
        contact: "112",
        regionId: "REG-TEST-1",
      })
    ).rejects.toThrow();

    await Shelter.create([
      {
        name: "Far Shelter",
        location: { type: "Point", coordinates: [77.5, 28.9] },
        capacity: 150,
        contact: "112",
        regionId: "REG-TEST-1",
      },
      {
        name: "Near Shelter",
        location: { type: "Point", coordinates: [77.21, 28.61] },
        capacity: 200,
        contact: "112",
        regionId: "REG-TEST-1",
      },
    ]);

    const nearby = await Shelter.find({
      location: {
        $near: {
          $geometry: { type: "Point", coordinates: [77.209, 28.6139] },
          $maxDistance: 100_000,
        },
      },
    });

    expect(nearby.map((s) => s.name)).toEqual(["Near Shelter", "Far Shelter"]);
  });

  it("Report validates enums, GeoJSON Point, and statusHistory", async () => {
    const reporter = await User.create({
      name: "Reporter",
      email: "reporter@example.com",
      passwordHash: "hashed",
    });

    const report = await Report.create({
      userId: reporter._id,
      type: "flood",
      description: "Water rising near bridge",
      priority: "sos",
      status: "pending",
      location: { type: "Point", coordinates: [77.22, 28.62] },
      statusHistory: [{ status: "pending", by: reporter._id, note: "Created" }],
    });

    expect(report.priority).toBe("sos");
    expect(report.status).toBe("pending");
    expect(report.createdAt).toBeInstanceOf(Date);

    await expect(
      Report.create({
        userId: reporter._id,
        type: "tsunami",
        description: "Invalid type",
        location: { type: "Point", coordinates: [77.22, 28.62] },
      })
    ).rejects.toThrow();

    await expect(
      Report.create({
        userId: reporter._id,
        type: "flood",
        description: "Invalid priority",
        priority: "urgent",
        location: { type: "Point", coordinates: [77.22, 28.62] },
      })
    ).rejects.toThrow();

    await expect(
      Report.create({
        userId: reporter._id,
        type: "flood",
        description: "Invalid GeoJSON",
        location: { type: "Polygon", coordinates: [77.22, 28.62] },
      })
    ).rejects.toThrow();
  });

  it("HazardRisk validates good/bad data and enforces unique (hazard, regionId)", async () => {
    const now = new Date();
    const validUntil = new Date(now.getTime() + 6 * 3600 * 1000);

    const risk = await HazardRisk.create({
      hazard: "flood",
      regionId: "PLACEHOLDER-NORTH",
      location: { type: "Point", coordinates: [77.21, 28.61] },
      level: "Medium",
      score: 0.47,
      method: "ml",
      source: ["open-meteo", "flood-model-v1"],
      computedAt: now,
      validUntil,
      explain: { rain_3d: 0.31 },
    });
    expect(risk.level).toBe("Medium");

    await expect(
      HazardRisk.create({
        hazard: "flood",
        regionId: "PLACEHOLDER-NORTH",
        location: { type: "Point", coordinates: [77.21, 28.61] },
        level: "Medium",
        score: 0.5,
        method: "ml",
        source: ["open-meteo"],
        computedAt: now,
        validUntil,
      })
    ).rejects.toMatchObject({ code: 11000 });

    await expect(
      HazardRisk.create({
        hazard: "heatwave",
        regionId: "PLACEHOLDER-NORTH",
        location: { type: "Point", coordinates: [77.21, 28.61] },
        level: "Extreme",
        score: 1.5,
        method: "ml",
        source: [],
        computedAt: now,
        validUntil,
      })
    ).rejects.toThrow();
  });

  it("WeatherObservation, IngestRun, and AuditLog validate good and reject bad data", async () => {
    const actor = await User.create({
      name: "Admin",
      email: "admin-test@example.com",
      passwordHash: "hashed",
      role: "admin",
    });

    const obs = await WeatherObservation.create({
      regionId: "PLACEHOLDER-NORTH",
      ts: new Date(),
      temp: 32.4,
      rain: 4.5,
      humidity: 76,
      wind: 12.1,
      pressure: 1008.5,
      source: "open-meteo",
    });
    expect(obs.temp).toBe(32.4);

    await expect(
      WeatherObservation.create({
        regionId: "PLACEHOLDER-NORTH",
        ts: new Date(),
        temp: 32.4,
        rain: -1,
        humidity: 120,
        wind: 10,
        pressure: 1008,
        source: "open-meteo",
      })
    ).rejects.toThrow();

    const run = await IngestRun.create({
      startedAt: new Date(),
      finishedAt: new Date(),
      summary: { processed: 3 },
      failures: [],
    });
    expect(run.summary.processed).toBe(3);

    await expect(IngestRun.create({})).rejects.toThrow();

    const audit = await AuditLog.create({
      actorId: actor._id,
      action: "USER_ROLE_UPDATED",
      target: "user:123",
      meta: { role: "authority" },
    });
    expect(audit.at).toBeInstanceOf(Date);

    await expect(
      AuditLog.create({ action: "MISSING_ACTOR", target: "user:123" })
    ).rejects.toThrow();
  });

  it("runSeed requires env passwords, hashes them with bcryptjs, and is idempotent", async () => {
    await expect(
      runSeed({
        adminPassword: "",
        authorityPassword: "pw",
        logger: silentLogger,
      })
    ).rejects.toThrow(/SEED_ADMIN_PASSWORD/);

    await expect(
      runSeed({
        adminPassword: "pw",
        authorityPassword: "",
        logger: silentLogger,
      })
    ).rejects.toThrow(/SEED_AUTHORITY_PASSWORD/);

    const adminPassword = "TestAdminPassword!123";
    const authorityPassword = "TestAuthorityPassword!123";

    await runSeed({
      adminPassword,
      authorityPassword,
      logger: silentLogger,
    });

    expect(await Region.countDocuments()).toBe(3);
    expect(await Shelter.countDocuments()).toBe(5);
    expect(await User.countDocuments()).toBe(2);

    const adminUser = await User.findOne({ email: "admin@ndip.local" });
    const authorityUser = await User.findOne({ email: "authority@ndip.local" });
    expect(adminUser?.role).toBe("admin");
    expect(authorityUser?.role).toBe("authority");
    expect(await bcrypt.compare(adminPassword, adminUser.passwordHash)).toBe(
      true
    );
    expect(
      await bcrypt.compare(authorityPassword, authorityUser.passwordHash)
    ).toBe(true);

    // Run seed a second time — counts must stay identical with no duplicates
    await runSeed({
      adminPassword,
      authorityPassword,
      logger: silentLogger,
    });

    expect(await Region.countDocuments()).toBe(3);
    expect(await Shelter.countDocuments()).toBe(5);
    expect(await User.countDocuments()).toBe(2);
  });
});
