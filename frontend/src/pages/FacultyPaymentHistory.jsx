import { useState } from 'react';

// Fictional read-only payroll records. Replace with an authorized faculty API.
const demoPayments = [
  { id: 'SAL-202611', month: '2026-11', type: 'Salary', basic: 60000, allowance: 10000, deduction: 2500, date: '', method: 'Bank transfer', reference: '', status: 'Pending' },
  { id: 'HON-202610', month: '2026-10', type: 'Honorarium', basic: 8000, allowance: 0, deduction: 0, date: '2026-11-05', method: 'Bank transfer', reference: 'DEMO-HON-1001', status: 'Paid' },
  { id: 'SAL-202610', month: '2026-10', type: 'Salary', basic: 60000, allowance: 10000, deduction: 2500, date: '2026-10-29', method: 'Bank transfer', reference: 'DEMO-SAL-1001', status: 'Paid' },
  { id: 'SAL-202609', month: '2026-09', type: 'Salary', basic: 60000, allowance: 10000, deduction: 2500, date: '2026-09-30', method: 'Bank transfer', reference: 'DEMO-SAL-0901', status: 'Paid' },
];
const net = p => p.basic + p.allowance - p.deduction;
const money = n => `BDT ${n.toLocaleString('en-BD')}`;
const monthLabel = value => new Date(`${value}-01T12:00:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
const dateLabel = value => value ? new Date(`${value}T12:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Not paid yet';
const panel = 'rounded-2xl border border-slate-200 bg-white p-5 shadow-sm';

export default function FacultyPaymentHistory({ payments = demoPayments, facultyName = "Demo Faculty" }) {
  const [month, setMonth] = useState('All');
  const [status, setStatus] = useState('All');
  const filtered = payments.filter(p => (month === 'All' || p.month === month) && (status === 'All' || p.status === status));
  const paid = payments.filter(p => p.status === 'Paid');
  const latest = [...paid].sort((a,b) => b.date.localeCompare(a.date))[0];
  return <div className="space-y-6">
    <section className="rounded-2xl bg-gradient-to-r from-slate-950 to-cyan-900 p-7 text-white">
      <p className="text-sm text-cyan-300">FACULTY FINANCE · {facultyName.toUpperCase()}</p>
      <h2 className="mt-2 text-3xl font-bold">Payment History</h2>
      <p className="mt-3 text-sm text-slate-300">Review salary, honorarium and payment breakdowns.</p>
    </section>
    <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Fictional demonstration records, not actual salary or bank transactions. This page is read-only; payroll API and secure faculty access are not connected.</p>
    <section className="grid gap-4 sm:grid-cols-3">
      {[['Total paid', money(paid.reduce((sum,p) => sum + net(p),0))], ['Pending amount', money(payments.filter(p => p.status === 'Pending').reduce((sum,p) => sum + net(p),0))], ['Last payment', latest ? money(net(latest)) : 'No payments']].map(([label,value]) => <div key={label} className={panel}><p className="text-sm text-slate-500">{label}</p><p className="mt-2 text-2xl font-bold text-slate-900">{value}</p><p className="mt-2 text-xs text-slate-500">{label === 'Last payment' ? dateLabel(latest?.date) : 'Across all demo records'}</p></div>)}
    </section>
    <section className={panel}>
      <div className="flex flex-wrap items-end gap-4">
        <label className="grid gap-2 text-sm font-medium">Pay month<select className="rounded-lg border border-slate-300 bg-white p-2" value={month} onChange={e => setMonth(e.target.value)}><option value="All">All months</option>{[...new Set(payments.map(p => p.month))].map(m => <option key={m} value={m}>{monthLabel(m)}</option>)}</select></label>
        <label className="grid gap-2 text-sm font-medium">Payment status<select className="rounded-lg border border-slate-300 bg-white p-2" value={status} onChange={e => setStatus(e.target.value)}><option value="All">All statuses</option><option>Paid</option><option>Pending</option></select></label>
        <button className="rounded-lg border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50" onClick={() => { setMonth('All'); setStatus('All'); }}>Clear filters</button>
      </div>
      <p role="status" className="mt-4 text-sm text-slate-500">{filtered.length} records · Filtered net total: {money(filtered.reduce((sum,p) => sum + net(p),0))}. Summary cards show all records.</p>
    </section>
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <h3 className="p-5 text-lg font-bold">Salary &amp; honorarium records</h3>
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Payment history table, scroll horizontally for more columns">
        <table className="w-full min-w-[1100px] text-left text-sm">
          <thead className="bg-slate-50 text-slate-600"><tr>{['Pay month / Type','Payment date','Basic / Honorarium','Allowance','Deduction','Net pay','Method','Reference','Status'].map(h => <th scope="col" key={h} className="px-4 py-4">{h}</th>)}</tr></thead>
          <tbody>{filtered.map(p => <tr key={p.id} className="border-t border-slate-100"><td className="px-4 py-4"><p className="font-semibold">{monthLabel(p.month)}</p><p className="mt-1 text-xs text-slate-500">{p.type} · {p.id}</p></td><td className="px-4 py-4">{dateLabel(p.date)}</td><td className="px-4 py-4 whitespace-nowrap">{money(p.basic)}</td><td className="px-4 py-4 whitespace-nowrap">{money(p.allowance)}</td><td className="px-4 py-4 whitespace-nowrap">{money(p.deduction)}</td><td className="px-4 py-4 font-semibold whitespace-nowrap">{money(net(p))}</td><td className="px-4 py-4">{p.method}{p.status === 'Pending' && <span className="block text-xs text-slate-500">Planned</span>}</td><td className="px-4 py-4">{p.reference || 'Not issued'}</td><td className="px-4 py-4"><span className={`rounded-full px-3 py-1 text-xs font-semibold ${p.status === 'Paid' ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'}`}>{p.status}</span></td></tr>)}</tbody>
        </table>
      </div>
      {!filtered.length && <p className="p-8 text-center text-slate-500">No payments match these filters. Try another month or clear filters.</p>}
      <p className="border-t border-slate-100 p-5 text-xs text-slate-500">Net pay = basic salary or honorarium + allowance − deduction. Pay month may differ from the actual payment date.</p>
    </section>
  </div>;
}
