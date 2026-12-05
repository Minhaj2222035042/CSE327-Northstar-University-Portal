export function saveSection(data, input) {
  const code = String(input.code || "").trim().toUpperCase();
  const title = String(input.title || "").trim();
  const section = String(input.section || "").trim();
  const capacity = Number(input.capacity);

  if (!code || !title || !section) {
    throw new Error("Course code, title and section are required.");
  }

  if (!Number.isInteger(capacity) || capacity <= 0) {
    throw new Error("Capacity must be a positive integer.");
  }

  const existing = data.sections.find(s => s.id === input.id);

  if (input.id && !existing) {
    throw new Error("Section not found.");
  }

  if (existing && (existing.code !== code || String(existing.section) !== section) &&
      (data.enrollments.some(e => e.sectionId === existing.id) || data.attendance.some(a => a.sectionId === existing.id) || data.draftGrades.some(g => g.sectionId === existing.id) || data.publishedGrades.some(g => g.sectionId === existing.id))) {
    throw new Error("Cannot change course identity with existing academic records or enrollments.");
  }
  const catalogCourse = data.courses.find(c => c.code === code);
  if (catalogCourse && catalogCourse.title !== title) throw new Error("Use the existing catalog title for this course code.");
  const enrolled = data.enrollments.filter(
    e => e.sectionId === input.id
  ).length;

  if (capacity < enrolled) {
    throw new Error("Capacity cannot be below current enrollment.");
  }

  if (data.sections.some(s =>
    s.id !== input.id &&
    s.code === code &&
    String(s.section) === section
  )) {
    throw new Error("Duplicate course section.");
  }

  const record = {
    ...existing,
    id: existing?.id || crypto.randomUUID(),
    code,
    title,
    section,
    capacity,
    credits: existing?.credits ?? catalogCourse?.credits ?? null,
    facultyId: existing?.facultyId || null,
    active: input.active ?? existing?.active ?? true,
  };

  const courses = data.courses.some(c => c.code === code)
    ? data.courses
    : [
        ...data.courses,
        { id: code, code, title, credits: null },
      ];

  return {
    ...data,
    courses,
    sections: existing
      ? data.sections.map(s => s.id === record.id ? record : s)
      : [...data.sections, record],
  };
}

export function assignFaculty(data, sectionId, facultyId) {
  if (!data.sections.some(s => s.id === sectionId)) {
    throw new Error("Section not found.");
  }

  if (facultyId && !data.faculty.some(f => f.id === facultyId)) {
    throw new Error("Faculty not found.");
  }

  return {
    ...data,
    sections: data.sections.map(s =>
      s.id === sectionId
        ? { ...s, facultyId: facultyId || null }
        : s
    ),
  };
}

export function reviewPayment(data, paymentId, status, note, actor) {
  const payment = data.studentPayments.find(p => p.id === paymentId);

  if (!payment) {
    throw new Error("Payment not found.");
  }

  if (payment.status !== "Pending") {
    throw new Error("Only pending payments can be reviewed.");
  }

  if (!["Verified", "Rejected"].includes(status)) {
    throw new Error("Invalid payment status.");
  }

  if (!String(note || "").trim()) {
    throw new Error("Review note is required.");
  }

  return {
    ...data,
    studentPayments: data.studentPayments.map(p =>
      p.id === paymentId
        ? {
            ...p,
            status,
            note: note.trim(),
            reviewedBy: actor.name,
            reviewedAt: new Date().toISOString(),
          }
        : p
    ),
  };
}
