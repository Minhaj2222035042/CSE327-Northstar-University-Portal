export default function StatisticCard({ label, value, icon, caption }) {
  const Value = icon ? "h3" : "p";
  return <div className={"rounded-2xl border border-slate-200 bg-white shadow-sm " + (icon ? "p-6" : "p-5")}>
    {icon && <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-100 text-xl text-cyan-700">{icon}</div>}
    <p className="text-sm text-slate-500">{label}</p>
    <Value className={icon ? "mt-1 text-2xl font-bold" : "mt-2 text-3xl font-bold text-slate-900"}>{value}</Value>
    {caption && <p className="mt-2 text-xs text-cyan-700">{caption}</p>}
  </div>;
}
