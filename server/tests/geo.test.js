import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Writable } from "node:stream";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { connectDb, disconnectDb } from "../src/config/db.js";
import { loadConfig } from "../src/config/env.js";
import { District, DistrictBoundary, State } from "../src/models/index.js";
import { runGeoSeed } from "../src/seed/geoSeed.js";
import {
  matchDistrictName,
  normalizeDistrictName,
} from "../src/services/geoService.js";
import { createLogger } from "../src/utils/logger.js";

const silentLogger = createLogger({ nodeEnv: "test", level: "silent" });

function createMemoryLogStream() {
  const entries = [];
  const destination = new Writable({
    write(chunk, _encoding, callback) {
      const lines = chunk.toString("utf8").split(/\r?\n/).filter(Boolean);
      for (const line of lines) {
        entries.push(JSON.parse(line));
      }
      callback();
    },
  });
  const logger = createLogger({
    nodeEnv: "test",
    level: "debug",
    destination,
  });
  return { logger, entries };
}

function buildTestConfig() {
  return loadConfig({
    NODE_ENV: "test",
    PORT: "5000",
    CLIENT_ORIGIN: "http://localhost:5173",
    MONGODB_URI: "mongodb://localhost:27017/ndip-test",
  });
}

describe("National district directory (models, geo seed, matcher, and /api/geo)", () => {
  let mongoServer;
  let app;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await connectDb(mongoServer.getUri(), { logger: silentLogger });
    await Promise.all([State.init(), District.init(), DistrictBoundary.init()]);
    app = createApp({ config: buildTestConfig(), logger: silentLogger });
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

  it("enforces schema validation and unique indexes on State, District, and DistrictBoundary", async () => {
    const state = await State.create({
      code: "35",
      name: "Andaman And Nicobar Islands",
      type: "ut",
      census2011Code: "35",
    });
    expect(state.type).toBe("ut");

    await expect(
      State.create({
        code: "35",
        name: "Duplicate",
        type: "ut",
      })
    ).rejects.toMatchObject({ code: 11000 });

    await expect(
      State.create({
        code: "99",
        name: "Bad Type",
        type: "province",
      })
    ).rejects.toThrow();

    const district = await District.create({
      code: "603",
      name: "Nicobars",
      aliases: ["Nicobar"],
      stateCode: "35",
      census2011Code: "638",
    });
    expect(district.coastal).toBe(false);
    expect(district.boundaryReady).toBe(false);

    await expect(
      District.create({
        code: "603",
        name: "Duplicate District",
        stateCode: "35",
      })
    ).rejects.toMatchObject({ code: 11000 });

    const boundary = await DistrictBoundary.create({
      districtCode: "603",
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [92.7, 7.0],
            [92.8, 7.0],
            [92.8, 7.1],
            [92.7, 7.0],
          ],
        ],
      },
    });
    expect(boundary.districtCode).toBe("603");

    await expect(
      DistrictBoundary.create({
        districtCode: "603",
        geometry: {
          type: "Polygon",
          coordinates: [[[92.7, 7.0]]],
        },
      })
    ).rejects.toMatchObject({ code: 11000 });
  });

  it("seeds real LGD CSVs without password env vars and is idempotent on re-run", async () => {
    const first = await runGeoSeed({ logger: silentLogger });
    expect(first.states.total).toBe(36);
    expect(first.states.inserted).toBe(36);
    expect(first.districts.total).toBe(790);
    expect(first.districts.inserted).toBe(790);
    expect(first.skippedRows).toEqual([]);
    expect(await State.countDocuments()).toBe(36);
    expect(await District.countDocuments()).toBe(790);
    expect(await DistrictBoundary.countDocuments()).toBe(0);

    const anState = await State.findOne({ code: "35" }).lean();
    expect(anState).toMatchObject({
      code: "35",
      name: "Andaman And Nicobar Islands",
      type: "ut",
      census2011Code: "35",
    });

    const upState = await State.findOne({ code: "9" }).lean();
    expect(upState).toMatchObject({
      code: "9",
      name: "Uttar Pradesh",
      type: "state",
      census2011Code: "9",
    });

    // Run seed a second time — counts stay identical with zero inserts/updates
    const second = await runGeoSeed({ logger: silentLogger });
    expect(second.states.inserted).toBe(0);
    expect(second.states.updated).toBe(0);
    expect(second.districts.inserted).toBe(0);
    expect(second.districts.updated).toBe(0);
    expect(await State.countDocuments()).toBe(36);
    expect(await District.countDocuments()).toBe(790);
  });

  it("handles BOM, title/footer rows, quoted fields, highest State Version, unexpected types, orphan districts, mismatch warnings, and aliases", async () => {
    const tempDir = mkdtempSync(join(tmpdir(), "ndip-geo-seed-"));
    try {
      const statesPath = join(tempDir, "states.csv");
      const districtsPath = join(tempDir, "districts.csv");
      const aliasesPath = join(tempDir, "aliases.csv");

      writeFileSync(
        statesPath,
        [
          "\uFEFFAll States Of India,,,,,,,",
          "S.No.,State Code,State Version,State Name (In English),State Name (In Local),Census 2001 Code,Census 2011 Code,State or UT",
          "1,9,1,Uttar Pradesh Old,LOCAL,9,9,S",
          "2,9,3,Uttar Pradesh,LOCAL,9,9,S",
          "3,35,1,Andaman And Nicobar Islands,LOCAL,35,35,U",
          "4,88,1,Bad Type State,LOCAL,88,88,X",
          "",
          "Total,,3,,,,,",
        ].join("\n"),
        "utf-8"
      );

      writeFileSync(
        districtsPath,
        [
          "\uFEFFAll Districts of India,,,,,,",
          "S.No.,State Code,State Name (In English),District Code,District Name(In English),Census 2001 Code,Census 2011 Code",
          '1,9,Uttar Pradesh,120,"Prayagraj, City",45,175',
          "2,35,A & N Islands,603,Nicobars,2,638",
          "3,999,Ghost State,9991,Orphan District,0,0",
          "Footer,Summary,Count,,,,",
        ].join("\n"),
        "utf-8"
      );

      writeFileSync(
        aliasesPath,
        [
          "districtCode,alias",
          "120,Allahabad",
          "120,Allahabad",
          "603,Nicobar",
        ].join("\n"),
        "utf-8"
      );

      const { logger, entries } = createMemoryLogStream();
      const summary = await runGeoSeed({
        statesPath,
        districtsPath,
        aliasesPath,
        logger,
      });

      expect(summary.states.total).toBe(2);
      expect(summary.districts.total).toBe(2);

      const up = await State.findOne({ code: "9" }).lean();
      expect(up.name).toBe("Uttar Pradesh");

      const prayagraj = await District.findOne({ code: "120" }).lean();
      expect(prayagraj.name).toBe("Prayagraj, City");
      expect(prayagraj.aliases).toEqual(["Allahabad"]);

      expect(summary.skippedRows).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            file: "states",
            code: "9",
            reason: "superseded_state_version",
          }),
          expect.objectContaining({
            file: "states",
            code: "88",
            reason: "unexpected_state_type:X",
          }),
          expect.objectContaining({
            file: "states",
            reason: "non_numeric_state_code",
          }),
          expect.objectContaining({
            file: "districts",
            code: "9991",
            reason: "orphan_state_code",
          }),
          expect.objectContaining({
            file: "districts",
            reason: "non_numeric_district_code",
          }),
        ])
      );

      expect(summary.warnings).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            file: "districts",
            code: "603",
            reason: "state_name_mismatch",
            expected: "Andaman And Nicobar Islands",
            actual: "A & N Islands",
          }),
        ])
      );

      expect(entries.some((e) => e.level === 40)).toBe(true);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it("TC-D01 & TC-D02: serves /api/geo endpoints with Cache-Control, filters by stateCode, handles invalid stateCode, and returns 404 BOUNDARY_UNAVAILABLE", async () => {
    await runGeoSeed({ logger: silentLogger });

    const statesRes = await request(app).get("/api/geo/states");
    expect(statesRes.status).toBe(200);
    expect(statesRes.headers["cache-control"]).toBe("public, max-age=86400");
    expect(statesRes.body.data).toHaveLength(36);
    expect(statesRes.body.data[0]).toEqual({
      code: expect.any(String),
      name: expect.any(String),
      type: expect.stringMatching(/^(state|ut)$/),
    });

    // TC-D01: filter by stateCode
    const distRes = await request(app).get("/api/geo/districts?stateCode=35");
    expect(distRes.status).toBe(200);
    expect(distRes.headers["cache-control"]).toBe("public, max-age=86400");
    expect(distRes.body.data).toHaveLength(3);
    expect(distRes.body.data.every((d) => d.stateCode === "35")).toBe(true);
    expect(distRes.body.data.map((d) => d.code).sort()).toEqual([
      "602",
      "603",
      "632",
    ]);

    // Unknown numeric stateCode returns empty list; malformed returns 400 VALIDATION_ERROR
    const emptyRes = await request(app).get(
      "/api/geo/districts?stateCode=9999"
    );
    expect(emptyRes.status).toBe(200);
    expect(emptyRes.body.data).toEqual([]);

    const invalidRes = await request(app).get(
      "/api/geo/districts?stateCode=INVALID"
    );
    expect(invalidRes.status).toBe(400);
    expect(invalidRes.body.error.code).toBe("VALIDATION_ERROR");

    // District detail
    const detailRes = await request(app).get("/api/geo/districts/603");
    expect(detailRes.status).toBe(200);
    expect(detailRes.headers["cache-control"]).toBe("public, max-age=86400");
    expect(detailRes.body.data).toMatchObject({
      code: "603",
      name: "Nicobars",
      stateCode: "35",
      census2011Code: "638",
      coastal: false,
      boundaryReady: false,
    });

    const missingDetailRes = await request(app).get("/api/geo/districts/99999");
    expect(missingDetailRes.status).toBe(404);
    expect(missingDetailRes.body.error.code).toBe("NOT_FOUND");

    // TC-D02: boundary unavailable when boundaryReady is false, 200 when present
    const boundaryRes = await request(app).get(
      "/api/geo/districts/603/boundary"
    );
    expect(boundaryRes.status).toBe(404);
    expect(boundaryRes.body).toEqual({
      error: {
        code: "BOUNDARY_UNAVAILABLE",
        message: 'Boundary unavailable for district "603"',
        details: [],
      },
    });

    await DistrictBoundary.create({
      districtCode: "603",
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [92.7, 7.0],
            [92.8, 7.0],
            [92.8, 7.1],
            [92.7, 7.0],
          ],
        ],
      },
    });
    await District.updateOne(
      { code: "603" },
      { $set: { boundaryReady: true } }
    );

    const readyBoundaryRes = await request(app).get(
      "/api/geo/districts/603/boundary"
    );
    expect(readyBoundaryRes.status).toBe(200);
    expect(readyBoundaryRes.headers["cache-control"]).toBe(
      "public, max-age=86400"
    );
    expect(readyBoundaryRes.body.data).toMatchObject({
      districtCode: "603",
      geometry: { type: "Polygon" },
    });

    // Summary reflects updated boundaryReady count and excludes hazardsActive
    const summaryRes = await request(app).get("/api/geo/summary");
    expect(summaryRes.status).toBe(200);
    expect(summaryRes.headers["cache-control"]).toBe("public, max-age=86400");
    expect(summaryRes.body.data).toEqual({
      states: 36,
      districts: 790,
      boundaryReady: 1,
    });
    expect(summaryRes.body.data.hazardsActive).toBeUndefined();
  });

  it("TC-D03: name matcher normalizes case, spacing, punctuation, brackets, and aliases, and logs unmatched names", async () => {
    await District.create([
      {
        code: "212",
        name: "Kaimur (Bhabua)",
        aliases: ["Bhabua"],
        stateCode: "10",
        census2011Code: "233",
      },
      {
        code: "747",
        name: "Dr. B.R. Ambedkar Konaseema",
        aliases: ["Konaseema"],
        stateCode: "28",
        census2011Code: "0",
      },
      {
        code: "120",
        name: "Prayagraj",
        aliases: ["Allahabad"],
        stateCode: "9",
        census2011Code: "175",
      },
    ]);

    expect(normalizeDistrictName("  Kaimur (Bhabua)  ")).toBe("kaimur");
    expect(normalizeDistrictName("Dr. B.R. Ambedkar-Konaseema")).toBe(
      "dr br ambedkar konaseema"
    );

    const { logger, entries } = createMemoryLogStream();

    expect(
      await matchDistrictName("  kaimur   (Old District) ", {
        stateCode: "10",
        logger,
      })
    ).toBe("212");

    expect(await matchDistrictName("Bhabua", { stateCode: "10", logger })).toBe(
      "212"
    );

    expect(
      await matchDistrictName("DR BR AMBEDKAR KONASEEMA", {
        stateCode: "28",
        logger,
      })
    ).toBe("747");

    expect(await matchDistrictName("allahabad", { logger })).toBe("120");

    // Wrong state scope returns null and logs warning
    expect(
      await matchDistrictName("Prayagraj", { stateCode: "10", logger })
    ).toBeNull();

    // Completely unknown district returns null and logs warning
    expect(
      await matchDistrictName("Atlantis District", { stateCode: "9", logger })
    ).toBeNull();

    const warnings = entries.filter((entry) => entry.level === 40);
    expect(warnings).toHaveLength(2);
    expect(warnings[0]).toMatchObject({
      rawName: "Prayagraj",
      stateCode: "10",
    });
    expect(warnings[1]).toMatchObject({
      rawName: "Atlantis District",
      normalizedName: "atlantis district",
      stateCode: "9",
    });
  });
});
