export function semesterName(value) {
  const text = String(value ?? "").trim();
  if (!text || text.toLowerCase() === "unspecified") return "Unspecified";
  const match = /^(spring|summer|fall|autumn|winter)[\s-]*(\d{2}|\d{4})$/i.exec(text);
  if (!match) return text;
  const season = match[1].toLowerCase() === "autumn" ? "fall" : match[1].toLowerCase();
  const year = match[2].length === 2 ? 2000 + Number(match[2]) : Number(match[2]);
  return season[0].toUpperCase() + season.slice(1) + " " + year;
}

export function semesterOrder(value) {
  const match = /^(Spring|Summer|Fall|Winter) (\d{4})$/.exec(semesterName(value));
  if (!match) return null;
  return Number(match[2]) * 4 + ["Spring", "Summer", "Fall", "Winter"].indexOf(match[1]);
}

export function compareSemesters(a, b) {
  const x = semesterOrder(a), y = semesterOrder(b);
  if (x === null || y === null) return x === y ? a.localeCompare(b) : x === null ? 1 : -1;
  return x - y;
}
