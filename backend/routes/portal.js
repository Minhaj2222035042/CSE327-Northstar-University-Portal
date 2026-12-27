const router = require("express").Router();
const {requireSession} = require("../middleware/session");
const {mutation} = require("../controllers/mutation");
const portal = require("../controllers/portal");
const enrollment = require("../services/enrollment");
const attendance = require("../services/attendance");
const grades = require("../services/grades");
const corrections = require("../services/corrections");
const scheduling = require("../services/scheduling");
const payments = require("../services/payments");
const directory = require("../services/directory");
const courses = require("../services/courses");
const semesters = require("../services/semesters");

router.get("/sections", requireSession, portal.listSections);
router.get("/portal", requireSession, portal.snapshot);
router.put("/admin/classrooms", requireSession, portal.saveRoom);
router.post("/student/views", requireSession, portal.recordView);
for (const kind of ["attendance", "result"]) {
  router.get("/student/" + kind + "-summary", requireSession, portal.studentSummary(kind));
}

router.post("/registrations", requireSession, mutation(enrollment.register));
router.patch("/registrations/:sectionId/drop", requireSession, mutation(enrollment.drop));
router.put("/sections/:sectionId/plan", requireSession, mutation(attendance.updatePlan));
router.put("/sections/:sectionId/attendance", requireSession, mutation(attendance.recordAttendance));
router.put("/sections/:sectionId/grades", requireSession, mutation(grades.saveGrades));
router.post("/admin/sections/:sectionId/corrections", requireSession, mutation(corrections.correctRecord));
router.post("/admin/sections", requireSession, mutation(scheduling.saveSection));
router.patch("/admin/sections/:sectionId", requireSession, mutation(scheduling.changeSection));
router.patch("/admin/student-payments/:paymentId", requireSession, mutation(payments.reviewPayment));
router.post("/students/me/payments", requireSession, mutation(payments.submitPayment));
router.post("/admin/faculty-payments", requireSession, mutation(payments.createPayroll));
router.patch("/admin/faculty-payments/:paymentId", requireSession, mutation(payments.payFaculty));
router.patch("/profiles/me", requireSession, mutation(directory.updateContact));
router.put("/admin/directory/:directory/:id", requireSession, mutation(directory.saveProfile));
router.patch("/admin/directory/:directory/:id/account", requireSession, mutation(directory.changeStatus));
router.put("/admin/courses/:code", requireSession, mutation(courses.saveCourse));
router.patch("/admin/courses/:code/availability", requireSession, mutation(courses.changeAvailability));
router.post("/admin/semesters", requireSession, mutation(semesters.createSemester));
router.use("/admin", require("../adminReads"));

module.exports = router;
