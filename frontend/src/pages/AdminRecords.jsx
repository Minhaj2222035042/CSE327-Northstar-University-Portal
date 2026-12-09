import { useState } from "react";
import { usePortal } from "../context/usePortal.js";

const panel = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";
const field = "rounded-lg border border-slate-300 bg-white p-2 text-sm";
const button = "rounded-lg bg-cyan-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40";

function Fields({ fields, values, change }) {
  return fields.map(([key, label, type, required]) => (
    <label className="grid gap-1 text-sm font-medium" key={key}>
      {label}
      <input className={field} type={type || "text"} required={required} value={values[key] ?? ""}
        onChange={event => change(key, event.target.value)} />
    </label>
  ));
}

function SelectField({ label, value, change, items }) {
  return (
    <label className="grid gap-1 text-sm font-medium">
      {label}
      <select className={field} value={value || ""} onChange={event => change(event.target.value)} required>
        <option value="">Select {label.toLowerCase()}</option>
        {items.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select>
    </label>
  );
}

const directoryFields = [
  ["id", "University ID", "text", true], ["name", "Full name", "text", true],
  ["email", "Email", "email"], ["phone", "Phone", "tel"], ["department", "Department"],
];

export default function AdminRecords({ tab, apply, pending }) {
  const { data } = usePortal();
  const [values, setValues] = useState({});
  const [reviewId, setReviewId] = useState("");
  const [review, setReview] = useState({});
  const change = (key, value) => setValues(current => ({ ...current, [key]: value }));
  const sectionOptions = data.sections.filter(item => item.active)
    .map(item => ({ id: item.id, name: `${item.code} / ${item.section}` }));
  const facultyTab = tab === "Faculty";
  const directory = facultyTab ? "faculty" : "students";

  async function submit(event) {
    event.preventDefault();
    let saved;
    if (tab === "Courses") {
      saved = await apply(`/admin/courses/${encodeURIComponent(values.code)}`, "PUT", { ...values, credits: values.credits ?? "" });
    } else if (tab === "Enrollments") {
      saved = await apply("/registrations", "POST", { studentId: values.studentId, sectionIds: [values.sectionId] });
    } else if (tab === "Faculty Payments") {
      saved = await apply("/admin/faculty-payments", "POST", { ...values, allowance: values.allowance || "0", deduction: values.deduction || "0" });
    } else {
      saved = await apply(`/admin/directory/${directory}/${encodeURIComponent(values.id)}`, "PUT", values);
    }
    if (saved) setValues({});
  }

  async function markPaid(event) {
    event.preventDefault();
    if (await apply(`/admin/faculty-payments/${encodeURIComponent(reviewId)}`, "PATCH", review)) {
      setReviewId("");
      setReview({});
    }
  }

  let fields;
  let rows;
  if (tab === "Courses") {
    fields = <Fields fields={[["code", "Course code", "text", true], ["title", "Title", "text", true], ["credits", "Credits"]]} values={values} change={change} />;
    rows = data.courses.map(item => [item.code, item.title, item.credits ?? "TBA", () => setValues(item)]);
  } else if (tab === "Enrollments") {
    fields = <>
      <SelectField label="Student" items={data.students} value={values.studentId} change={id => change("studentId", id)} />
      <SelectField label="Section" items={sectionOptions} value={values.sectionId} change={id => change("sectionId", id)} />
    </>;
    rows = data.enrollments.map(item => {
      const student = data.students.find(profile => profile.id === item.studentId);
      const section = data.sections.find(section => section.id === item.sectionId);
      const drop = () => {
        if (window.confirm("Drop this course for the student?")) {
          void apply(`/registrations/${encodeURIComponent(item.sectionId)}/drop`, "PATCH", { studentId: item.studentId });
        }
      };
      return [item.id, student ? `${student.name} (${student.id})` : item.studentId,
        section ? `${section.code} / ${section.section}` : item.sectionId, drop, "Drop"];
    });
  } else if (tab === "Faculty Payments") {
    fields = <>
      <SelectField label="Faculty member" items={data.faculty} value={values.facultyId} change={id => change("facultyId", id)} />
      <SelectField label="Payment type" items={["Salary", "Honorarium"].map(name => ({ id: name, name }))} value={values.type} change={type => change("type", type)} />
      <Fields fields={[["month", "Month", "month", true], ["basic", "Basic amount", "text", true],
        ["allowance", "Allowance"], ["deduction", "Deduction"], ["method", "Payment method"]]} values={values} change={change} />
    </>;
    rows = data.facultyPayments.map(item => {
      const name = data.faculty.find(faculty => faculty.id === item.facultyId)?.name || item.facultyId;
      return [item.id, `${name} · ${item.type} · ${item.month}`, `${item.status} · BDT ${(item.basic + item.allowance - item.deduction).toLocaleString("en-BD")}`,
        item.status === "Pending" ? () => { setReviewId(item.id); setReview({}); } : null, "Mark paid"];
    });
  } else {
    const descriptors = facultyTab ? [...directoryFields, ["designation", "Designation"]] : directoryFields;
    fields = <Fields fields={descriptors} values={values} change={change} />;
    rows = data[directory].map(item => [item.id, `${item.name} (${item.id})`, item.department || "", () => setValues(item)]);
  }

  return (
    <div className="space-y-4">
      <form className={panel} onSubmit={submit}>
        <div className="grid gap-3 sm:grid-cols-2">{fields}</div>
        <button className={`${button} mt-4`} disabled={pending}>{tab === "Enrollments" ? "Enroll student" : "Save"}</button>
        <button type="button" className={`${field} ml-2`} onClick={() => setValues({})}>Clear</button>
      </form>
      {reviewId && (
        <form className={panel} onSubmit={markPaid}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Fields fields={[["date", "Payment date", "date", true], ["reference", "Transaction reference", "text", true]]}
              values={review} change={(key, value) => setReview(current => ({ ...current, [key]: value }))} />
          </div>
          <button className={`${button} mt-4`} disabled={pending}>Confirm payment</button>
          <button type="button" className={`${field} ml-2`} onClick={() => setReviewId("")}>Cancel</button>
        </form>
      )}
      <section className={panel}>
        {rows.length ? (
          <ul className="divide-y">
            {rows.map(([id, title, details, edit, label]) => (
              <li key={id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-medium">{title}</p>
                  <p className="text-sm text-slate-500">{details}</p>
                </div>
                {edit && <button type="button" className={field} disabled={pending} onClick={edit}>{label || "Edit"}</button>}
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-slate-500">No records available.</p>}
      </section>
    </div>
  );
}
