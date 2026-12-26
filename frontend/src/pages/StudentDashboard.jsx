import AcademicAdvisor from "./AcademicAdvisor";
import StudentCharts from "./StudentCharts";
import { useState } from "react";
import { dashboardSemester } from "../services/dashboardSemester.js";
import { Room, Upcoming } from "./Rooms";
import { usePortal } from "../context/usePortal.js";
import { getEnrolledSections, getStudentAttendance, getStudentGrades } from "../services/portalSelectors.js";
import { formatGpa, semesterName } from "../services/academicProgress.js";
import { ProfileAvatar, GpaChart, AttendanceChart } from "./AcademicDashboardWidgets.jsx";

const CURRENT_SEMESTER = semesterName(import.meta.env.VITE_CURRENT_SEMESTER || "Fall 2026");

export default function StudentDashboard() {
  const { data, role, actor, selectedStudentId } = usePortal();
  const id = role === "Admin" ? selectedStudentId : actor.id;
  const student = data.students.find(s => s.id === id);
  const allCourses = getEnrolledSections(data, id).map(s => ({ ...s, name: s.title,
    faculty: data.faculty.find(f => f.id === s.facultyId)?.name || "Faculty TBA",
    status: s.active === false ? "Archived section" : "Enrolled" }));
  const [choice, setChoice] = useState("");
  const summary = data.academicSummaries?.find(item => item.studentId === id);
  const { selected, options, isCurrent, courses, attendance, progress, provisional, empty, semesterGpa } =
    dashboardSemester(CURRENT_SEMESTER, choice, allCourses, getStudentGrades(data, id),
      getStudentAttendance(data, id), summary);
  const label = term => term === "Unspecified" ? "Term not recorded" : term;
  const semester = label(selected);
  const stats = [
    { label: isCurrent ? "CGPA" : "CGPA through semester", value: formatGpa(progress.cgpa), icon: "GP" },
    { label: isCurrent ? "Completed Credits" : "Semester completed credits", value: progress.completedCredits ?? "N/A", icon: "CR" },
    { label: "Attendance", value: attendance.percent === null ? "No records" : `${attendance.percent.toFixed(1)}%`, icon: "AT" },
    { label: "Enrolled Courses", value: courses.length, icon: "CO" },
    { label: "Student ID", value: id, icon: "ID" },

  ];
  return (
    <div className="space-y-7">
      <section className="rounded-2xl bg-gradient-to-r from-slate-950 via-slate-900 to-cyan-900 p-7 text-white shadow-lg">
        <div className="flex flex-wrap items-center gap-5">
          <ProfileAvatar profile={student} fallback="Student" />
          <div>
            <p className="text-sm text-cyan-300">Student Dashboard</p>
            <h2 className="mt-2 text-3xl font-bold">Welcome, {student?.name || "Student"}!</h2>
            {student?.department && <p className="mt-2 text-sm text-cyan-300">{student.department}</p>}
            <p className="mt-2 text-sm text-slate-300">View your courses, class schedule and academic progress.</p>
          </div>
        </div>
      </section>
      {isCurrent && <Upcoming sections={courses} />}
      {role === "Student" && <AcademicAdvisor key={id} />}

      <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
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
        <div className="min-w-0 rounded-2xl border border-cyan-200 bg-white p-6 shadow-sm">
          <label htmlFor="dashboard-semester" className="block text-sm font-semibold text-cyan-800">
            {isCurrent ? "Current Semester" : "Viewing Semester"}
          </label>
          <select id="dashboard-semester" value={selected} onChange={e => setChoice(e.target.value)}
            className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base font-bold text-slate-900 focus:ring-2 focus:ring-cyan-600">
            {options.map(item => <option key={item} value={item}>
              {label(item)}{item === CURRENT_SEMESTER ? " (Current)" : ""}
            </option>)}
          </select>
          {!isCurrent && <button type="button" onClick={() => setChoice(CURRENT_SEMESTER)}
            className="mt-3 text-sm font-semibold text-cyan-800 underline">Back to {CURRENT_SEMESTER}</button>}
        </div>
      </section>

      <p className="text-sm font-medium text-slate-700" aria-live="polite">
        {provisional ? "Active courses and attendance shown below have no recorded semester. Their dates are unconfirmed."
          : empty ? "No academic records available for " + semester + "."
          : semester + " · Semester GPA: " + formatGpa(semesterGpa)}
      </p>
      {role === "Student" ? <StudentCharts key={id} /> : <div className="grid gap-5 xl:grid-cols-2">
        {empty ? <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="text-lg font-bold">GPA &amp; CGPA Trend</h3>
          <p className="mt-4 text-sm text-slate-500">No results available for {semester}.</p>
        </div> : <GpaChart progress={progress} />}
        <AttendanceChart attendance={attendance} />
      </div>}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 p-6">
          <div>
            <h3 className="text-lg font-bold">
              My Courses
            </h3>
            <p className="text-sm text-slate-500">
              {provisional ? "Active enrollments" : isCurrent ? "Current semester enrollment" : "Semester enrollment"}
            </p>
          </div>
          <span className="rounded-full bg-cyan-50 px-3 py-1 text-xs font-medium text-cyan-700">
            {provisional ? "Term not recorded" : semester}
          </span>
        </div>

        {courses.length === 0 && <p className="p-6 text-sm text-slate-500">No course enrollments recorded for {semester}.</p>}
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
