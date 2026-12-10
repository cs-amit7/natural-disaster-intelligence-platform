const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateLogin({ email, password }) {
  const errors = {};
  const trimmedEmail = (email || "").trim().toLowerCase();

  if (!trimmedEmail) {
    errors.email = "Email is required";
  } else if (!EMAIL_REGEX.test(trimmedEmail)) {
    errors.email = "Invalid email address";
  }

  if (!password) {
    errors.password = "Password is required";
  } else if (password.length < 8) {
    errors.password = "Password must be at least 8 characters";
  } else if (password.length > 128) {
    errors.password = "Password must be at most 128 characters";
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    values: { email: trimmedEmail, password },
  };
}

export function validateRegister({ name, email, password }) {
  const errors = {};
  const trimmedName = (name || "").trim();
  const trimmedEmail = (email || "").trim().toLowerCase();

  if (!trimmedName) {
    errors.name = "Name is required";
  } else if (trimmedName.length > 120) {
    errors.name = "Name must be at most 120 characters";
  }

  if (!trimmedEmail) {
    errors.email = "Email is required";
  } else if (!EMAIL_REGEX.test(trimmedEmail)) {
    errors.email = "Invalid email address";
  }

  if (!password) {
    errors.password = "Password is required";
  } else if (password.length < 8) {
    errors.password = "Password must be at least 8 characters";
  } else if (password.length > 128) {
    errors.password = "Password must be at most 128 characters";
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    values: { name: trimmedName, email: trimmedEmail, password },
  };
}
