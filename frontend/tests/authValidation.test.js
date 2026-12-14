import { test } from "vitest";
import assert from "node:assert/strict";

import {
  validateAuthenticatedUser,
} from "../src/services/authValidation.js";

for (const role of ["Student", "Faculty", "Admin"]) {
  test(`accepts authenticated ${role}`, () => {
    const user = {
      id: "USER001",
      name: "Test User",
      role,
    };

    assert.deepEqual(
      validateAuthenticatedUser(user),
      user
    );
  });
}

test("rejects missing user", () => {
  assert.throws(() => validateAuthenticatedUser(null));
});

test("rejects invalid role", () => {
  assert.throws(() =>
    validateAuthenticatedUser({
      id: "USER001",
      role: "Unknown",
    })
  );
});

test("rejects empty user ID", () => {
  assert.throws(() =>
    validateAuthenticatedUser({
      id: "",
      role: "Student",
    })
  );
});

test("rejects whitespace-only user ID", () => {
  assert.throws(() =>
    validateAuthenticatedUser({
      id: "   ",
      role: "Faculty",
    })
  );
});

test("uses ID when name is missing", () => {
  assert.deepEqual(
    validateAuthenticatedUser({
      id: "USER001",
      role: "Admin",
    }),
    {
      id: "USER001",
      name: "USER001",
      role: "Admin",
    }
  );
});
