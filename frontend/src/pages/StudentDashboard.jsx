import { Room, Upcoming } from "./Rooms";
import { usePortal } from "../context/usePortal.js";
import { getEnrolledSections, getStudentAttendance, getStudentGrades } from "../services/portalSelectors.js";

export default function StudentDashboard() {
  const { data, role, actor, selectedStudentId } = usePortal();
  const id = role === "Admin" ? selectedStudentId : actor.id;
  const student = data.students.find(s => s.id === id);
  const courses = getEnrolledSections(data, id).map(s => ({ ...s, name: s.title,
    faculty: data.faculty.find(f => f.id === s.facultyId)?.name || "Faculty TBA",
    status: s.active === false ? "Archived section" : "Enrolled" }));
  const terms = [...new Set(courses.map(course => course.semester).filter(Boolean))];
  const semester = terms.length ? terms.join(", ") : "Unspecified";
  const attendance = getStudentAttendance(data, id);
  const marked = attendance.reduce((sum, course) => sum + course.total, 0);
  const present = attendance.reduce((sum, course) => sum + course.present, 0);
  const published = getStudentGrades(data, id);
  const verified = data.studentPayments.filter(payment => payment.studentId === id && payment.status === "Verified")
    .reduce((sum, payment) => sum + payment.amount, 0);
  const invoices = data.studentInvoices.filter(invoice => invoice.studentId === id);
  const outstanding = invoices.filter(invoice => invoice.status === "Pending").reduce((sum, invoice) => sum + invoice.amount, 0);
  const money = amount => `BDT ${amount.toLocaleString("en-BD")}`;
  const stats = [
    { label: "Attendance", value: marked ? `${(present / marked * 100).toFixed(1)}%` : "No records", icon: "AT" },
    { label: "Published Grades", value: published.length, icon: "GS" },
    { label: "Verified Payments", value: money(verified), icon: "PY" },
    { label: "Open Invoice Balance", value: invoices.length ? money(outstanding) : "No invoices", icon: "BL" },
    { label: "Enrolled Courses", value: courses.length, icon: "â–¤" },
    { label: "Known Credits", value: courses.reduce((n,s) => n + (Number(s.credits)||0),0), icon: "â—ˆ" },
    { label: "Student ID", value: id, icon: "âœ“" },
    { label: "Current Semester", value: semester, icon: "â–¦" },
  ];
  return (
    <div className="space-y-7">
      <section className="rounded-2xl bg-gradient-to-r from-slate-950 via-slate-900 to-cyan-900 p-7 text-white shadow-lg">
        <p className="text-sm text-cyan-300">
          Student Dashboard
        </p>
        <h2 className="mt-2 text-3xl font-bold">
          Welcome, {student?.name || "Student"}!
        </h2>
        {student?.department && <p className="mt-2 text-sm text-cyan-300">{student.department}</p>}
        <p className="mt-2 text-sm text-slate-300">
          Manage your courses, registration, class schedule,
          and academic progress in one place.
        </p>
      </section>
      <Upcoming sections={courses} />

      <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-100 text-xl text-cyan-700">
              {card.icon}
            </div>
            <p className="text-sm text-slate-500">
              {card.label}
            </p>
            <h3 className="mt-1 text-2xl font-bold">
              {card.value}
            </h3>
          </div>
        ))}
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 p-6">
          <div>
            <h3 className="text-lg font-bold">
              My Courses
            </h3>
            <p className="text-sm text-slate-500">
              Current semester enrollment
            </p>
          </div>
          <span className="rounded-full bg-cyan-50 px-3 py-1 text-xs font-medium text-cyan-700">
            {semester}
          </span>
        </div>

        {courses.length === 0 && <p className="p-6 text-sm text-slate-500">You have no course enrollments yet.</p>}
        {courses.length > 0 && <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-6 py-4">Course</th>
                <th className="px-6 py-4">Faculty</th>
                <th className="px-6 py-4">Credits</th>
                <th className="px-6 py-4">Schedule</th>
                <th className="px-6 py-4">Status</th>
              </tr>
            </thead>
            <tbody>
              {courses.map((course) => (
                <tr
                  key={course.id}
                  className="border-t border-slate-100"
                >
                  <td className="px-6 py-4">
                    <p className="font-semibold text-slate-900">
                      {course.code}
                    </p>
                    <p className="text-xs text-slate-500">
                      {course.name}
                    </p>
                  </td>
                  <td className="px-6 py-4">
                    {course.faculty}
                  </td>
                  <td className="px-6 py-4">
                    {course.credits ?? "TBA"}
                  </td>
                  <td className="px-6 py-4">{course.schedule || "TBA"}
                    <Room section={course} /></td>
                  <td className="px-6 py-4">
                    <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-medium text-green-700">
                      {course.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>}
      </section>


    </div>
  );
}
