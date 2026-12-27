async function portalSchema(connection) {
  const [rows] = await connection.query(`
    SELECT COLUMN_NAME AS feature
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND (
      (TABLE_NAME = 'published_grades' AND COLUMN_NAME IN ('reopen_reason','reopened_by')) OR
      (TABLE_NAME = 'draft_grades' AND COLUMN_NAME IN ('assessment','submitted_at')) OR
      (TABLE_NAME = 'enrollments' AND COLUMN_NAME = 'dropped_at') OR
      (TABLE_NAME = 'sections' AND COLUMN_NAME IN ('semester','planned_classes')) OR
      (TABLE_NAME = 'courses' AND COLUMN_NAME = 'is_active')
    )
    UNION ALL
    SELECT TABLE_NAME AS feature
    FROM information_schema.TABLES
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN ('academic_terms', 'advisor_rules', 'student_invoices')
  `);
  const available = new Set(rows.map(row => row.feature));
  return {
    corrections: ["reopen_reason","reopened_by","submitted_at"].every(key => available.has(key)),
    assessments: available.has("assessment"),
    terms: available.has("academic_terms"),
    enrollmentDrops: available.has("dropped_at"),
    courseAvailability: available.has("is_active"),
    sectionTerms: available.has("semester"),
    plans: available.has("planned_classes"),
    advisorRules: available.has("advisor_rules"),
    invoices: available.has("student_invoices"),
  };
}

async function currentTerm(connection, schema) {
  if (!schema.terms) return null;
  const [[term]] = await connection.query(
    "SELECT semester, start_date AS startDate, end_date AS endDate FROM academic_terms WHERE term_status='Current' ORDER BY term_order DESC LIMIT 1");
  return term || null;
}

module.exports = { portalSchema, currentTerm };
