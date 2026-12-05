export function createAuditEntry({
  actorId,
  actorName,
  actorRole,
  action,
  targetType,
  targetId,
  previousValue = null,
  newValue = null,
  note = "",
}) {
  if (!actorId || !actorRole || !action || !targetType || !targetId) {
    throw new Error("Missing required audit information.");
  }

  return {
    id: crypto.randomUUID(),
    actorId,
    actorName: actorName || actorId,
    actorRole,
    action,
    targetType,
    targetId,
    previousValue: structuredClone(previousValue),
    newValue: structuredClone(newValue),
    note,
    timestamp: new Date().toISOString(),
  };
}

export function appendAuditEntry(history, details) {
  const entry = createAuditEntry(details);

  return [entry, ...history];
}

export function filterAuditHistory(history, filters = {}) {
  return history.filter((entry) => {
    if (filters.actorId && entry.actorId !== filters.actorId) {
      return false;
    }

    if (filters.actorRole && entry.actorRole !== filters.actorRole) {
      return false;
    }

    if (filters.action && entry.action !== filters.action) {
      return false;
    }

    if (filters.targetType && entry.targetType !== filters.targetType) {
      return false;
    }

    if (filters.targetId && entry.targetId !== filters.targetId) {
      return false;
    }

    return true;
  });
}