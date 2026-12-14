import { Router } from "express";
import {
  createGeoController,
  districtCodeSchema,
  listDistrictsSchema,
} from "../controllers/geoController.js";
import { validate } from "../middleware/validate.js";

export function createGeoRouter() {
  const router = Router();
  const controller = createGeoController();

  router.get("/states", controller.listStates);
  router.get(
    "/districts",
    validate(listDistrictsSchema),
    controller.listDistricts
  );
  router.get(
    "/districts/:code",
    validate(districtCodeSchema),
    controller.getDistrict
  );
  router.get(
    "/districts/:code/boundary",
    validate(districtCodeSchema),
    controller.getDistrictBoundary
  );
  router.get("/summary", controller.getSummary);

  return router;
}
