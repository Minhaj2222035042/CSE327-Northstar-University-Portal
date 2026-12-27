export { gradePoints } from "../../../shared/grades.mjs";


export function localDate() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Dhaka" }).format(new Date());
}
