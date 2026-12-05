export const ROLES = Object.freeze({
  STUDENT: "Student",
  FACULTY: "Faculty",
  ADMIN: "Admin",
});

export const STUDENT_PERMISSIONS = Object.freeze([
  "student.dashboard",
  "student.catalog",
  "student.registration",
  "student.dropCourse",
  "student.schedule",
  "student.attendance",
  "student.gradeSheet",
  "student.advisor",
  "student.billing",
]);

export const FACULTY_PERMISSIONS = Object.freeze([
  "faculty.dashboard",
  "faculty.assignedCourses",
  "faculty.roster",
  "faculty.recordAttendance",
  "faculty.editAttendance",
  "faculty.attendanceHistory",
  "faculty.gradeEntry",
  "faculty.gradePublication",
  "faculty.gradeHistory",
  "faculty.exportGrades",
  "faculty.paymentHistory",
]);

export const ADMIN_PERMISSIONS = Object.freeze([
  "admin.dashboard",
  "admin.manageSections",
  "admin.assignFaculty",
  "admin.verifyPayments",
  "admin.rejectPayments",
  "admin.activityHistory",
  "admin.selectStudent",
  "admin.selectFaculty",
]);

export const ROLE_PERMISSIONS = Object.freeze({
  [ROLES.STUDENT]: STUDENT_PERMISSIONS,

  [ROLES.FACULTY]: FACULTY_PERMISSIONS,

  [ROLES.ADMIN]: Object.freeze([
    ...STUDENT_PERMISSIONS,
    ...FACULTY_PERMISSIONS,
    ...ADMIN_PERMISSIONS,
  ]),
});

export function getPermissions(role) {
  return Object.hasOwn(ROLE_PERMISSIONS, role)
    ? ROLE_PERMISSIONS[role]
    : [];
}

export function hasPermission(role, permission) {
  return getPermissions(role).includes(permission);
}

export function hasAllPermissions(role, permissions) {
  return permissions.every((permission) =>
    hasPermission(role, permission)
  );
}

export function isAdmin(role) {
  return role === ROLES.ADMIN;
}