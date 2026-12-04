import { useState, useEffect } from "react";
import { testBackendConnection } from "./api/testConnection";

import FacultyPortal from "./pages/FacultyPortal";
import AdminPortal from "./pages/AdminPortal";

import StudentDashboard from "./pages/StudentDashboard";
import CourseCatalog from "./pages/CourseCatalog";
import CourseRegistration from "./pages/CourseRegistration";
import ClassSchedule from "./pages/ClassSchedule";
import CourseAdvisor from "./pages/CourseAdvisor";
import StudentBilling from "./pages/StudentBilling";
import StudentAttendance from "./pages/StudentAttendance";
import StudentGradeSheet from "./pages/StudentGradeSheet";

import {
  emptyRecords,
  studentAttendance,
  studentGrades,
} from "./services/faculty";

const studentMenu = [
  { icon: "▦", label: "Dashboard" },
  { icon: "▤", label: "Course Catalog" },
  { icon: "✎", label: "Registration" },
  { icon: "▦", label: "Class Schedule" },
  { icon: "✓", label: "Attendance" },
  { icon: "▤", label: "Grade Sheet" },
  { icon: "✦", label: "Course Advisor" },
  { icon: "▣", label: "Billing" },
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
  icon: "▤",
  label,
}));

const adminMenu = [
  { icon: "▦", label: "Admin Workspace" },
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

const storageKey = "northstar.faculty.v1";

export default function App() {

  const [role, setRole] = useState("Student");
  const [activePage, setActivePage] = useState("Dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [storageError, setStorageError] = useState("");

  const [records, setRecords] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));

      if (
        saved &&
        saved.sessions &&
        saved.grades &&
        Array.isArray(saved.history)
      ) {
        return saved;
      }

      return emptyRecords();
    } catch {
      return emptyRecords();
    }
  });
  const [apiStatus, setApiStatus] = useState("checking");
  const [apiMessage, setApiMessage] = useState(
    "Checking database connection..."
  );
  useEffect(() => {
    testBackendConnection()
      .then((data) => {
        setApiStatus("connected");
        setApiMessage(
          `${data.message} Database: ${data.database}`
        );
      })
      .catch((error) => {
        setApiStatus("error");
        setApiMessage(error.message);
      });
  }, []);

  function commit(next) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      setStorageError(
        "Browser storage is unavailable. Changes were not saved."
      );

      throw new Error(
        "Could not save. Enable browser storage and try again."
      );
    }

    setStorageError("");
    setRecords(next);
  }

  function changeRole(nextRole) {
    setRole(nextRole);
    setActivePage(
      nextRole === "Admin" ? "Admin Workspace" : "Dashboard"
    );
    setSidebarOpen(false);
  }

  function renderContent() {
    if (role === "Admin") {
      return <AdminPortal />;
    }

    if (role === "Faculty") {
      return (
        <FacultyPortal
          key={activePage}
          page={activePage}
          records={records}
          commit={commit}
        />
      );
    }

    switch (activePage) {
      case "Dashboard":
        return <StudentDashboard />;

      case "Course Catalog":
        return <CourseCatalog />;

      case "Registration":
        return <CourseRegistration />;

      case "Class Schedule":
        return <ClassSchedule />;

      case "Attendance":
        return (
          <StudentAttendance
            liveRecords={studentAttendance(records)}
          />
        );

      case "Grade Sheet":
        return (
          <StudentGradeSheet
            publishedRecords={studentGrades(records)}
          />
        );

      case "Course Advisor":
        return <CourseAdvisor />;

      case "Billing":
        return <StudentBilling />;

      default:
        return <StudentDashboard />;
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800">
      {/* Sidebar */}
      <aside
        id="portal-sidebar"
        className={`fixed inset-y-0 left-0 z-30 flex w-64 flex-col bg-slate-950 text-white transition-transform duration-300 lg:translate-x-0 ${sidebarOpen ? "translate-x-0" : "-translate-x-full"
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
              className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm transition ${activePage === item.label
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
              ☰
            </button>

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

          <div
            className={`mb-5 rounded-xl p-4 text-sm ${apiStatus === "connected"
                ? "bg-green-100 text-green-800"
                : apiStatus === "error"
                  ? "bg-red-100 text-red-800"
                  : "bg-yellow-100 text-yellow-800"
              }`}
          >
            <strong>Database Status: </strong>
            {apiMessage}
          </div>

          {storageError && (
            <p
              role="alert"
              className="mb-4 rounded-lg bg-red-50 p-4 text-red-800"
            >
              {storageError}
            </p>
          )}

          {renderContent()}
        </main>
      </div>
    </div>
  );
}