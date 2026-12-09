import { ROLES } from "./permissions.js";

export function validateAuthenticatedUser(user) {
  if (
    !user ||
    typeof user.id !== "string" ||
    !user.id.trim() ||
    !Object.values(ROLES).includes(user.role)
  ) {
    throw new Error("Invalid authenticated user.");
  }

  return {
    id: user.id.trim(),
    name: user.name || user.id,
    role: user.role,
  };
}
