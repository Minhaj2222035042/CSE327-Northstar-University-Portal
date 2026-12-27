import { confirmAction } from "../components/common/confirmAction";
import {usePage} from "./AdminPager";
import PersonOverview from "./AdminOverview";
import EnrollmentPicker from "./EnrollmentPicker";
import { useMemo, useState } from "react";
import { usePortal } from "../context/usePortal.js";

const panel = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";
const field = "rounded-lg border border-slate-300 bg-white p-2 text-sm";
const button = "rounded-lg bg-cyan-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40";

function Fields({ fields, values, change, lockedKey }) {
  return fields.map(([key, label, type, required]) => (
    <label className="grid gap-1 text-sm font-medium" key={key}>
      {label}
      <input className={field} type={type || "text"} required={required} readOnly={key === lockedKey} value={values[key] ?? ""}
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

export default function AdminRecords({ tab, apply, pending, go }) {
  const { data } = usePortal();
  const [values, setValues] = useState({});
  const [reviewId, setReviewId] = useState("");
  const [review, setReview] = useState({});
  const [editing, setEditing] = useState(false);
  const [person, open] = useState("");
  const [department, filterDepartment] = useState("");
  const [account, filterAccount] = useState("");
  const [search, setSearch] = useState("");
  const [enrollmentStatus, setEnrollmentStatus] = useState("All");
  const change = (key, value) => setValues(current => ({ ...current, [key]: value }));
  const [reset, setReset] = useState(0);
  const enrollment = useMemo(() => {
    if (tab !== "Enrollments") return null;
    const faculty = new Map(data.faculty.map(f => [f.id, f.name]));
    const students = data.students.map(({id,name}) => {
      const label = name + " (" + id + ")";
      return {id, label, search: label.toLowerCase()};
    });
    const people = new Map(students.map(s => [s.id,s.label]));
    const sections = new Map(data.sections.map(s => {
      const instructor = (s.facultyName || faculty.get(s.facultyId) || "Unassigned") +
        (s.facultyId ? " (" + s.facultyId + ")" : "");
      const label = [s.code,s.section,s.semester || "Unspecified",instructor].join(" | ");
      return [s.id,{id:s.id,label,search:[label,s.title,s.id].join(" ").toLowerCase(),section:s}];
    }));
    const eligible = [...sections.values()].filter(({section:s}) => s.active && s.courseActive &&
      (!data.currentTerm || !s.semester || s.semester === data.currentTerm.semester));
    const history = data.enrollmentHistory.map(item => {
      const option = sections.get(item.sectionId);
      const student = people.get(item.studentId) || item.studentId;
      const course = option ? option.section.code + " / " + option.section.section : item.sectionId;
      const status = item.droppedAt ? "Dropped" : "Enrolled";
      const details = course + " ? " + status + " " + (item.droppedAt || item.enrolledAt).slice(0,10);
      const text = [item.id,student,details,option?.search].join(" ").toLowerCase();
      return {item,student,details,status,text};
    });
    return {students,eligible,history};
  }, [data,tab]);
  const matchingHistory = useMemo(() => {
    const term = search.trim().toLowerCase();
    return enrollment?.history.filter(row =>
      (enrollmentStatus === "All" || row.status === enrollmentStatus) && row.text.includes(term));
  }, [enrollment, enrollmentStatus, search]);
  const ready = enrollment?.students.some(s=>s.id===values.studentId) &&
    enrollment.eligible.some(s=>s.id===values.sectionId);
  const facultyTab = tab === "Faculty";
  const directory = facultyTab ? "faculty" : "students";



  function editRecord(item) {
    setValues(item);
    setEditing(true);
  }

  function clearForm() {
    setValues({});
    setReset(n => n+1);
    setEditing(false);
  }

  async function submit(event) {
    event.preventDefault();
    let saved;
    if (tab === "Courses") {
      saved = await apply(`/admin/courses/${encodeURIComponent(values.code)}`, "PUT", { title: values.title, credits: values.credits ?? "", mode: editing ? "update" : "create" });
    } else if (tab === "Enrollments") {
      if (!ready) return;
      saved = await apply("/registrations", "POST", { studentId: values.studentId, sectionIds: [values.sectionId] });
    } else if (tab === "Faculty Payments") {
      saved = await apply("/admin/faculty-payments", "POST", { ...values, allowance: values.allowance || "0", deduction: values.deduction || "0" });
    } else {
      saved = await apply(`/admin/directory/${directory}/${encodeURIComponent(values.id)}`, "PUT", { ...values, mode: editing ? "update" : "create" });
    }
    if (saved) clearForm();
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
    fields = <Fields fields={[["code", "Course code", "text", true], ["title", "Title", "text", true], ["credits", "Credits"]]}
      values={values} change={change} lockedKey={editing ? "code" : undefined} />;
    rows = data.courses.map(item => [
      item.code, `${item.code} · ${item.title}`, `${item.credits ?? "TBA"} credits · ${item.active ? "Available" : "Closed"}`,
      () => editRecord(item), "Edit",
      data.capabilities.courseAvailability && (
        <button className={field} type="button" disabled={pending} onClick={() =>
          apply(`/admin/courses/${encodeURIComponent(item.code)}/availability`, "PATCH", { active: !item.active })}>
          {item.active ? "Close registration" : "Make available"}
        </button>
      ),
    ]);
  } else if (tab === "Enrollments") {
    fields = <>
      <EnrollmentPicker key={"student"+reset} label="Student" placeholder="Search by name or student ID"
        options={enrollment.students} value={values.studentId} change={id=>change("studentId",id)} />
      <EnrollmentPicker key={"section"+reset} label="Section" placeholder="Search course, section, semester or faculty"
        options={enrollment.eligible} value={values.sectionId} change={id=>change("sectionId",id)} />
    </>;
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
    fields = <><Fields fields={descriptors} values={values} change={change} lockedKey={editing ? "id" : undefined} />
      {(!editing || values.accountActive===null) && <label className="grid gap-1 text-sm font-medium">
        Initial password (optional for profile only)
        <input className={field} type="password" autoComplete="new-password" minLength={10} maxLength={256}
          value={values.initialPassword || ""} onChange={e=>change("initialPassword",e.target.value)}/>
      </label>}</>;
    rows = data[directory].filter(item=>
      (!department || item.department===department) && (!account || String(item.accountActive)===account)).map(item => [
      item.id, `${item.name} (${item.id})`,
      [item.email, item.department, item.accountActive === null ? "No sign-in account" : item.accountActive ? "Account active" : "Account inactive"].filter(Boolean).join(" · "),
      () => editRecord(item), "Edit",
      item.accountActive !== null && (
        <button className={field} type="button" disabled={pending} onClick={() =>
          apply(`/admin/directory/${directory}/${encodeURIComponent(item.id)}/account`, "PATCH", { active: !item.accountActive })}>
          {item.accountActive ? "Deactivate account" : "Activate account"}
        </button>
      ),
    ]);
  }

  const matches = matchingHistory ?? rows.filter(([id, title, details]) =>
    `${id} ${title} ${details}`.toLowerCase().includes(search.trim().toLowerCase()));
  const [pageRows,pages] = usePage(matches,[tab,search,department,account,enrollmentStatus].join("|"));
  const visibleRows = enrollment ? pageRows.map(({item,student,details}) => {
    const drop = () => {
      if (confirmAction("Drop this course for the student?")) {
        void apply(`/registrations/${encodeURIComponent(item.sectionId)}/drop`, "PATCH", { studentId: item.studentId });
      }
    };
    return [item.id, student, details, item.droppedAt ? null : drop, "Drop"];
  }) : pageRows;
  if (person) return <PersonOverview key={person} directory={directory} id={person} back={()=>open("")}/>;

  return (
    <div className="space-y-4">
      <form className={panel} onSubmit={submit}>
        <div className="grid gap-3 sm:grid-cols-2">{fields}</div>
        <button className={`${button} mt-4`} disabled={pending || (tab==="Enrollments" && !ready)}>{tab === "Enrollments" ? "Enroll student" : "Save"}</button>
        <button type="button" className={`${field} ml-2`} onClick={clearForm}>Clear</button>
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
        <div className="mb-4 flex flex-wrap gap-3">
          <input aria-label={`Search ${tab.toLowerCase()}`} placeholder={`Search ${tab.toLowerCase()}`} className={field}
            value={search} onChange={event => setSearch(event.target.value)} />
          {(facultyTab || tab==="Students") && <>
            <select className={field} aria-label="Filter department" value={department} onChange={e=>filterDepartment(e.target.value)}>
              <option value="">All departments</option>
              {[...new Set(data[directory].map(p=>p.department).filter(Boolean))].sort().map(d=><option key={d}>{d}</option>)}
            </select>
            <select className={field} aria-label="Account status" value={account} onChange={e=>filterAccount(e.target.value)}>
              <option value="">All accounts</option><option value="true">Active</option><option value="false">Inactive</option>
              <option value="null">No account</option>
            </select>
            <button className={field} onClick={()=>go(facultyTab?"Faculty Assignment":"Enrollments")}>
              {facultyTab?"Assign courses and sections":"Manage enrollments"}</button>
          </>}
          {tab === "Enrollments" && (
            <select aria-label="Enrollment status" className={field} value={enrollmentStatus} onChange={event => setEnrollmentStatus(event.target.value)}>
              <option>All</option><option>Enrolled</option><option>Dropped</option>
            </select>
          )}
        </div>
        {pages}
        {visibleRows.length ? (
          <ul className="divide-y">
            {visibleRows.map(([id, title, details, edit, label, extra]) => (
              <li key={id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-medium">{title}</p>
                  <p className="text-sm text-slate-500">{details}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {edit && <button type="button" className={field} disabled={pending} onClick={edit}>{label || "Edit"}</button>}
                  {extra}
                  {(facultyTab || tab==="Students") && <button className={button} onClick={()=>open(id)}>
                    View {facultyTab?"Faculty":"Student"} Dashboard</button>}
                </div>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-slate-500">No matching records.</p>}
      </section>
    </div>
  );
}
