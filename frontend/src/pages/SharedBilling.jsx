import { usePortal } from "../context/usePortal.js";

const money = value =>
  `BDT ${Number(value).toLocaleString("en-BD")}`;

export default function SharedBilling({ studentId }) {
  const { data } = usePortal();

  const student = data.students.find(s => s.id === studentId);

  const payments = data.studentPayments.filter(
    p => p.studentId === studentId
  );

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
                  <td className="p-3">{p.status}</td>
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

      <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
        Demo payment records only. Tuition invoices and outstanding
        balances are not calculated by this shared store yet.
      </p>
    </div>
  );
}
