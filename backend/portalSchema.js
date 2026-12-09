async function portalSchema(connection) {
  const [rows] = await connection.query(`
    SELECT COLUMN_NAME AS feature
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND (
      (TABLE_NAME = 'enrollments' AND COLUMN_NAME = 'dropped_at') OR
      (TABLE_NAME = 'sections' AND COLUMN_NAME = 'semester')
    )
    UNION ALL
    SELECT TABLE_NAME AS feature
    FROM information_schema.TABLES
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN ('advisor_rules', 'student_invoices')
  `);
  const available = new Set(rows.map(row => row.feature));
  return {
    enrollmentDrops: available.has("dropped_at"),
    sectionTerms: available.has("semester"),
    advisorRules: available.has("advisor_rules"),
    invoices: available.has("student_invoices"),
  };
}

module.exports = { portalSchema };
