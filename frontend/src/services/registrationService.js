export function registerCourse(data, studentId, sectionId) {
  const student = data.students.find(s => s.id === studentId);
  const section = data.sections.find(s => s.id === sectionId);

  if (!student) {
    throw new Error("Student not found.");
  }

  if (!section || section.active === false) {
    throw new Error("Section is unavailable.");
  }

  if (
    data.publishedGrades.some(g => g.sectionId === sectionId) ||
    data.draftGrades.some(g => g.sectionId === sectionId) ||
    data.attendance.some(a => a.sectionId === sectionId)
  ) {
    throw new Error("Registration is closed for this section.");
  }

  const enrolled = data.enrollments.filter(
    e => e.sectionId === sectionId
  );

  if (enrolled.some(e => e.studentId === studentId)) {
    throw new Error("Student is already enrolled.");
  }

  if (enrolled.length >= section.capacity) {
    throw new Error("Section is full.");
  }

  const duplicateCourse = data.enrollments.some(e =>
    e.studentId === studentId &&
    data.sections.some(s =>
      s.id === e.sectionId && s.code === section.code
    )
  );

  if (duplicateCourse) {
    throw new Error("Student is already enrolled in this course.");
  }

  return {
    ...data,
    enrollments: [
      ...data.enrollments,
      {
        id: `${sectionId}:${studentId}`,
        studentId,
        sectionId,
      },
    ],
  };
}

export function dropCourse(data, studentId, sectionId) {
  const enrolled = data.enrollments.some(e =>
    e.studentId === studentId && e.sectionId === sectionId
  );

  if (!enrolled) {
    throw new Error("Enrollment not found.");
  }

  const hasAcademicRecords =
    data.publishedGrades.some(g => g.sectionId === sectionId) ||
    data.draftGrades.some(g => g.sectionId === sectionId) ||
    data.attendance.some(a => a.sectionId === sectionId);

  if (hasAcademicRecords) {
    throw new Error("Course drop requires academic review.");
  }

  return {
    ...data,
    enrollments: data.enrollments.filter(e =>
      !(e.studentId === studentId && e.sectionId === sectionId)
    ),
  };
}

