import { useState } from "react";
import { usePortal } from "./context/usePortal.js";


import FacultyOverview from "./pages/FacultyOverview";
import FacultyAcademic from "./pages/FacultyAcademic";
import {
  getStudentAttendance,
  getStudentGrades,
} from "./services/portalSelectors.js";
import FacultyPaymentHistory from "./pages/FacultyPaymentHistory";
import AdminPortal from "./pages/AdminPortal";
import CentralActivityHistory from "./pages/CentralActivityHistory.jsx";

import StudentDashboard from "./pages/StudentDashboard";
import CourseCatalog from "./pages/CourseCatalog";
import SharedRegistration from "./pages/SharedRegistration.jsx";
import ClassSchedule from "./pages/ClassSchedule";
import CourseAdvisor from "./pages/CourseAdvisor";
import SharedBilling from "./pages/SharedBilling.jsx";
import StudentAttendance from "./pages/StudentAttendance";
import StudentGradeSheet from "./pages/StudentGradeSheet";



const studentMenu = [
  { icon: "DB", label: "Dashboard" },
  { icon: "CC", label: "Course Catalog" },
  { icon: "RG", label: "Registration" },
  { icon: "CS", label: "Class Schedule" },
  { icon: "AT", label: "Attendance" },
  { icon: "GS", label: "Grade Sheet" },
  { icon: "CA", label: "Course Advisor" },
  { icon: "BL", label: "Billing" },
];

const facultyMenu = [
  "Dashboard",
  "Assigned Sections",
  "Student Roster",
  "Record Attendance",
  "Grade Entry",
  "Payment History",
  "Change History",
].map((label) => ({
  icon: "FC",
  label,
}));

const adminMenu = [
  { icon: "AD", label: "Admin Workspace" },
  { icon: "AH", label: "Activity History" },

  ...studentMenu.map((item) => ({
    ...item,
    label: `Student: ${item.label}`,
  })),

  ...facultyMenu.map((item) => ({
    ...item,
    label: `Faculty: ${item.label}`,
  })),
];

const menus = {
  Student: studentMenu,
  Faculty: facultyMenu,
  Admin: adminMenu,
};

const initials = {
  Student: "DS",
  Faculty: "DF",
  Admin: "DA",
};



export default function App() {
  const {
    data,
    role,
    changeRole: changePortalRole,
    selectedStudentId,
    selectedFacultyId,
    selectStudent,
    selectFaculty,
  } = usePortal();
  const [activePage, setActivePage] = useState("Dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  function changeRole(nextRole) {
    changePortalRole(nextRole);
    setActivePage(
      nextRole === "Admin" ? "Admin Workspace" : "Dashboard"
    );
    setSidebarOpen(false);
  }

  function renderContent() {
    const isAdmin = role === "Admin";

    if (isAdmin && activePage === "Activity History") {
      return <CentralActivityHistory />;
    }

    if (isAdmin && activePage === "Admin Workspace") {
      return <AdminPortal />;
    }

    const isFacultyPage =
      role === "Faculty" ||
      (isAdmin && activePage.startsWith("Faculty: "));

    const page = isAdmin
      ? activePage.replace(/^(Student|Faculty): /, "")
      : activePage;

    if (isFacultyPage) {
      if (["Record Attendance", "Grade Entry", "Change History"].includes(page)) {
        const facultyId = isAdmin ? selectedFacultyId : "F001";

        return (
          <FacultyAcademic
            key={`${facultyId}:${page}`}
            page={page}
            facultyId={facultyId}
          />
        );
      }
      if (["Dashboard", "Assigned Sections", "Student Roster"].includes(page)) {
        const facultyId = isAdmin ? selectedFacultyId : "F001";

        return (
          <FacultyOverview
            key={`${facultyId}:${page}`}
            page={page}
            facultyId={facultyId}
          />
        );
      }
      if (page === "Payment History") {
        const facultyId = isAdmin ? selectedFacultyId : "F001";

        const selectedFaculty = data.faculty.find(
          (item) => item.id === facultyId
        );

        return (
          <FacultyPaymentHistory
            key={facultyId}
            facultyName={selectedFaculty?.name || "Faculty"}
            payments={data.facultyPayments.filter(
              (payment) => payment.facultyId === facultyId
            )}
          />
        );
      }
      return <p>Unknown faculty page.</p>;
    }

    switch (page) {
      case "Dashboard":
        return <StudentDashboard />;

      case "Course Catalog":
        return <CourseCatalog />;

      case "Registration":
        return <SharedRegistration key={isAdmin ? selectedStudentId : "2026001"} studentId={isAdmin ? selectedStudentId : "2026001"} />;

      case "Class Schedule":
        return <ClassSchedule />;

      case "Attendance":
        return (
          <StudentAttendance
            liveRecords={getStudentAttendance(data, isAdmin ? selectedStudentId : "2026001")}
          />
        );

      case "Grade Sheet":
        return (
          <StudentGradeSheet
            publishedRecords={getStudentGrades(data, isAdmin ? selectedStudentId : "2026001")}
          />
        );

      case "Course Advisor":
        return <CourseAdvisor key={isAdmin ? selectedStudentId : "2026001"} />;

      case "Billing":
        return <SharedBilling studentId={isAdmin ? selectedStudentId : "2026001"} />;

      default:
        return <StudentDashboard />;
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800">
      {/* Sidebar */}
      <aside
        id="portal-sidebar"
        className={`fixed inset-y-0 left-0 z-30 flex w-64 flex-col bg-slate-950 text-white transition-transform duration-300 lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="border-b border-slate-800 px-6 py-6">
          <h1 className="text-xl font-bold text-cyan-400">
            NORTHSTAR
          </h1>

          <p className="mt-1 text-xs text-slate-400">
            University Portal
          </p>
        </div>

        <nav
          aria-label={`${role} navigation`}
          className="flex-1 space-y-2 overflow-y-auto p-4"
        >
          {menus[role].map((item) => (
            <button
              key={item.label}
              type="button"
              aria-current={
                activePage === item.label ? "page" : undefined
              }
              onClick={() => {
                setActivePage(item.label);
                setSidebarOpen(false);
              }}
              className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm transition ${
                activePage === item.label
                  ? "bg-cyan-500 font-semibold text-slate-950"
                  : "text-slate-300 hover:bg-slate-800"
              }`}
            >
              <span aria-hidden="true" className="text-lg">
                {item.icon}
              </span>

              {item.label}
            </button>
          ))}
        </nav>

        <div className="border-t border-slate-800 p-5">
          <p className="text-sm font-semibold">
            {role} Portal
          </p>

          <p className="text-xs text-slate-400">
            Academic Management System
          </p>
        </div>
      </aside>

      {/* Mobile overlay */}
      {sidebarOpen && (
        <button
          type="button"
          aria-label="Close sidebar"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-20 bg-black/50 lg:hidden"
        />
      )}

      {/* Main area */}
      <div className="lg:ml-64">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 py-4 shadow-sm md:px-8">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="text-2xl lg:hidden"
              aria-label="Open sidebar"
              aria-controls="portal-sidebar"
              aria-expanded={sidebarOpen}
            >
              {"\u2630"}</button>

            <div>
              <h2 className="text-xl font-bold">
                {activePage}
              </h2>

              <p className="text-xs text-slate-500">
                Northstar University Portal
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <label className="text-xs text-slate-500">
              Demo role
              <select
                aria-label="Demo role"
                className="ml-2 rounded-lg border border-slate-300 bg-white p-2 text-sm text-slate-800"
                value={role}
                onChange={(event) =>
                  changeRole(event.target.value)
                }
              >
                <option value="Student">Student</option>
                <option value="Faculty">Faculty</option>
                <option value="Admin">Admin</option>
              </select>
            </label>

            <span className="hidden text-sm text-slate-600 sm:block">
              Demo {role}
            </span>

            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-cyan-100 font-bold text-cyan-700">
              {initials[role]}
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-7xl p-5 md:p-8">


          {role === "Admin" && /^(Student|Faculty): /.test(activePage) && (
  <section className="mb-6 rounded-2xl border border-cyan-200 bg-white p-5 shadow-sm">
    <h3 className="font-bold text-slate-900">
      Admin Access Control
    </h3>

    <p className="mt-1 text-sm text-slate-500">
      Select a user context without changing your Admin identity.
    </p>

    {activePage.startsWith("Student: ") && (
      <label className="mt-4 block text-sm font-semibold">
        Select Student
        <select
          className="mt-2 block w-full rounded-xl border border-slate-300 p-3"
          value={selectedStudentId}
          onChange={(e) => selectStudent(e.target.value)}
        >
          {data.students.map((student) => (
            <option key={student.id} value={student.id}>
              {student.id} - {student.name}
            </option>
          ))}
        </select>
      </label>
    )}

    {activePage.startsWith("Faculty: ") && (
      <label className="mt-4 block text-sm font-semibold">
        Select Faculty
        <select
          className="mt-2 block w-full rounded-xl border border-slate-300 p-3"
          value={selectedFacultyId}
          onChange={(e) => selectFaculty(e.target.value)}
        >
          {data.faculty.map((faculty) => (
            <option key={faculty.id} value={faculty.id}>
              {faculty.id} - {faculty.name}
            </option>
          ))}
        </select>
      </label>
    )}

    <p className="mt-4 text-xs font-semibold text-cyan-700">
      Acting Role: Admin | Actor ID: A001
    </p>
    <p className="mt-2 text-xs text-amber-700">
      Actions use shared demo records and retain Admin identity.
    </p>
  </section>
)}

{renderContent()}
        </main>
      </div>
    </div>
  );
}
