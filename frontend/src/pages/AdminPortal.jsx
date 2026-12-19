import { RoomEditor } from "./Rooms";
import { useState } from "react";

import { usePortal } from "../context/usePortal.js";
import AdminRecords from "./AdminRecords.jsx";

const blank = {
  code: "",
  title: "",
  section: "",
  capacity: "30",
  schedule: "",
  room: "",
  semester: "",
};

const tabs = [
  "Dashboard",
  "Sections",
  "Faculty Assignment",
  "Payment Verification",
  "Students",
  "Faculty",
  "Courses",
  "Enrollments",
  "Faculty Payments",
];

const card =
  "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";

const input =
  "rounded-lg border border-slate-300 bg-white p-2 text-sm";

const button =
  "rounded-lg bg-cyan-600 px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-700 disabled:opacity-40";

const money = (value) =>
  `BDT ${value.toLocaleString("en-BD")}`;

export default function AdminPortal() {
  const [tab, setTab] = useState("Dashboard");

  const { data: shared, commitChange } = usePortal();
  const data = {
    sections: shared.sections.map(s => ({ ...s, active: s.active !== false,
      teacher: shared.faculty.find(f => f.id === s.facultyId)?.name || "" })),
    payments: shared.studentPayments,
    history: shared.activityHistory.map(h => ({ ...h, action: h.action || h.kind,
      author: h.actorName || h.author, at: h.timestamp || h.at })),
  };

  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState(null);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("All");
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const [review, setReview] = useState(null);
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);

  function fail(text) {
    setError(true);
    setMessage(text);
  }

  async function apply(path, method, payload) {
    if (pending) return false;
    setPending(true);
    try {
      await commitChange(path, method, payload);
      setError(false);
      setMessage("Saved to portal records.");
      return true;
    } catch (failure) {
      fail(failure.message);
      return false;
    } finally {
      setPending(false);
    }
  }

  async function saveSection(event) {
    event.preventDefault();
    if (await apply("/admin/sections", "POST", { ...form, id: editing || undefined })) {
      setEditing(null);
      setForm(blank);
    }
  }

  function assignTeacher(section, id) {
    if (!section.active) return fail("Restore this section before assigning faculty.");
    if (id === (section.facultyId || "")) return;
    void apply(`/admin/sections/${encodeURIComponent(section.id)}`, "PATCH", { facultyId: id || null });
  }

  function toggleSection(section) {
    if (section.active && !window.confirm("Archive this section? Existing enrollments are retained.")) return;
    void apply(`/admin/sections/${encodeURIComponent(section.id)}`, "PATCH", { active: !section.active });
  }

  async function confirmPayment() {
    if (!review) return;
    const { id, status } = review;
    if (await apply(`/admin/student-payments/${encodeURIComponent(id)}`, "PATCH", { status, note })) {
      setReview(null);
      setNote("");
    }
  }

  const search = query.trim().toLowerCase();

  const visibleSections = data.sections.filter((s) =>
    `${s.code} ${s.title} ${s.section} ${s.room || ""} ${s.classroom?.building || ""}`
      .toLowerCase()
      .includes(search)
  );

  const visiblePayments = data.payments.filter(
    (p) =>
      (status === "All" || p.status === status) &&
      `${p.student} ${p.studentId} ${p.reference}`
        .toLowerCase()
        .includes(search)
  );

  const pendingPayments = data.payments.filter(
    (p) => p.status === "Pending"
  );

  const verifiedAmount = data.payments
    .filter((p) => p.status === "Verified")
    .reduce((sum, p) => sum + p.amount, 0);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-gradient-to-r from-slate-950 to-cyan-900 p-7 text-white">
        <p className="text-sm text-cyan-300">
          ADMIN WORKSPACE
        </p>

        <h2 className="mt-2 text-3xl font-bold">{tab}</h2>

        <p className="mt-3 text-sm text-slate-300">
          Manage sections, faculty assignments and tuition payment reviews.
        </p>
      </section>

      <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        Saved changes appear in the corresponding Student and Faculty portals.
      </p>

      <nav
        aria-label="Admin pages"
        className="flex flex-wrap gap-2"
      >
        {tabs.map((name) => (
          <button
            key={name}
            type="button"
            aria-current={tab === name ? "page" : undefined}
            className={
              tab === name
                ? button
                : "rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm"
            }
            onClick={() => {
              setTab(name);
              setQuery("");
              setMessage("");
              setReview(null);
              setNote("");
            }}
          >
            {name}
          </button>
        ))}
      </nav>

      {message && (
        <p
          role={error ? "alert" : "status"}
          className={`rounded-xl p-4 text-sm ${
            error
              ? "bg-red-50 text-red-800"
              : "bg-green-50 text-green-800"
          }`}
        >
          {message}
        </p>
      )}

      {tab === "Dashboard" && (
        <>
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              ["Total students", shared.students.length],
              ["Total faculty", shared.faculty.length],
              ["Total courses", shared.courses.length],
              ["Total sections", shared.sections.length],
              ["Active enrollments", shared.enrollments.length],
              [
                "Active sections",
                data.sections.filter((s) => s.active).length,
              ],
              [
                "Unassigned active sections",
                data.sections.filter(
                  (s) => s.active && !s.teacher
                ).length,
              ],
              ["Pending payments", pendingPayments.length],
              ["Verified amount", money(verifiedAmount)],
            ].map(([label, value]) => (
              <div className={card} key={label}>
                <p className="text-sm text-slate-500">
                  {label}
                </p>
                <p className="mt-2 text-2xl font-bold">
                  {value}
                </p>
              </div>
            ))}
          </section>

          <section className={card}>
            <h3 className="text-lg font-bold">
              Recent system activity
            </h3>

            {!data.history.length && (
              <p className="mt-4 text-slate-500">
                No changes recorded yet.
              </p>
            )}

            {data.history.slice(0, 10).map((entry) => (
              <article
                key={entry.id}
                className="mt-4 border-t pt-3 text-sm"
              >
                <p>{entry.action}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {entry.author} ·{" "}
                  {new Date(entry.at).toLocaleString()}
                </p>
              </article>
            ))}
          </section>
        </>
      )}

      {tabs.indexOf(tab) >= 4 && <AdminRecords key={tab} tab={tab} apply={apply} pending={pending} />}

      {tab === "Sections" && (
        <form className={card} onSubmit={saveSection}>
          <h3 className="mb-4 text-lg font-bold">
            {editing ? "Edit section" : "Create section"}
          </h3>

          <div className="grid gap-4 sm:grid-cols-2">
            {[
              ["code", "Course code"],
              ["title", "Course title"],
              ["section", "Section"],
              ["capacity", "Capacity"],
              ["schedule", "Schedule"],
              ["room", "Room"],
              ["semester", "Semester"],
            ].map(([key, label]) => (
              <label
                key={key}
                className="grid gap-2 text-sm"
              >
                {label}
                <input
                  className={input}
                  required={["code", "title", "section", "capacity"].includes(key)}
                  type={key === "capacity" ? "number" : "text"}
                  min={key === "capacity" ? 1 : undefined}
                  step={key === "capacity" ? 1 : undefined}
                  value={form[key]}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      [key]: event.target.value,
                    })
                  }
                />
              </label>
            ))}
          </div>

          <div className="mt-4 flex gap-3">
            <button className={button} type="submit" disabled={pending}>
              Save section
            </button>

            {editing && (
              <button
                type="button"
                className={input}
                onClick={() => {
                  setEditing(null);
                  setForm(blank);
                }}
              >
                Cancel edit
              </button>
            )}
          </div>
        </form>
      )}

      {tab === "Sections" && <RoomEditor sections={data.sections} apply={apply} pending={pending} />}

      {tabs.indexOf(tab) > 0 && tabs.indexOf(tab) < 4 && (
        <label className={`${card} grid gap-2 text-sm`}>
          Search{" "}
          {tab === "Payment Verification"
            ? "student / reference"
            : "sections"}
          <input
            className={input}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Type to search..."
          />
        </label>
      )}

      {(tab === "Sections" ||
        tab === "Faculty Assignment") && (
        <section className="grid gap-4 md:grid-cols-2">
          {!visibleSections.length && (
            <p>No sections match your search.</p>
          )}

          {visibleSections.map((section) => (
            <article key={section.id} className={card}>
              <h3 className="font-bold">
                {section.code} · Section {section.section}
              </h3>

              <p className="mt-1">{section.title}</p>

              <p className="mt-3 text-sm text-slate-500">
                {section.enrolled}/{section.capacity} enrolled ·{" "}
                {section.active ? "Active" : "Archived"}
              </p>

              <p className="mt-2 text-sm">{section.schedule || "Schedule TBA"} · {section.room || "Room TBA"}</p>
              {tab === "Faculty Assignment" ? (
                <label className="mt-4 grid gap-2 text-sm">
                  Assigned faculty
                  <select
                    className={input}
                    value={section.facultyId || ""}
                    disabled={pending || !section.active}
                    onChange={(event) =>
                      assignTeacher(section, event.target.value)
                    }
                  >
                    <option value="">Unassigned</option>
                    {shared.faculty.map((teacher) => (
                      <option key={teacher.id} value={teacher.id}>
                        {teacher.name} ({teacher.id})
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    className={button}
                    onClick={() => {
                      setEditing(section.id);
                      setForm({
                        code: section.code,
                        title: section.title,
                        section: section.section,
                        capacity: String(section.capacity),
                        schedule: section.schedule || "",
                        room: section.room || "",
                        semester: section.semester || "",
                      });
                      setMessage("");
                    }}
                  >
                    Edit
                  </button>

                  <button
                    type="button"
                    className={input}
                    onClick={() => toggleSection(section)}
                  >
                    {section.active ? "Archive" : "Restore"}
                  </button>
                </div>
              )}
            </article>
          ))}
        </section>
      )}

      {tab === "Payment Verification" && (
        <section className={card}>
          <label className="flex items-center gap-3 text-sm">
            Status
            <select
              className={input}
              value={status}
              onChange={(event) => setStatus(event.target.value)}
            >
              {["All", "Pending", "Verified", "Rejected"].map(
                (value) => (
                  <option key={value}>{value}</option>
                )
              )}
            </select>
          </label>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-slate-50">
                <tr>
                  {[
                    "Student",
                    "Payment",
                    "Amount",
                    "Status",
                    "Review",
                  ].map((heading) => (
                    <th
                      scope="col"
                      key={heading}
                      className="p-3"
                    >
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {visiblePayments.map((payment) => (
                  <tr
                    key={payment.id}
                    className="border-t border-slate-100"
                  >
                    <td className="p-3">
                      {payment.student}
                      <br />
                      {payment.studentId}
                    </td>

                    <td className="p-3">
                      {payment.reference}
                      <br />
                      {payment.date}
                    </td>

                    <td className="p-3">
                      {money(payment.amount)}
                    </td>

                    <td className="p-3">
                      {payment.status}
                    </td>

                    <td className="p-3">
                      {payment.status === "Pending" ? (
                        <div className="flex gap-2">
                          {["Verified", "Rejected"].map(
                            (result) => (
                              <button
                                key={result}
                                type="button"
                                className={input}
                                onClick={() => {
                                  setReview({
                                    id: payment.id,
                                    status: result,
                                  });
                                  setNote("");
                                  setMessage("");
                                }}
                              >
                                {result === "Verified"
                                  ? "Verify"
                                  : "Reject"}
                              </button>
                            )
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-500">
                          {payment.note || "Reviewed"}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {!visiblePayments.length && (
            <p className="py-6 text-slate-500">
              No matching payment records.
            </p>
          )}

          {review && (
            <div className="mt-5 rounded-xl bg-amber-50 p-5">
              <h3 className="font-bold">
                Confirm {review.status.toLowerCase()}: {review.id}
              </h3>

              <label className="mt-3 grid gap-2 text-sm">
                Review note — required
                <textarea
                  className={input}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder="Describe the review outcome."
                />
              </label>

              <div className="mt-3 flex gap-3">
                <button
                  type="button"
                  className={button}
                  disabled={pending}
                  onClick={confirmPayment}
                >
                  Confirm review
                </button>

                <button
                  type="button"
                  className={input}
                  onClick={() => {
                    setReview(null);
                    setNote("");
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
