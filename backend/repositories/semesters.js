const { query } = require("./query");

function lastTerm(connection) {
  return query(connection, "SELECT * FROM academic_terms ORDER BY term_order DESC LIMIT 1 FOR UPDATE");
}

function bindUndatedSections(connection, values) {
  return query(connection, "UPDATE sections SET semester=? WHERE semester IS NULL AND is_active=1", values);
}

function completeTerms(connection) {
  return query(connection, "UPDATE academic_terms SET term_status='Completed' WHERE term_status='Current'");
}

function activateTerm(connection, values) {
  return query(connection, `INSERT INTO academic_terms(term_order,term_code,semester,start_date,end_date,term_status)
    VALUES (?,?,?,?,?,'Current')`, values);
}

module.exports = { lastTerm, bindUndatedSections, completeTerms, activateTerm };
