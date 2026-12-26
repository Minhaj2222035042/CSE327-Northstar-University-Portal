const dayMap = {
  S: "sun",
  M: "mon",
  T: "tue",
  W: "wed",
  R: "thu",
  F: "fri",
  A: "sat",
};

export function parseScheduleDays(schedule) {
  const match = String(schedule ?? "")
    .trim()
    .toUpperCase()
    .match(/^([SMTWRFA]+)\s/);

  if (!match) return [];

  return [...new Set(
    [...match[1]].map(day => dayMap[day])
  )];
}