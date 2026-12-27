const { requireCondition, text } = require("../validators/input");
const { authorize } = require("../middleware/authorize");
const { audit } = require("../activity");
const { createHash, randomUUID } = require("node:crypto");
const store = require("../repositories/payments");

async function reviewPayment(connection, command) {
  authorize(command.user, "Admin");
  const id = text(command.params.paymentId, 40, "payment ID");
  const note = text(command.body?.note, 1500, "review note");
  const status = command.body?.status;
  requireCondition(["Verified", "Rejected"].includes(status), "Enter a valid payment status.");
  const result = await store.reviewPayment(connection, [status, note, command.user.name, id]);
  requireCondition(result.affectedRows === 1, "Only pending payments can be reviewed.", 409);
  await audit(connection, command.user, {
    action: `Payment ${status.toLowerCase()}`, type: "Payment", id,
    previousValue: "Pending", newValue: status, note,
  });
}

function amount(value) {
  requireCondition(["string", "number"].includes(typeof value) && /^\d{1,10}(?:\.\d{1,2})?$/.test(String(value)), "Enter a valid payment amount.");
  return Number(value).toFixed(2);
}

function paymentDate(date) {
  const parsed = new Date(`${date}T00:00:00Z`);
  requireCondition(typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    !Number.isNaN(+parsed) && parsed.toISOString().slice(0, 10) === date && date >= "1000-01-01",
    "Choose a valid payment date.");
  return date;
}

async function submitPayment(connection, command) {
  requireCondition(command.user.role === "Student", "Permission denied.", 403);
  const body = command.body || {};
  requireCondition(Object.keys(body).every(field => ["date", "amount", "reference"].includes(field)),
    "Provide only the payment amount, date and transaction reference.");
  const date = paymentDate(body.date);
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Dhaka" }).format(new Date());
  requireCondition(date <= today, "Payment date cannot be in the future.");
  const total = amount(body.amount);
  requireCondition(Number(total) > 0, "Payment amount must be greater than zero.");
  const reference = text(body.reference, 100, "transaction reference");
  requireCondition(/^[A-Za-z0-9][A-Za-z0-9 ./_-]*$/.test(reference), "Enter a valid transaction reference.");
  // The reference-derived ID makes concurrent claims for the same reference collide on the existing primary key.
  const id = createHash("sha256").update(reference.toUpperCase()).digest("hex").slice(0, 40);
  const [duplicate] = await store.paymentReference(connection, [reference]);
  requireCondition(!duplicate, "This transaction reference has already been submitted.", 409);
  await store.submitPayment(connection, [id, command.user.id, total, date, reference]);
  await audit(connection, command.user, { action: "Student payment submitted", type: "Payment", id, newValue: "Pending" });
  return { paymentId: id };
}

async function createPayroll(connection, command) {
  authorize(command.user, "Admin");
  const { facultyId, month, type, basic, allowance, deduction, method } = command.body || {};
  const [faculty] = await store.lockFaculty(connection, [text(facultyId, 20, "faculty ID")]);
  requireCondition(faculty, "Faculty not found.", 404);
  requireCondition(typeof month === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(month), "Choose a valid payment month.");
  requireCondition(["Salary", "Honorarium"].includes(type), "Choose a valid payment type.");
  const amounts = [amount(basic), amount(allowance), amount(deduction)];
  requireCondition(Number(amounts[0]) > 0, "Basic pay must be greater than zero.");
  requireCondition(Math.round(amounts[0] * 100) + Math.round(amounts[1] * 100) >= Math.round(amounts[2] * 100),
    "Deduction cannot exceed the gross amount.");
  const paymentMethod = text(method ?? "", 60, "payment method", true) || null;
  const [duplicate] = await store.duplicatePayroll(connection, [faculty.faculty_id, month, type, ...amounts, paymentMethod]);
  requireCondition(!duplicate, "A matching faculty payment already exists.", 409);
  const id = randomUUID();
  await store.createPayroll(connection, [id, faculty.faculty_id, month, type, ...amounts, paymentMethod]);
  await audit(connection, command.user, { action: "Faculty payment created", type: "Faculty Payment", id,
    newValue: { facultyId, month, type, status: "Pending" } });
  return { paymentId: id };
}

async function payFaculty(connection, command) {
  authorize(command.user, "Admin");
  const id = text(command.params.paymentId, 40, "payment ID");
  const { date, reference } = command.body || {};
  paymentDate(date);
  const paymentReference = text(reference, 100, "transaction reference");
  const [payment] = await store.paymentFaculty(connection, [id]);
  requireCondition(payment, "Faculty payment not found.", 404);
  await store.lockFaculty(connection, [payment.faculty_id]);
  const [duplicate] = await store.duplicatePaymentReference(connection, [payment.faculty_id, paymentReference, id]);
  requireCondition(!duplicate, "That transaction reference has already been recorded for this faculty member.", 409);
  const updated = await store.payFaculty(connection, [date, paymentReference, id]);
  requireCondition(updated.affectedRows === 1, "Only pending faculty payments can be marked paid.", 409);
  await audit(connection, command.user, { action: "Faculty payment marked paid", type: "Faculty Payment", id,
    previousValue: "Pending", newValue: "Paid" });
}

module.exports = { reviewPayment, submitPayment, createPayroll, payFaculty };
