import { request } from "./services/authService";
import PasswordForm from "./pages/PasswordForm";
import FacultyPaymentHistory from "./pages/FacultyPaymentHistory";
import { useAuth } from "./hooks/useAuth.js";
import { Component, useState } from "react";
import { usePortal } from "./context/usePortal.js";

import FacultyProfile from "./pages/FacultyProfile.jsx";
import FacultyOverview from "./pages/FacultyOverview";
import FacultyAcademic from "./pages/FacultyAcademic";

import {
  getStudentAttendance,
  getStudentGrades,
} from "./services/portalSelectors.js";

import AdminCoursePlanning from "./pages/AdminCoursePlanning";
import AdminPortal from "./pages/AdminPortal";
import CentralActivityHistory from "./pages/CentralActivityHistory.jsx";
import PortalProfile from "./pages/PortalProfile.jsx";

import StudentDashboard from "./pages/StudentDashboard";
import StudentSemesterHistory from "./pages/StudentSemesterHistory.jsx";
import { Finder } from "./pages/Rooms";
import CourseCatalog from "./pages/CourseCatalog";
import SharedRegistration from "./pages/SharedRegistration.jsx";
import ClassSchedule from "./pages/ClassSchedule";
import SharedBilling from "./pages/SharedBilling.jsx";
import StudentAttendance from "./pages/StudentAttendance";
import StudyMaterials from "./pages/StudyMaterials";
import StudentGradeSheet from "./pages/StudentGradeSheet";

import LoginPage from "./pages/LoginPage.jsx";

// Student navigation menu
const studentMenu = [
  { icon: "DB", label: "Dashboard" },
  { icon: "PF", label: "Profile" },
  { icon: "CC", label: "Course Catalog" },
  { icon: "RG", label: "Registration" },
  { icon: "RF", label: "Campus Room Finder" },
  { icon: "CS", label: "Class Schedule" },
  { icon: "AT", label: "Attendance" },
  { icon: "SM", label: "Study Materials" },
  { icon: "GS", label: "Grade Sheet" },
  { icon: "SH", label: "Semester History" },
  { icon: "BL", label: "Billing" },
];

// Faculty navigation menu
const facultyMenu = [
  "Dashboard", "My Courses", "Class Routine", "Attendance Management",
  "Grade Management", "Study Materials", "Semester History", "Payments", "Profile",
  "Student Roster", "Campus Room Finder",
].map(label => ({
  icon: "FC",
  label,
}));

// Admin navigation menu
const adminMenu = [
  { icon: "AD", label: "Admin Workspace" },
  { icon: "AH", label: "Activity History" },

  ...studentMenu.filter(item => item.label !== "Study Materials").map(item => ({
    ...item,
    label: `Student: ${item.label}`,
  })),

  { icon: "CA", label: "Student: Course Advisor" },

  ...facultyMenu.filter(item => item.label !== "Study Materials").map(item => ({
    ...item,
    label: `Faculty: ${item.label}`,
  })),
];

const menus = {
  Student: studentMenu.filter(item =>
    !["Course Catalog", "Registration"].includes(item.label)
  ),
  Faculty: facultyMenu,
  Admin: adminMenu,
};

// Main application
export default function App() {
  const {
    data,
    loadError,
    refresh,
    refreshing,
  } = usePortal();

  const {
    user,
    authLoading,
    isAuthenticated,
    signIn,
    signOut,
  } = useAuth();

  // Authentication loading
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center" role="status">

          <h1 className="text-xl font-bold text-slate-900">
            NORTHSTAR
          </h1>

          <p className="mt-2 text-slate-500">
            Checking your session...
          </p>

        </div>
      </div>
    );
  }

  // Login page
  if (!isAuthenticated) {
    return <LoginPage onLogin={signIn} />;
  }

  // Portal data loading
  if (!data) {
    return (
      <div className="min-h-screen grid place-items-center bg-slate-50 p-5">

        <div className="text-center">

          <p role={loadError ? "alert" : "status"}>
            {loadError || "Loading portal records..."}
          </p>

          <div className="mt-4 flex flex-wrap justify-center gap-2">

            {loadError && (
              <button
                type="button"
                className="rounded-lg bg-slate-900 px-4 py-2 text-white disabled:opacity-50"
                onClick={refresh}
                disabled={refreshing}
                aria-busy={refreshing}
              >
                {refreshing ? "Retrying..." : "Retry"}
              </button>
            )}

            <button
              type="button"
              className="rounded-lg border border-slate-300 bg-white px-4 py-2"
              onClick={signOut}
            >
              Back to Login
            </button>

            <button
              type="button"
              className="rounded-lg border border-slate-300 bg-white px-4 py-2"
              onClick={signOut}
            >
              Logout
            </button>

          </div>

        </div>

      </div>
    );
  }

  return (
    <PortalApp key={`${user.role}:${user.id}`} />
  );
}

// Error boundary
class PortalPageBoundary extends Component {
  state = {
    failed: false,
  };

  static getDerivedStateFromError() {
    return {
      failed: true,
    };
  }

  componentDidCatch(error, info) {
    console.error(
      "Northstar page rendering failed",
      error.name,
      info.componentStack
    );
  }

  render() {
    if (!this.state.failed) {
      return this.props.children;
    }

    return (
      <div
        role="alert"
        className="rounded-xl bg-red-50 p-3 text-sm text-red-800"
      >

        This page could not be displayed.
        You can retry it or open another page.

        {" "}

        <button
          type="button"
          className="font-semibold underline"
          onClick={() =>
            this.setState({ failed: false })
          }
        >
          Retry page
        </button>

      </div>
    );
  }
}

function PortalPageContent({ render }) {
  return render();
}

// Main portal workspace
export function PortalApp() {
  const { signOut } = useAuth();

  const {
    data,
    loadError,
    refresh,
    refreshing,
    role,
    actor,
    selectedStudentId,
    selectedFacultyId,
    selectStudent,
    selectFaculty,
  } = usePortal();

  const [historyRole, setHistoryRole] = useState("");
  const [initialSection, setInitialSection] = useState("");
  const [activePage, setActivePage] = useState(
    () => role === "Admin"
      ? "Admin Workspace"
      : "Dashboard"
  );

  const [sidebarOpen, setSidebarOpen] =
    useState(false);

  // Render role-specific content
  function renderContent() {
    const isAdmin = role === "Admin";

    // Admin activity history
    if (
      isAdmin &&
      activePage === "Activity History"
    ) {
      return <CentralActivityHistory initialRole={historyRole} />;
    }

    // Admin workspace
    if (
      isAdmin &&
      activePage === "Admin Workspace"
    ) {
      return <AdminPortal history={role=>{setHistoryRole(role);setActivePage("Activity History");}} />;
    }

    if (isAdmin && activePage === "Student: Course Advisor") {
      return <AdminCoursePlanning key={selectedStudentId} />;
    }

    // Determine whether this is a faculty page
    const isFacultyPage =
      role === "Faculty" ||
      (
        isAdmin &&
        activePage.startsWith("Faculty: ")
      );

    const page = isAdmin
      ? activePage.replace(
          /^(Student|Faculty): /,
          ""
        )
      : activePage;

    // =====================================
    // FACULTY PORTAL
    // =====================================

    if (page === "Study Materials") return <StudyMaterials initialSection={initialSection} faculty={isFacultyPage} />;
    if (page === "Campus Room Finder") {
      return <Finder title={page} facultyId={isFacultyPage ? selectedFacultyId : undefined} />;
    }
    if (isFacultyPage) {

      if (page === "Payments") return <FacultyPaymentHistory
        facultyName={data.faculty.find(f => f.id === selectedFacultyId)?.name}
        payments={data.facultyPayments.filter(p => p.facultyId === selectedFacultyId)} />;
      // Updated Faculty Profile
      if (page === "Profile") {
        return (
          <><FacultyProfile
            key={selectedFacultyId}
            profile={data.faculty.find(
              item => item.id === selectedFacultyId
            )}
          />{!isAdmin && <PasswordForm/>}</>
        );
      }

      // Faculty academic activities
      if (
        [
          "Attendance Management",
          "Grade Management",
        ].includes(page)
      ) {
        const facultyId = selectedFacultyId;

        return (
          <FacultyAcademic initialSection={initialSection}
            key={`${facultyId}:${page}`}
            page={page}
            facultyId={facultyId}
          />
        );
      }

      // Faculty dashboard and semester history
      if (
        [
          "Dashboard",
          "My Courses", "Class Routine",
          "Semester History",
          "Student Roster",
        ].includes(page)
      ) {
        const facultyId = selectedFacultyId;

        return (
          <FacultyOverview
            openSection={(target, id) => {
              setInitialSection(id);
              setActivePage((isAdmin ? "Faculty: " : "") + target);
            }}
            key={`${facultyId}:${page}`}
            page={page}
            facultyId={facultyId}
          />
        );
      }

      return (
        <p>Unknown faculty page.</p>
      );
    }

    // =====================================
    // STUDENT PORTAL
    // =====================================

    switch (page) {

      case "Dashboard":
        return <StudentDashboard />;

      case "Profile":
        return (
          <><PortalProfile
            profile={data.students.find(
              item => item.id === selectedStudentId
            )}
          />{!isAdmin && <PasswordForm/>}</>
        );

      case "Course Catalog":
        return isAdmin ? <CourseCatalog /> : <StudentDashboard />;

      case "Registration":
        if (!isAdmin) return <StudentDashboard />;
        return (
          <SharedRegistration
            key={selectedStudentId}
            studentId={selectedStudentId}
          />
        );

      case "Class Schedule":
        return <ClassSchedule />;

      case "Attendance":
        return (
          <StudentAttendance
            liveRecords={getStudentAttendance(
              data,
              selectedStudentId
            )}
          />
        );

      case "Semester History":
        return <StudentSemesterHistory key={selectedStudentId} />;

      case "Grade Sheet":
        return (
          <StudentGradeSheet
            publishedRecords={getStudentGrades(
              data,
              selectedStudentId
            )}
            summary={data.academicSummaries?.find(
              item =>
                item.studentId === selectedStudentId
            )}
          />
        );

      case "Billing":
        return (
          <SharedBilling
            studentId={selectedStudentId}
          />
        );

      default:
        return <StudentDashboard />;
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800">

      {/* ================================= */}
      {/* SIDEBAR */}
      {/* ================================= */}

      <aside
        id="portal-sidebar"
        className={`fixed inset-y-0 left-0 z-30 flex w-64 flex-col bg-slate-950 text-white transition-transform duration-300 lg:translate-x-0 ${
          sidebarOpen
            ? "translate-x-0"
            : "-translate-x-full"
        }`}
      >

        {/* University branding */}
        <div className="border-b border-slate-800 px-6 py-6">

          <h1 className="text-xl font-bold text-cyan-400">
            NORTHSTAR
          </h1>

          <p className="mt-1 text-xs text-slate-400">
            University Portal
          </p>

        </div>

        {/* Navigation menu */}
        <nav
          aria-label={`${role} navigation`}
          className="flex-1 space-y-2 overflow-y-auto p-4"
        >

          {menus[role].map(item => (

            <button
              key={item.label}
              type="button"
              aria-current={
                activePage === item.label
                  ? "page"
                  : undefined
              }
              onClick={() => {
                if (role==="Student" && activePage!==item.label &&
                  ["Attendance","Grade Sheet","Semester History","Class Schedule"].includes(item.label)) {
                  void request("/student/views",{method:"POST",body:JSON.stringify({page:item.label})})
                    .catch(()=>console.warn("Activity could not be recorded."));
                }
                setHistoryRole("");
                setInitialSection("");
                setActivePage(item.label);
                setSidebarOpen(false);

                if (
                  role !== "Admin" && item.label !== activePage &&
                  !refreshing
                ) {
                  void refresh();
                }
              }}
              className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm transition ${
                activePage === item.label
                  ? "bg-cyan-500 font-semibold text-slate-950"
                  : "text-slate-300 hover:bg-slate-800"
              }`}
            >

              <span
                aria-hidden="true"
                className="text-lg"
              >
                {item.icon}
              </span>

              {item.label}

            </button>

          ))}

          {role === "Faculty" && <button type="button" onClick={signOut}
            className="w-full rounded-lg px-4 py-3 text-left font-semibold text-white hover:bg-slate-800">Logout</button>}
        </nav>

        {/* Sidebar footer */}
        <div className="border-t border-slate-800 p-5">

          <p className="text-sm font-semibold">
            {role} Portal
          </p>

          <p className="text-xs text-slate-400">
            Academic Management System
          </p>

        </div>

      </aside>

      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <button
          type="button"
          aria-label="Close sidebar"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-20 bg-black/50 lg:hidden"
        />
      )}

      {/* ================================= */}
      {/* MAIN CONTENT */}
      {/* ================================= */}

      <div className="lg:ml-64">

        {/* Top navigation header */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 py-4 shadow-sm md:px-8">

          <div className="flex items-center gap-4">

            {/* Mobile menu button */}
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="text-2xl lg:hidden"
              aria-label="Open sidebar"
              aria-controls="portal-sidebar"
              aria-expanded={sidebarOpen}
            >
              {"\u2630"}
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

          {/* User information */}
          <div className="flex items-center gap-3">

            <div className="text-right">

              <p className="text-sm font-semibold">
                {actor.name || actor.id}
              </p>

              <p className="text-xs text-slate-500">
                {actor.role}
              </p>

            </div>

            {/* Logout button */}
            {role !== "Faculty" && <button
              type="button"
              onClick={signOut}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              Logout
            </button>}

            {/* User avatar */}
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-cyan-100 font-bold text-cyan-700">

              {(actor.name || actor.id)
                .trim()
                .split(/\s+/)
                .slice(0, 2)
                .map(part => part[0])
                .join("")
                .toUpperCase()}

            </div>

          </div>

        </header>

        {/* Page content */}
        <main className="mx-auto w-full max-w-[110rem] p-5 md:p-8">

          {/* API loading error */}
          {loadError && (
            <div
              role="alert"
              className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-800"
            >

              {loadError}

              {" "}

              <button
                type="button"
                className="font-semibold underline"
                onClick={refresh}
                disabled={refreshing}
              >
                Retry
              </button>

            </div>
          )}

          {/* ================================= */}
          {/* ADMIN ACCESS CONTROL */}
          {/* ================================= */}

          {role === "Admin" &&
            /^(Student|Faculty): /.test(activePage) && (

              <section className="mb-6 rounded-2xl border border-cyan-200 bg-white p-5 shadow-sm">

                <h3 className="font-bold text-slate-900">
                  Admin Access Control
                </h3>

                <p className="mt-1 text-sm text-slate-500">
                  Select a user context without changing
                  your Admin identity.
                </p>

                {/* Select student context */}
                {activePage.startsWith("Student: ") && (

                  <label className="mt-4 block text-sm font-semibold">

                    Select Student

                    <select
                      className="mt-2 block w-full rounded-xl border border-slate-300 p-3"
                      value={selectedStudentId}
                      onChange={event =>
                        selectStudent(event.target.value)
                      }
                    >

                      {data.students.map(student => (

                        <option
                          key={student.id}
                          value={student.id}
                        >
                          {student.id} - {student.name}
                        </option>

                      ))}

                    </select>

                  </label>

                )}

                {/* Select faculty context */}
                {activePage.startsWith("Faculty: ") && (

                  <label className="mt-4 block text-sm font-semibold">

                    Select Faculty

                    <select
                      className="mt-2 block w-full rounded-xl border border-slate-300 p-3"
                      value={selectedFacultyId}
                      onChange={event =>
                        selectFaculty(event.target.value)
                      }
                    >

                      {data.faculty.map(faculty => (

                        <option
                          key={faculty.id}
                          value={faculty.id}
                        >
                          {faculty.id} - {faculty.name}
                        </option>

                      ))}

                    </select>

                  </label>

                )}

                <p className="mt-4 text-xs font-semibold text-cyan-700">
                  Acting Role: {actor.role}
                  {" | "}
                  Actor ID: {actor.id}
                </p>

                <p className="mt-2 text-xs text-amber-700">
                  Changes are recorded under your Admin identity.
                </p>

              </section>

            )}

          {/* Render selected page */}
          <PortalPageBoundary
            key={`${activePage}:${selectedStudentId}:${selectedFacultyId}`}
          >

            <PortalPageContent
              render={renderContent}
            />

          </PortalPageBoundary>

        </main>

      </div>

    </div>
  );
}
