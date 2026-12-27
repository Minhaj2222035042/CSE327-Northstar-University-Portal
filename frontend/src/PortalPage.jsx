import PasswordForm from "./pages/PasswordForm";
import FacultyPaymentHistory from "./pages/FacultyPaymentHistory";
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


export default function PortalPage({ activePage, setActivePage, historyRole, setHistoryRole, initialSection, setInitialSection }) {
  const {data, role, selectedFacultyId, selectedStudentId} = usePortal();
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
