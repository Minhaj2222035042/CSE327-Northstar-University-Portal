export const STORAGE_KEY = "northstar.portal.v2";

export function createEmptyStore() {
  return {
    version: 2,
    students: [],
    faculty: [],
    courses: [],
    sections: [],
    enrollments: [],
    attendance: [],
    draftGrades: [],
    publishedGrades: [],
    studentPayments: [],
    facultyPayments: [],
    activityHistory: [],
  };
}

export function loadPortalStore(storage = globalThis.localStorage) {
  const saved = storage.getItem(STORAGE_KEY);

  if (saved === null) {
    return createEmptyStore();
  }

  const data = JSON.parse(saved);

  if (!data || data.version !== 2) {
    throw new Error("Unsupported portal data version.");
  }

  return {
    ...createEmptyStore(),
    ...data,
  };
}

export function savePortalStore(
  data,
  storage = globalThis.localStorage
) {
  storage.setItem(STORAGE_KEY, JSON.stringify(data));
  return data;
}

export function getStudentById(data, studentId) {
  return data.students.find(
    (student) => student.id === studentId
  ) || null;
}

export function getFacultyById(data, facultyId) {
  return data.faculty.find(
    (faculty) => faculty.id === facultyId
  ) || null;
}

export function getStudentEnrollments(data, studentId) {
  return data.enrollments.filter(
    (enrollment) => enrollment.studentId === studentId
  );
}

export function getFacultySections(data, facultyId) {
  return data.sections.filter(
    (section) => section.facultyId === facultyId
  );
}

export function getSectionRoster(data, sectionId) {
  const studentIds = new Set(
    data.enrollments
      .filter((item) => item.sectionId === sectionId)
      .map((item) => item.studentId)
  );

  return data.students.filter(
    (student) => studentIds.has(student.id)
  );
}