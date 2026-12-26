// Building labels use the university's published campus facts.
// The arrangement in the popup is schematic, not measured architecture.
export const campusBuildings = [
  { id: "NAC", name: "North Academic Building", floors: 10, color: "#147d9b" },
  { id: "SAC", name: "South Academic Building", floors: 10, color: "#087b69" },
  { id: "ADMIN", name: "Administrative Building", floors: 7, color: "#78619b" },
  { id: "LIB", name: "Library Building", floors: 6, color: "#a86b24" },
];

export const normalizeRoom = value => String(value ?? "").normalize("NFKC").toUpperCase().replace(/[\s-]+/g,"");

function buildingCode(value) {
  const key = normalizeRoom(value);
  const aliases = {
    NAC: "NAC", NORTHACADEMIC: "NAC", NORTHACADEMICBUILDING: "NAC",
    SAC: "SAC", SOUTHACADEMIC: "SAC", SOUTHACADEMICBUILDING: "SAC",
    ADMIN: "ADMIN", ADM: "ADMIN", ADMINISTRATION: "ADMIN", ADMINBUILDING: "ADMIN", ADMINISTRATIVEBUILDING: "ADMIN",
    LIB: "LIB", LIBRARY: "LIB", LIBRARYBUILDING: "LIB",
  };
  return Object.hasOwn(aliases,key) ? aliases[key] : "";
}

function normalizeFloor(value) {
  const text = String(value ?? "").trim();
  if (/^(ground(?:\s*floor)?|g|0)$/i.test(text)) return "Ground";
  return text.replace(/^(?:level|floor)\s*/i,"").replace(/(?:st|nd|rd|th)?\s+floor$/i,"");
}

export function resolveRoom(section) {
  const meta = section.classroom || {};
  const code = normalizeRoom(section.room);
  const prefix = /^(NAC|SAC|ADMIN|LIB)(?=\d)/.exec(code)?.[1] || "";
  const entered = String(meta.building ?? "").trim();
  const building = entered ? buildingCode(entered) : prefix;
  const known = campusBuildings.find(item => item.id === building);
  const enteredFloor = normalizeFloor(meta.floor);
  // NAC1011 is explicitly identified as Ground Floor on NSU's Student Affairs page.
  const officialFloor = code === "NAC1011" && building === "NAC" ? "Ground" : "";
  // The first digit of a 3-digit room code is only a possible level, not a surveyed fact.
  // Four-digit codes are ambiguous and intentionally not automatically decoded.
  const guessed = /^(?:NAC|SAC|ADMIN|LIB)([1-9])\d{2}[A-Z]?$/.exec(code)?.[1];
  const inferred = prefix === building && known && Number(guessed) <= known.floors ? guessed : "";
  return {
    building, buildingName: known?.name || entered || "Building not recorded",
    floor: enteredFloor || officialFloor || inferred || "",
    floorEvidence: enteredFloor ? "Portal-verified" : officialFloor ? "NSU published" : inferred ? "Estimated from room code" : "Not recorded",
    buildingEvidence: entered ? "Portal-verified" : prefix ? "From room code" : "Not recorded",
  };
}

export const displayFloor = floor => floor ? floor === "Ground" ? "Ground floor" : "Level "+floor : "Floor not recorded";

// Optional: only populate with an authorized, verified plan image and surveyed room markers.
// Add the image under frontend/public/campus-maps/ and use a relative URL beginning /campus-maps/.
// Entry shape: { "NAC:3": { verified:true, image:"/campus-maps/nac-level-3.png",
//   source:"Authorized campus floor plan", rooms: { "NAC305": { x:percent, y:percent } } } }
// No actual indoor positions were provided, so no markers have been invented.
export const roomFloorPlans = {};

export function getVerifiedRoomPlan(section, location, plans = roomFloorPlans) {
  if (!location.building || !location.floor) return null;
  const plan = plans[location.building+":"+location.floor];
  const marker = plan?.rooms?.[normalizeRoom(section.room)];
  if (plan?.verified !== true || typeof plan.image !== "string" ||
      !plan.image.startsWith("/campus-maps/") || !marker ||
      typeof plan.source !== "string" || !plan.source.trim() ||
      ![marker.x,marker.y].every(value=>typeof value==="number" && Number.isFinite(value) && value>=0 && value<=100)) return null;
  return { image:plan.image, source:plan.source, x:marker.x, y:marker.y };
}
