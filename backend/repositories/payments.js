const { query } = require("./query");

function reviewPayment(connection, values) {
  return query(connection, `
    UPDATE student_payments SET payment_status = ?, review_note = ?, reviewed_by = ?, reviewed_at = UTC_TIMESTAMP()
    WHERE payment_id = ? AND payment_status = 'Pending'`, values);
}

function paymentReference(connection, values) {
  return query(connection, "SELECT 1 FROM student_payments WHERE transaction_reference = ? LIMIT 1", values);
}

function submitPayment(connection, values) {
  return query(connection, `
    INSERT INTO student_payments (payment_id, student_id, amount, payment_date, transaction_reference, payment_status)
    VALUES (?, ?, ?, ?, ?, 'Pending')`, values);
}

function lockFaculty(connection, values) {
  return query(connection, "SELECT faculty_id FROM faculty WHERE faculty_id = ? FOR UPDATE", values);
}

function duplicatePayroll(connection, values) {
  return query(connection, `SELECT 1 FROM faculty_payments
    WHERE faculty_id = ? AND payment_month = ? AND payment_type = ?
      AND (payment_type = 'Salary' OR (basic_amount = ? AND allowance = ? AND deduction = ? AND payment_method <=> ?))
    LIMIT 1`, values);
}

function createPayroll(connection, values) {
  return query(connection, `INSERT INTO faculty_payments (faculty_payment_id, faculty_id, payment_month, payment_type,
    basic_amount, allowance, deduction, payment_method, payment_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Pending')`, values);
}

function paymentFaculty(connection, values) {
  return query(connection, "SELECT faculty_id FROM faculty_payments WHERE faculty_payment_id = ?", values);
}

function duplicatePaymentReference(connection, values) {
  return query(connection, `SELECT 1 FROM faculty_payments WHERE faculty_id = ?
    AND transaction_reference = ? AND payment_status = 'Paid' AND faculty_payment_id <> ? LIMIT 1`, values);
}

function payFaculty(connection, values) {
  return query(connection, `UPDATE faculty_payments SET payment_status = 'Paid', payment_date = ?,
    transaction_reference = ? WHERE faculty_payment_id = ? AND payment_status = 'Pending'`, values);
}

module.exports = { reviewPayment, paymentReference, submitPayment, lockFaculty, duplicatePayroll, createPayroll, paymentFaculty, duplicatePaymentReference, payFaculty };
