function requireCondition(condition, message, status = 400) {
  if (!condition) throw Object.assign(new Error(message), { status });
}

function text(value, max, label, optional = false) {
  requireCondition(typeof value === "string" && value.trim().length <= max && (optional || value.trim()),
    `Enter a valid ${label}.`);
  return value.trim();
}

function checkEditMode(mode, current) {
  requireCondition(mode === undefined || ["create", "update"].includes(mode), "Choose a valid save operation.");
  requireCondition(mode !== "create" || !current, "That ID already exists. Select the record to edit it.", 409);
  requireCondition(mode !== "update" || current, "Record not found.", 404);
}

module.exports = { requireCondition, text, checkEditMode };
