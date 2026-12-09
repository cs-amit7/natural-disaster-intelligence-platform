import { AppError } from "../utils/AppError.js";

function findDisallowedKey(value, location, prefix = "", issues = []) {
  if (value === null || typeof value !== "object") {
    return issues;
  }

  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      findDisallowedKey(item, location, `${prefix}[${index}]`, issues);
    });
    return issues;
  }

  for (const [key, nested] of Object.entries(value)) {
    const field = prefix ? `${prefix}.${key}` : key;
    if (key.startsWith("$") || key.includes(".")) {
      issues.push({
        location,
        field,
        message: "Disallowed operator or key character",
      });
    }
    findDisallowedKey(nested, location, field, issues);
  }

  return issues;
}

export function sanitizeMongo(req, _res, next) {
  const details = [
    ...findDisallowedKey(req.params, "params"),
    ...findDisallowedKey(req.query, "query"),
    ...findDisallowedKey(req.body, "body"),
  ];

  if (details.length > 0) {
    return next(
      new AppError(400, "VALIDATION_ERROR", "Validation failed", details)
    );
  }

  return next();
}
