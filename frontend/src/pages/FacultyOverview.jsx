import { localDate } from "../services/academicPolicy.js";
import SemesterSelector from "./SemesterSelector.jsx";
import { Room, Upcoming } from "./Rooms";
import WeeklyTimetable from "./WeeklyTimetable";
import {scheduleTerms} from "../services/timetable";
import {sectionMeetings,semesterName} from "../services/academicProgress";
import { ProfileAvatar } from "./AcademicDashboardWidgets.jsx";
import { useState } from "react";
import { usePortal } from "../context/usePortal.js";

import {
  getFacultyProfile,
  getRoster,
} from "../services/portalSelectors.js";

const panel =
  "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";

export default function FacultyOverview({ page, facultyId, openSection }) {
  const { data, role } = usePortal();
  const showWeek = page === "Dashboard" || page === "Class Routine";
  const current = data.currentTerm?.semester || import.meta.env.VITE_CURRENT_SEMESTER;
  const faculty = getFacultyProfile(data, facultyId);

  const [choice, setSemester] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [query, setQuery] = useState("");
  const [courseQuery, setCourseQuery] = useState("");
  const [building, setBuilding] = useState("");
  const [floor, setFloor] = useState("");

  const isMergedPage = page === "My Courses";



  // Get all sections assigned to this faculty.
  const facultySections = data.sections.filter(
    section => section.facultyId === facultyId
  );

  const CURRENT_SEMESTER = showWeek && current ? semesterName(current) : current || "Current";
  const week = scheduleTerms(facultySections,CURRENT_SEMESTER,choice);
  const semester = showWeek ? week.semester : choice || CURRENT_SEMESTER;
  const isCurrentSemester = semester === CURRENT_SEMESTER;
  const semesters = showWeek ? week.terms : [
    ...new Set([
      CURRENT_SEMESTER,
      ...facultySections
        .map(section => section.semester)
        .filter(Boolean),
    ]),
  ];

  // Filter sections by the selected semester.
  const sections = (showWeek ? week.sections : facultySections
    .filter(section => {
      if (!section.semester) {
        return isCurrentSemester && section.active !== false;
      }

      return (
        section.semester === semester &&
        (!isCurrentSemester || section.active !== false)
      );
    }))
    .map(section => ({
      ...section,
      facultyName: section.facultyName || faculty?.name,
      students: getRoster(data, section.id),
    }));

  const buildings = [...new Set(
    sections.map(section => section.classroom?.building)
      .filter(Boolean)
  )].sort();

  const floors = [...new Set(
    sections.map(section => section.classroom?.floor)
      .filter(value => value != null && value !== "")
      .map(String)
  )].sort();

  const visibleSections = isMergedPage
    ? sections.filter(section => {
        const searchText = [
          section.code,
          section.title,
          section.section,
          section.room,
          section.classroom?.building,
        ].join(" ").toLowerCase();

        return searchText.includes(courseQuery.trim().toLowerCase())
          && (!building || section.classroom?.building === building)
          && (!floor || String(section.classroom?.floor) === floor);
      })
    : sections;

  const selected =
    sections.find(section => section.id === sectionId) ||
    sections[0];

  const roster = (selected?.students || []).filter(student =>
    `${student.id} ${student.name}`
      .toLowerCase()
      .includes(query.toLowerCase())
  );

  const totalEnrollments = sections.reduce(
    (sum, section) => sum + section.students.length,
    0
  );

  const publishedSections = sections.filter(section =>
    data.publishedGrades.some(
      grade => grade.sectionId === section.id
    )
  ).length;

  const today = localDate();
  const weekday = ["sun","mon","tue","wed","thu","fri","sat"][new Date(today).getUTCDay()];
  const term = data.currentTerm;
  const classes = !isCurrentSemester || term && (today < term.startDate || today > term.endDate) ? [] :
    sections.filter(s => sectionMeetings(s).some(m => m.day === weekday));
  const pending = section => {
    const grades = data.publishedGrades.find(g=>g.sectionId===section.id)?.grades;
    const reopened = data.reopened?.find(g=>g.sectionId===section.id)?.reasons;
    return section.students.some(s=>!grades?.[s.id] || reopened?.[s.id]);
  };
  const stats = [
    ["Total Enrolled Students", new Set(sections.flatMap(s => s.students.map(student => student.id))).size],
    ["Today's Classes", classes.length],
    ["Pending Attendance", classes.filter(s => s.students.length && !data.attendance.some(a => a.sectionId === s.id && a.date === today)).length],
    ["Pending Grade Submissions", sections.filter(pending).length],
  ];

  function handleSemesterChange(nextSemester) {
    setSemester(nextSemester);
    setSectionId("");
    setQuery("");
    setCourseQuery("");
    setBuilding("");
    setFloor("");
  }


  return (
    <div className="space-y-6">

      {/* Faculty Welcome Banner */}
      <section className="rounded-2xl bg-gradient-to-r from-slate-950 to-cyan-900 p-7 text-white">

        <div className="flex flex-wrap items-center gap-5">
          <ProfileAvatar profile={faculty} fallback="Faculty" />
          <div>
            <p className="text-sm text-cyan-300">
              FACULTY WORKSPACE
            </p>

            <h2 className="mt-2 text-3xl font-bold">
              {page === "Dashboard"
                ? `Welcome, ${faculty?.name || "Faculty"}`
                : page}
            </h2>

            <p className="mt-2 text-sm text-slate-300">
              Faculty ID: {facultyId}
            </p>

            {(faculty?.department || faculty?.designation) && (
              <p className="mt-2 text-sm text-slate-300">
                {[faculty.department, faculty.designation]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            )}

          </div>
        </div>
      </section>
      {page === "Dashboard" && isCurrentSemester && <Upcoming sections={sections} />}

      {/* Semester Navigation Bar */}
      <section className={panel}>

        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-cyan-700">
              Academic Period
            </p>

            <h3 className="mt-1 text-xl font-bold text-slate-900">
              {semester}
            </h3>

            <p className="mt-1 text-sm text-slate-500">
              Running semester: {CURRENT_SEMESTER}
            </p>
          </div>

          <span
            className={`rounded-full px-4 py-2 text-xs font-semibold ${
              isCurrentSemester
                ? "bg-green-100 text-green-700"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {isCurrentSemester
              ? "Current Semester"
              : "Archived Semester"}
          </span>

        </div>

        {(showWeek || page === "Semester History") && <SemesterSelector semesters={semesters} value={semester} current={CURRENT_SEMESTER} onChange={handleSemesterChange} />}

        {!isCurrentSemester && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">

            <p className="text-sm text-amber-800">
              You are viewing archived academic records for{" "}
              <strong>{semester}</strong>.
            </p>

            <button
              type="button"
              onClick={() =>
                handleSemesterChange(CURRENT_SEMESTER)
              }
              className="min-h-11 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-cyan-700 shadow-sm hover:bg-cyan-50"
            >
              Back to Current Semester
            </button>

          </div>
        )}

      </section>

      {isCurrentSemester && sections.some(section => !section.semester) && (
        <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          Active sections without a recorded semester are included in this view.
        </p>
      )}

      {/* Semester Statistics */}
      {page !== "Class Routine" && <section className={page === "Dashboard" ? "grid gap-4 sm:grid-cols-2 xl:grid-cols-4" : "grid gap-4 sm:grid-cols-2"}>

        {(page === "Dashboard" ? stats : [["Assigned Sections", sections.length], ["Total Enrollments", totalEnrollments]]).map(([label, value]) => (
          <div key={label} className={panel}>

            <p className="text-sm text-slate-500">
              {label}
            </p>

            <p className="mt-2 text-3xl font-bold text-slate-900">
              {value}
            </p>

            <p className="mt-2 text-xs text-cyan-700">
              {semester}
            </p>

          </div>
        ))}

      </section>}

      {showWeek && faculty && <WeeklyTimetable key={semester} sections={sections} semester={semester} person={faculty} faculty/>}

      {/* Semester History Summary */}
      {page === "Semester History" && (
        <section className={panel}>

          <h3 className="text-lg font-bold text-slate-900">
            Semester Summary
          </h3>

          <p className="mt-1 text-sm text-slate-500">
            Academic records for {semester}
          </p>

          <div className="mt-5 grid gap-4 sm:grid-cols-3">

            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-sm text-slate-500">
                Total Sections
              </p>
              <p className="mt-2 text-2xl font-bold">
                {sections.length}
              </p>
            </div>

            <div className="rounded-xl bg-green-50 p-4">
              <p className="text-sm text-green-700">
                Sections with Published Grades
              </p>
              <p className="mt-2 text-2xl font-bold text-green-800">
                {publishedSections}
              </p>
            </div>

            <div className="rounded-xl bg-amber-50 p-4">
              <p className="text-sm text-amber-700">
                Sections without Published Grades
              </p>
              <p className="mt-2 text-2xl font-bold text-amber-800">
                {sections.length - publishedSections}
              </p>
            </div>

          </div>

        </section>
      )}

      {isMergedPage && (
        <section className={panel}>
          <h3 className="text-lg font-bold">
            Find Courses & Sections
          </h3>

          <div className="mt-4 grid gap-3 md:grid-cols-3">
            <input
              aria-label="Search courses"
              placeholder="Course code, name, section or room"
              value={courseQuery}
              onChange={e => setCourseQuery(e.target.value)}
              className="min-h-11 rounded-xl border border-slate-200 p-3 text-sm"
            />

            <select
              aria-label="Filter by building"
              value={building}
              onChange={e => setBuilding(e.target.value)}
              className="min-h-11 rounded-xl border border-slate-200 p-3 text-sm"
            >
              <option value="">All Buildings</option>
              {buildings.map(item => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>

            <select
              aria-label="Filter by floor"
              value={floor}
              onChange={e => setFloor(e.target.value)}
              className="min-h-11 rounded-xl border border-slate-200 p-3 text-sm"
            >
              <option value="">All Floors</option>
              {floors.map(item => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
          </div>

          <div className="mt-4 flex items-center justify-between gap-3">
            <p className="text-sm text-slate-500">
              Showing {visibleSections.length} of {sections.length} sections
            </p>

            <button
              type="button"
              onClick={() => {
                setCourseQuery("");
                setBuilding("");
                setFloor("");
              }}
              className="min-h-11 rounded-lg bg-cyan-50 px-4 py-2 text-sm font-semibold text-cyan-700"
            >
              Clear Filters
            </button>
          </div>

          {!visibleSections.length && sections.length > 0 && (
            <p className="mt-4 text-sm text-slate-500">
              No matching courses or sections found.
            </p>
          )}
        </section>
      )}

      {page === "Dashboard" && <h2 className="text-xl font-bold">My Courses</h2>}
      {!sections.length ? (

        <section className={`${panel} py-12 text-center`}>

          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-2xl">
            &#128197;
          </div>

          <h3 className="text-lg font-bold text-slate-800">
            No Academic Records Found
          </h3>

          <p className="mt-2 text-sm text-slate-500">
            No assigned sections are available for {semester}.
          </p>

          <p className="mt-1 text-sm text-slate-400">
            Select another semester to view available records.
          </p>

          {!isCurrentSemester && (
            <button
              type="button"
              onClick={() =>
                handleSemesterChange(CURRENT_SEMESTER)
              }
              className="mt-5 rounded-xl bg-cyan-700 px-5 py-3 text-sm font-semibold text-white hover:bg-cyan-800"
            >
              View Current Semester
            </button>
          )}

        </section>

      ) : page === "Student Roster" ? (

        /* Student Roster */
        <section className={panel}>

          <div className="flex flex-wrap items-center justify-between gap-3">

            <h3 className="text-lg font-bold">
              Student Roster
            </h3>

            <span className="rounded-full bg-cyan-50 px-3 py-1 text-xs font-semibold text-cyan-700">
              {semester}
            </span>

          </div>

          <div className="my-5 grid gap-4 sm:grid-cols-2">

            <select
              aria-label="Assigned section"
              value={selected.id}
              onChange={e => setSectionId(e.target.value)}
              className="rounded-xl border border-slate-200 p-3"
            >
              {visibleSections.map(section => (
                <option
                  key={section.id}
                  value={section.id}
                >
                  {section.code} - Section {section.section}
                </option>
              ))}
            </select>

            <input
              aria-label="Search students"
              placeholder="Search student name or ID"
              value={query}
              onChange={e => setQuery(e.target.value)}
              className="rounded-xl border border-slate-200 p-3"
            />

          </div>

          <div className="overflow-x-auto">

            <table className="w-full text-left text-sm">

              <thead className="bg-slate-100">
                <tr>
                  <th className="p-4">Student ID</th>
                  <th className="p-4">Student Name</th>
                  <th className="p-4">Status</th>
                </tr>
              </thead>

              <tbody>
                {roster.map(student => (
                  <tr
                    key={student.id}
                    className="border-b hover:bg-slate-50"
                  >
                    <td className="p-4">
                      {student.id}
                    </td>

                    <td className="p-4">
                      {student.name}
                    </td>

                    <td className="p-4">
                      <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-700">
                        Enrolled
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>

            </table>

          </div>

          {!roster.length && (
            <p className="p-4 text-slate-500">
              No matching students.
            </p>
          )}

        </section>

      ) : (

        /* Assigned Course Cards */
        <section className="grid gap-5 md:grid-cols-2">

          {visibleSections.map(section => (

            <article key={section.id} className={panel}>

              <div className="flex flex-wrap items-center justify-between gap-2">

                <p className="font-bold text-cyan-700">
                  {section.code} - Section {section.section}
                </p>

                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                  {semester}
                </span>

              </div>

              <h3 className="mt-2 text-xl font-bold">
                {section.title}
              </h3>

              <p className="mt-3 text-sm text-slate-500">
                {section.schedule || "Schedule TBA"}
              </p>

              <Room section={section} />

              <p className="mt-2 text-sm">
                Enrolled: {section.students.length}
                {" / "}
                {section.capacity}
              </p>

              <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100">

                <div
                  className="h-full rounded-full bg-cyan-600 transition-all"
                  style={{
                    width: `${
                      section.capacity > 0
                        ? Math.min(
                            (section.students.length /
                              section.capacity) * 100,
                            100
                          )
                        : 0
                    }%`,
                  }}
                />

              </div>

              <div className="mt-4 border-t border-slate-100 pt-4">

                {section.students.length && !pending(section) ? (

                  <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-700">
                    Grades Published
                  </span>

                ) : (

                  <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
                    Grades Pending
                  </span>

                )}

              </div>

              {page === "Semester History" && data.publishedGrades.filter(g => g.sectionId === section.id).map(g =>
                <details className="mt-4" key={section.id}>
                  <summary className="cursor-pointer font-semibold text-cyan-800">Published results</summary>
                  {Object.entries(g.grades).map(([id,grade]) => <p key={id} className="mt-2 text-sm">
                    {id} &middot; {section.students.find(s => s.id === id)?.name} &middot; {grade}
                  </p>)}
                </details>)}
              {isCurrentSemester && <div className="mt-4 flex flex-wrap gap-2">
                {[["Take Attendance","Attendance Management"],["Manage Grades","Grade Management"],
                  ...(role === "Admin" ? [] : [["Upload Study Materials","Study Materials"]])].map(([label,target]) =>
                  <button key={target} className="rounded-lg bg-cyan-800 px-3 py-2 text-sm font-semibold text-white hover:bg-cyan-900"
                    onClick={() => openSection(target, section.id)}>{label}</button>)}
              </div>}
            </article>

          ))}

        </section>

      )}

    </div>
  );
}
