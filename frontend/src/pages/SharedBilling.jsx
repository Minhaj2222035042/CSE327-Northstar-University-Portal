import { usePortal } from "../context/usePortal.js";
import { useState } from "react";

const money = value =>
  `BDT ${Number(value).toLocaleString("en-BD")}`;

export default function SharedBilling({ studentId }) {
  const { data, actor, commitChange } = usePortal();
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const student = data.students.find(s => s.id === studentId);

  const payments = data.studentPayments.filter(
    p => p.studentId === studentId
  );
  const invoices = data.studentInvoices.filter(invoice => invoice.studentId === studentId);
  const invoiceTotal = invoices.reduce((sum, invoice) => sum + invoice.amount, 0);
  const openBalance = invoices.filter(invoice => invoice.status === "Pending").reduce((sum, invoice) => sum + invoice.amount, 0);

  async function submitPayment(event) {
    event.preventDefault();
    const form = event.currentTarget;
    setPending(true);
    try {
      await commitChange("/students/me/payments", "POST", Object.fromEntries(new FormData(form)));
      form.reset();
      setFeedback({ message: "Payment submitted for Admin review." });
    } catch (error) {
      setFeedback({ message: error.message, error: true });
    } finally {
      setPending(false);
    }
  }

  const total = status => payments
    .filter(p => p.status === status)
    .reduce((sum, p) => sum + Number(p.amount), 0);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-gradient-to-r from-slate-950 to-cyan-900 p-7 text-white">
        <p className="text-sm text-cyan-300">STUDENT FINANCE</p>
        <h2 className="mt-2 text-3xl font-bold">Billing</h2>
        <p className="mt-2">{student?.name} - {studentId}</p>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {["Verified", "Pending", "Rejected"].map(status => (
          <div key={status}
            className="rounded-2xl border bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">{status}</p>
            <p className="mt-2 text-2xl font-bold">
              {money(total(status))}
            </p>
          </div>
        ))}
      </section>

      {actor.role === "Student" && actor.id === studentId && (
        <form className="rounded-2xl border bg-white p-5 shadow-sm" onSubmit={submitPayment}>
          <h3 className="text-xl font-bold">Submit a payment reference</h3>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <label className="grid gap-1 text-sm">Amount (BDT)
              <input name="amount" type="number" min="0.01" max="9999999999.99" step="0.01" required className="rounded-lg border p-2" />
            </label>
            <label className="grid gap-1 text-sm">Payment date
              <input name="date" type="date" required className="rounded-lg border p-2" />
            </label>
            <label className="grid gap-1 text-sm">Transaction reference
              <input name="reference" maxLength={100} required className="rounded-lg border p-2" />
            </label>
          </div>
          <button className="mt-4 rounded-lg bg-cyan-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
            disabled={pending}>{pending ? "Submitting…" : "Submit for review"}</button>
          {feedback && <p className="mt-3 text-sm" role={feedback.error ? "alert" : "status"}>{feedback.message}</p>}
        </form>
      )}

      <section className="rounded-2xl border bg-white p-5 shadow-sm">
        <h3 className="text-xl font-bold">Payment History</h3>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-100">
              <tr>
                {["Payment ID", "Date", "Amount", "Reference", "Status"]
                  .map(label => (
                    <th key={label} className="p-3">{label}</th>
                  ))}
              </tr>
            </thead>

            <tbody>
              {payments.map(p => (
                <tr key={p.id} className="border-b">
                  <td className="p-3">{p.id}</td>
                  <td className="p-3">{p.date}</td>
                  <td className="p-3">{money(p.amount)}</td>
                  <td className="p-3">{p.reference}</td>
                  <td className="p-3">
                    {p.status}
                    {p.reviewedBy && <p className="text-xs text-slate-500">{p.reviewedBy} · {p.reviewedAt?.slice(0, 10)}</p>}
                    {p.note && <p className="text-xs text-slate-500">{p.note}</p>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {!payments.length && (
          <p className="p-4 text-slate-500">
            No payment records available.
          </p>
        )}
      </section>

      {invoices.length > 0 && (
        <section className="rounded-2xl border bg-white p-5 shadow-sm">
          <h3 className="text-xl font-bold">Invoices</h3>
          <p className="mt-2 text-sm text-slate-600">Total invoiced: {money(invoiceTotal)}</p>
          <p className="mt-2 text-sm text-slate-600">Open invoice balance: {money(openBalance)}</p>
          <ul className="mt-4 divide-y">
            {invoices.map(invoice => (
              <li className="flex flex-wrap justify-between gap-2 py-3" key={invoice.id}>
                <span>{invoice.description} <span className="text-sm text-slate-500">({invoice.id})</span></span>
                <span>{money(invoice.amount)} · {invoice.status}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
