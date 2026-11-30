import { useState } from "react";

function createAdminActivity(action) {
  return {
    id: crypto.randomUUID(),
    at: new Date().toISOString(),
    author: "Demo Admin",
    action,
  };
}

function createReviewDetails(status, note) {
  return {
    status,
    note,
    reviewedBy: "Demo Admin",
    reviewedAt: new Date().toISOString(),
  };
}

const storageKey = "northstar.admin.v1";

const teachers = [
  "Demo Faculty",
  "Demo Faculty Two",
  "Demo Faculty Three",
];

const initial = {
  sections: [
    {
      id: "S1",
      code: "CSE327",
      title: "Software Engineering",
      section: "1",
      capacity: 30,
      enrolled: 4,
      teacher: "Demo Faculty",
      active: true,
    },
    {
      id: "S2",
      code: "CSE331",
      title: "Computer Organization and Architecture",
      section: "2",
      capacity: 30,
      enrolled: 3,
      teacher: "Demo Faculty",
      active: true,
    },
  ],
  payments: [
    {
      id: "PAY-101",
      student: "Demo Student",
      studentId: "2026001",
      amount: 20000,
      date: "2026-11-25",
      reference: "DEMO-TXN-101",
      status: "Pending",
    },
    {
      id: "PAY-102",
      student: "Student Two",
      studentId: "2026002",
      amount: 15000,
      date: "2026-11-24",
      reference: "DEMO-TXN-102",
      status: "Pending",
    },
    {
      id: "PAY-103",
      student: "Student Three",
      studentId: "2026003",
      amount: 25000,
      date: "2026-11-23",
      reference: "DEMO-TXN-103",
      status: "Verified",
    },
  ],
  history: [],
};

const blank = {
  code: "",
  title: "",
  section: "",
  capacity: "30",
};

const tabs = [
  "Dashboard",
  "Sections",
  "Faculty Assignment",
  "Payment Verification",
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

  const [data, setData] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));

      return saved &&
        Array.isArray(saved.sections) &&
        Array.isArray(saved.payments) &&
        Array.isArray(saved.history)
        ? saved
        : initial;
    } catch {
      return initial;
    }
  });

  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState(null);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("All");
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const [review, setReview] = useState(null);
  const [note, setNote] = useState("");

  function fail(text) {
    setError(true);
    setMessage(text);
  }

  function save(next, action) {
    try {
      const updated = {
        ...next,
        history: [
          createAdminActivity(action),
          ...data.history,
        ],
      };

      localStorage.setItem(storageKey, JSON.stringify(updated));
      setData(updated);
      setError(false);
      setMessage("Saved in this browser.");
      return true;
    } catch {
      fail("Could not save. Enable browser storage and try again.");
      return false;
    }
  }

  function saveSection(event) {
    event.preventDefault();

    const code = form.code.trim().toUpperCase();
    const title = form.title.trim();
    const section = form.section.trim();
    const capacity = Number(form.capacity);
    const current = data.sections.find((s) => s.id === editing);

    if (!code || !title || !section) {
      fail("Course code, title and section are required.");
      return;
    }

    if (!Number.isInteger(capacity) || capacity < 1) {
      fail("Capacity must be a positive whole number.");
      return;
    }

    if (capacity < (current?.enrolled || 0)) {
      fail("Capacity cannot be lower than enrolled students.");
      return;
    }

    const duplicate = data.sections.some(
      (s) =>
        s.id !== editing &&
        s.code === code &&
        s.section.toLowerCase() === section.toLowerCase()
    );

    if (duplicate) {
      fail("This course and section already exist.");
      return;
    }

    const record = {
      ...(current || {
        id: crypto.randomUUID(),
        enrolled: 0,
        teacher: "",
        active: true,
      }),
      code,
      title,
      section,
      capacity,
    };

    const sections = editing
      ? data.sections.map((s) =>
          s.id === editing ? record : s
        )
      : [...data.sections, record];

    const success = save(
      { ...data, sections },
      `${editing ? "Updated" : "Created"} ${code}, section ${section}`
    );

    if (success) {
      setEditing(null);
      setForm(blank);
    }
  }

  function assignTeacher(section, teacher) {
    if (!section.active) {
      fail("Restore this section before assigning faculty.");
      return;
    }

    if (teacher && !teachers.includes(teacher)) {
      fail("Choose a listed faculty member.");
      return;
    }

    if (teacher === section.teacher) return;

    save(
      {
        ...data,
        sections: data.sections.map((s) =>
          s.id === section.id ? { ...s, teacher } : s
        ),
      },
      `${section.code}/${section.section}: ${
        section.teacher || "Unassigned"
      } → ${teacher || "Unassigned"}`
    );
  }

  function toggleSection(section) {
    if (
      section.active &&
      !window.confirm(
        `Archive ${section.code}/${section.section}? Existing enrollments will be retained.`
      )
    ) {
      return;
    }

    save(
      {
        ...data,
        sections: data.sections.map((s) =>
          s.id === section.id
            ? { ...s, active: !s.active }
            : s
        ),
      },
      `${section.active ? "Archived" : "Restored"} ${
        section.code
      }/${section.section}`
    );
  }

  function confirmPayment() {
    const payment = data.payments.find(
      (item) => item.id === review?.id
    );

    if (!payment || payment.status !== "Pending") {
      setReview(null);
      fail("Only pending payments can be reviewed.");
      return;
    }

    if (!["Verified", "Rejected"].includes(review.status)) {
      fail("Choose a valid review outcome.");
      return;
    }

    const reviewNote = note.trim();

    if (!reviewNote) {
      fail("Enter a verification or rejection note.");
      return;
    }

    const nextStatus = review.status;
    const details = createReviewDetails(nextStatus, reviewNote);

    const updatedPayments = data.payments.map((item) =>
      item.id === payment.id
        ? { ...item, ...details }
        : item
    );

    const success = save(
      { ...data, payments: updatedPayments },
      `${payment.id}: Pending → ${nextStatus}. ${reviewNote}`
    );

    if (success) {
      setReview(null);
      setNote("");
    }
  }

  const search = query.trim().toLowerCase();

  const visibleSections = data.sections.filter((s) =>
    `${s.code} ${s.title} ${s.section}`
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

  const pending = data.payments.filter(
    (p) => p.status === "Pending"
  );

  const verifiedAmount = data.payments
    .filter((p) => p.status === "Verified")
    .reduce((sum, p) => sum + p.amount, 0);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-gradient-to-r from-slate-950 to-cyan-900 p-7 text-white">
        <p className="text-sm text-cyan-300">
          ADMIN WORKSPACE · FALL 2026
        </p>

        <h2 className="mt-2 text-3xl font-bold">{tab}</h2>

        <p className="mt-3 text-sm text-slate-300">
          Manage sections, faculty assignments and tuition payment reviews.
        </p>
      </section>

      <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        Local demo with fictional records. Admin changes currently stay
        in this workspace; Student and Faculty data are not synchronized
        yet. No real payment, authentication or server authorization is
        connected.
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
              ["Pending payments", pending.length],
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
              Recent admin activity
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
            ].map(([key, label]) => (
              <label
                key={key}
                className="grid gap-2 text-sm"
              >
                {label}
                <input
                  className={input}
                  required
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
            <button className={button} type="submit">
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

      {tab !== "Dashboard" && (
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

              {tab === "Faculty Assignment" ? (
                <label className="mt-4 grid gap-2 text-sm">
                  Assigned faculty
                  <select
                    className={input}
                    value={section.teacher}
                    disabled={!section.active}
                    onChange={(event) =>
                      assignTeacher(section, event.target.value)
                    }
                  >
                    <option value="">Unassigned</option>
                    {teachers.map((teacher) => (
                      <option key={teacher} value={teacher}>
                        {teacher}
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
                          {payment.note || "Seeded demo record"}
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