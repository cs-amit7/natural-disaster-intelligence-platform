import { AppError } from "../utils/AppError.js";

function isZodSchema(value) {
  return Boolean(value && typeof value.safeParse === "function");
}

function formatIssues(issues, location) {
  return issues.map((issue) => ({
    location,
    field: issue.path.join("."),
    message: issue.message,
  }));
}

export function validate(schema) {
  return function validationMiddleware(req, _res, next) {
    if (isZodSchema(schema)) {
      const result = schema.safeParse(req.body);
      if (!result.success) {
        return next(
          new AppError(
            400,
            "VALIDATION_ERROR",
            "Validation failed",
            formatIssues(result.error.issues, "body")
          )
        );
      }
      req.body = result.data;
      return next();
    }

    const targets = ["params", "query", "body"];
    const details = [];

    for (const target of targets) {
      const targetSchema = schema?.[target];
      if (!targetSchema) {
        continue;
      }

      const result = targetSchema.safeParse(req[target]);
      if (!result.success) {
        details.push(...formatIssues(result.error.issues, target));
      } else {
        req[target] = result.data;
      }
    }

    if (details.length > 0) {
      return next(
        new AppError(400, "VALIDATION_ERROR", "Validation failed", details)
      );
    }

    return next();
  };
}
