import { useState } from "react";
import { usePortal } from "../context/usePortal.js";

export default function CentralActivityHistory() {
  const { data, can } = usePortal();

  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("All");

  if (!can("admin.activityHistory")) {
    return <p>Permission denied.</p>;
  }

  const history = data.activityHistory.filter(item => {
    const role = item.actorRole || item.source || "Unknown";

    const text = [
      item.actorName,
      item.author,
      item.action,
      item.kind,
      item.targetId,
      item.note,
    ].join(" ").toLowerCase();

    return (
      (roleFilter === "All" || role === roleFilter) &&
      text.includes(query.toLowerCase())
    );
  });

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-gradient-to-r from-slate-950 to-cyan-900 p-7 text-white">
        <p className="text-sm text-cyan-300">ADMINISTRATION</p>
        <h2 className="mt-2 text-3xl font-bold">
          Central Activity History
        </h2>
        <p className="mt-2 text-sm">
          Monitor Student, Faculty and Admin operations.
        </p>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {["Admin", "Faculty", "Student"].map(role => (
          <article key={role}
            className="rounded-2xl border bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">{role} Actions</p>
            <h3 className="mt-2 text-3xl font-bold">
              {data.activityHistory.filter(
                h => (h.actorRole || h.source) === role
              ).length}
            </h3>
          </article>
        ))}
      </section>

      <section className="rounded-2xl border bg-white p-5 shadow-sm">
        <div className="mb-5 flex flex-wrap gap-3">
          <input
            className="rounded-xl border p-3"
            placeholder="Search activity"
            value={query}
            onChange={e => setQuery(e.target.value)}
          />

          <select
            className="rounded-xl border p-3"
            value={roleFilter}
            onChange={e => setRoleFilter(e.target.value)}
          >
            {["All", "Admin", "Faculty", "Student"].map(role => (
              <option key={role}>{role}</option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-100">
              <tr>
                {["Time", "Actor", "Role", "Action", "Target", "Details"]
                  .map(label => (
                    <th key={label} className="p-3">{label}</th>
                  ))}
              </tr>
            </thead>

            <tbody>
              {history.map(item => (
                <tr key={item.id} className="border-b align-top">
                  <td className="p-3">
                    {new Date(item.timestamp || item.at).toLocaleString()}
                  </td>
                  <td className="p-3">
                    {item.actorName || item.author}
                  </td>
                  <td className="p-3">
                    {item.actorRole || item.source}
                  </td>
                  <td className="p-3">
                    {item.action || item.kind}
                  </td>
                  <td className="p-3">
                    {item.targetId || item.section || "-"}
                  </td>
                  <td className="p-3">
                    <details>
                      <summary className="cursor-pointer text-cyan-700">
                        View changes
                      </summary>
                      <p className="mt-2">{item.note}</p>
                      <pre className="mt-2 max-w-xs overflow-auto rounded bg-slate-50 p-3 text-xs">
                        {JSON.stringify({
                          previous: item.previousValue,
                          current: item.newValue,
                          legacyChanges: item.changes,
                        }, null, 2)}
                      </pre>
                    </details>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {!history.length && (
          <p className="p-5 text-slate-500">
            No matching activity records.
          </p>
        )}
      </section>
    </div>
  );
}
