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

export const menus = {
  Student: studentMenu.filter(item =>
    !["Course Catalog", "Registration"].includes(item.label)
  ),
  Faculty: facultyMenu,
  Admin: adminMenu,
};
