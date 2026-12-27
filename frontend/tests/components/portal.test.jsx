// @vitest-environment jsdom
import { afterEach, expect, test, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import userEvent from "@testing-library/user-event";
import AuthProvider from "../../src/context/AuthContext.jsx";
import AuthenticatedPortalRoot from "../../src/AuthenticatedPortalRoot.jsx";
import LoginPage from "../../src/pages/LoginPage.jsx";
import { PortalContext } from "../../src/context/portalContext.js";
import CourseRegistration from "../../src/pages/CourseRegistration.jsx";
import FacultyAcademic from "../../src/pages/FacultyAcademic.jsx";
import FacultyPaymentHistory from "../../src/pages/FacultyPaymentHistory.jsx";
import StudentBilling from "../../src/pages/StudentBilling.jsx";

const student = { id: "QA-STUDENT", name: "Fictional Student", role: "Student" };
const faculty = { id: "QA-FACULTY", name: "Fictional Faculty", role: "Faculty" };
const admin = { id: "QA-ADMIN", name: "Fictional Admin", role: "Admin" };
const section = {
  id: "QA-1", code: "QA101", title: "Quality Assurance", credits: 3, section: "1",
  capacity: 20, enrolled: 1, active: true, courseActive: true, facultyId: faculty.id,
  semester: "QA Term", schedule: "Mon 10:00 AM",
};

function snapshot() {
  return {
    version: 2, students: [student], faculty: [faculty], sections: [section],
    courses: [{ code: section.code, title: section.title, credits: 3, active: true }],
    enrollments: [{ studentId: student.id, sectionId: section.id }],
    enrollmentHistory: [], attendance: [{ sectionId: section.id, date: "2025-01-15", marks: { [student.id]: "Present" } }],
    draftGrades: [], publishedGrades: [], studentPayments: [], studentInvoices: [],
    facultyPayments: [], activityHistory: [], advisorRules: [],
    capabilities: { enrollmentDrops: true, courseAvailability: true, invoices: true },
  };
}

function reply(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}
const success = fields => reply({ success: true, ...fields });
const failure = (message, status) => reply({ success: false, message }, status);

function mount(api) {
  const fetch = vi.fn((url, options) => {
    const path = new URL(url).pathname;
    return path.endsWith("-summary") ? success({ rows: [] }) : api(path, options);
  });
  vi.stubGlobal("fetch", fetch);
  render(<AuthProvider><AuthenticatedPortalRoot /></AuthProvider>);
  return { user: userEvent.setup(), fetch };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

test("login validates blank ID and displays a rejected sign-in", async () => {
  const signIn = vi.fn().mockRejectedValue(new Error("Invalid credentials"));
  const user = userEvent.setup();
  render(<LoginPage onLogin={signIn} />);
  await user.type(screen.getByLabelText("University ID"), "   ");
  await user.type(screen.getByLabelText("Password"), "fictional");
  await user.click(screen.getByRole("button", { name: "Sign In" }));
  expect(screen.getByRole("alert")).toHaveTextContent("Please enter your ID");
  expect(signIn).not.toHaveBeenCalled();
  await user.clear(screen.getByLabelText("University ID"));
  await user.type(screen.getByLabelText("University ID"), student.id);
  expect(screen.queryByLabelText("Role")).toBeNull();
  await user.click(screen.getByRole("button", { name: "Sign In" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Invalid credentials");
  expect(signIn).toHaveBeenCalledWith({ userId: student.id, password: "fictional" });
});

test("guest session restoration guards the dashboard and rejects unexpected account roles", async () => {
  const { fetch } = mount(() => success({ user: { ...student, role: "Other" } }));
  expect(screen.getByRole("status")).toHaveTextContent("Checking your session");
  expect(await screen.findByRole("button", { name: "Sign In" })).toBeVisible();
  expect(fetch).toHaveBeenCalledTimes(1);
});

test("a successful fresh sign-in shows pending feedback and opens the account's role", async () => {
  let finish;
  const signIn = new Promise(resolve => { finish = resolve; });
  const { user } = mount(path => {
    if (path === "/api/auth/me") return failure("Sign in to continue.", 401);
    if (path === "/api/auth/login") return signIn;
    return success({ data: snapshot() });
  });
  await user.type(await screen.findByLabelText("University ID"), faculty.id);
  await user.type(screen.getByLabelText("Password"), "fictional");
  await user.click(screen.getByRole("button", { name: "Sign In" }));
  expect(screen.getByRole("button", { name: "Signing in..." })).toBeDisabled();
  finish(success({ user: faculty }));
  expect(await screen.findByRole("navigation", { name: "Faculty navigation" })).toBeVisible();
});

test("dashboard error allows Retry and Back to Login even when logout fails", async () => {
  let attempts = 0;
  const { user, fetch } = mount(async path => {
    if (path === "/api/auth/me") return success({ user: student });
    if (path.endsWith("/logout")) return failure("Offline", 503);
    attempts++;
    return failure("The portal could not complete the request.", 503);
  });
  expect(await screen.findByRole("alert")).toHaveTextContent("could not complete the request");
  await user.click(screen.getByRole("button", { name: "Retry", exact: true }));
  expect(attempts).toBe(2);
  await user.click(screen.getByRole("button", { name: "Back to Login" }));
  expect(await screen.findByRole("button", { name: "Sign In" })).toBeVisible();
  expect(fetch.mock.calls.some(([url]) => url.endsWith("/logout"))).toBe(true);
  expect(localStorage.getItem("northstar.auth.signedOut")).toBe("1");
});

test("advisor shows local analysis, calculator and separate generic AI advice", async () => {
  const { user } = mount((path, options) => {
    if (path === "/api/auth/me") return success({ user: student });
    if (path === "/api/student/ai/analysis") return success({ summary: "Focus on QA101", cgpa: "3.00" });
    if (path === "/api/student/ai/target-cgpa") {
      expect(JSON.parse(options.body)).toEqual({ target: 3.5, credits: 12 });
      return success({ message: "Minimum GPA 3.75" });
    }
    if (path === "/api/student/ai/chat") return success({ local: ["Local plan"], ai: "Practice retrieval" });
    return success({ data: snapshot() });
  });
  expect(await screen.findByText(/Focus on QA101/)).toBeVisible();
  await user.type(screen.getByLabelText("Target CGPA"), "3.5");
  await user.type(screen.getByLabelText("Next semester credits"), "12");
  await user.click(screen.getByText("Calculate GPA"));
  expect(await screen.findByText("Minimum GPA 3.75")).toBeVisible();
  await user.type(screen.getByLabelText("Study question"), "Exams?");
  await user.click(screen.getByText("Ask AI"));
  expect(await screen.findByText("Practice retrieval")).toBeVisible();
  expect(screen.getByText("Local plan")).toBeVisible();
});

test("retry replaces a failed response and session expiry returns to login", async () => {
  const results = [success({ data: {} }), success({ data: snapshot() }), failure("Expired", 401)];
  const { user } = mount(path => path === "/api/auth/me" ? success({ user: student })
    : path === "/api/student/ai/analysis" ? success({}) : results.shift());
  expect(await screen.findByRole("alert")).toHaveTextContent("incomplete dashboard data");
  await user.click(screen.getByRole("button", { name: "Retry", exact: true }));
  expect(await screen.findByRole("heading", { name: /Welcome, Fictional Student/ })).toBeVisible();
  window.dispatchEvent(new Event("focus"));
  expect(await screen.findByRole("button", { name: "Sign In" })).toBeVisible();
});

test("student pages render scoped records, include semester history and hide registration and catalog", async () => {
  const data = snapshot();
  data.studentInvoices = [{ id: "INV", studentId: student.id, amount: 650, status: "Pending", description: "Tuition" }];
  const { user } = mount(path => path === "/api/auth/me" ? success({ user: student }) : success({ data }));
  expect(await screen.findByRole("heading", { name: /Welcome, Fictional Student/ })).toBeVisible();
  expect(await screen.findByRole("heading", { name: "Attendance Summary - QA Term" })).toBeVisible();
  expect(screen.getByRole("heading", { name: "Result Summary" })).toBeVisible();
  expect(screen.getByText("100.0%")).toBeVisible();
  expect(screen.queryByRole("button", { name: /Admin Workspace/ })).toBeNull();
  expect(screen.queryByText(/course advisor|recommendations/i)).toBeNull();
  const navigate = name => user.click(screen.getByRole("button", { name }));
  expect(screen.queryByRole("button", { name: /Course Catalog|Registration/ })).toBeNull();
  for (const [menu, content] of [
    [/Semester History/, /Semester History/], [/Class Schedule/, /Class Schedule/],
    [/Attendance/, /Attendance/], [/Grade Sheet/, /Grade Sheet/],
    [/Campus Room Finder/, /Campus Room Finder/], [/Billing/, /Billing/], [/Profile/, /Fictional Student/],
  ]) {
    await navigate(menu);
    expect(within(screen.getByRole("main")).getByRole("heading", { name: content, level: 2 })).toBeVisible();
  }
});

test("admin retains student catalog search and registration", async () => {
  const data = snapshot();
  const { user } = mount(path => path === "/api/auth/me" ? success({ user: admin }) : success({ data }));
  await user.click(await screen.findByRole("button", { name: "Student: Course Catalog" }));
  expect(screen.getByRole("heading", { name: section.title })).toBeVisible();
  await user.type(screen.getByPlaceholderText(/Search by course code/), "no match");
  expect(screen.queryByRole("heading", { name: section.title })).toBeNull();
  await user.click(screen.getByRole("button", { name: "Student: Registration" }));
  expect(within(screen.getByRole("main")).getByRole("heading", { name: /Course Registration/, level: 2 })).toBeVisible();
});

test("faculty sees assigned academic pages and can submit roster marks", async () => {
  const { user, fetch } = mount((path, options) => {
    if (path === "/api/auth/me") return success({ user: faculty });
    if (options.method === "PUT") return success({});
    return success({ data: snapshot() });
  });
  vi.spyOn(window, "confirm").mockReturnValue(true);
  expect(screen.queryByText("Change History")).toBeNull();
  await screen.findByRole("button", { name: /Attendance Management/ });
  await user.click(screen.getByRole("button", { name: /Attendance Management/ }));
  await user.click(screen.getByRole("button", { name: "Mark All Present" }));
  await user.click(screen.getByRole("button", { name: "Save Attendance" }));
  expect(await screen.findByRole("status")).toHaveTextContent("Attendance saved");
  const write = fetch.mock.calls.find(([url]) => url.endsWith("/QA-1/attendance"));
  expect(JSON.parse(write[1].body)).toMatchObject({ facultyId: faculty.id, marks: { [student.id]: "Present" } });
  expect(screen.queryByRole("button", { name: "Payment History" })).toBeNull();
  for (const name of ["My Courses", "Student Roster", "Grade Management", "Semester History"]) {
    await user.click(screen.getByRole("button", { name: new RegExp(name) }));
    expect(within(screen.getByRole("main")).getByRole("heading", { name: new RegExp(name), level: 2 })).toBeVisible();
  }
});

test("admin directory search filters records and logout restores sign-in", async () => {
  const { user } = mount(path => path === "/api/auth/me" ? success({ user: admin }) : success({ data: snapshot() }));
  const nav = await screen.findByRole("navigation", { name: "Admin pages" });
  await user.click(within(nav).getByRole("button", { name: "Students", exact: true }));
  expect(screen.getByText("Fictional Student (QA-STUDENT)")).toBeVisible();
  await user.type(screen.getByRole("textbox", { name: "Search students" }), "missing");
  expect(screen.queryByText("Fictional Student (QA-STUDENT)")).toBeNull();
  await user.click(screen.getByRole("button", { name: "Logout" }));
  expect(await screen.findByRole("button", { name: "Sign In" })).toBeVisible();
});

test("profile and billing forms send only their editable fields", async () => {
  const writes = [];
  const { user } = mount((path, options) => {
    if (path === "/api/auth/me") return success({ user: student });
    if (options.body) {
      writes.push([options.method, path, JSON.parse(options.body)]);
      return success({});
    }
    return success({ data: snapshot() });
  });
  await user.click(await screen.findByRole("button", { name: "Profile" }));
  await user.type(screen.getByLabelText("Email"), "student@example.test");
  await user.click(screen.getByRole("button", { name: "Save contact details" }));
  expect(await screen.findByRole("status")).toHaveTextContent(/saved|updated/i);
  await user.click(screen.getByRole("button", { name: "Billing" }));
  await user.type(screen.getByLabelText("Amount (BDT)"), "125.50");
  await user.type(screen.getByLabelText("Payment date"), "2025-02-01");
  await user.type(screen.getByLabelText("Transaction reference"), "QA-PAYMENT");
  await user.click(screen.getByRole("button", { name: "Submit for review" }));
  expect(await screen.findByRole("status")).toHaveTextContent(/submitted/i);
  expect(writes).toEqual([
    ["PATCH", "/api/profiles/me", { email: "student@example.test", phone: "" }],
    ["POST", "/api/students/me/payments", { amount: "125.50", date: "2025-02-01", reference: "QA-PAYMENT" }],
  ]);
});

test("standalone registration distinguishes loading from an empty catalog", () => {
  const registration = data => (
    <PortalContext.Provider value={{ data, selectedStudentId: student.id }}>
      <CourseRegistration />
    </PortalContext.Provider>
  );
  const { rerender } = render(registration(null));
  expect(screen.getByText("Loading courses from database...")).toBeVisible();
  rerender(registration({ ...snapshot(), sections: [] }));
  expect(screen.getByText("No courses found.")).toBeVisible();
});

test("standalone billing excludes another student's payments and invoices", () => {
  const data = snapshot();
  data.studentPayments = [
    { id: "p1", studentId: student.id, amount: 100, reference: "QA-OWN", status: "Verified" },
    { id: "p2", studentId: "OTHER", amount: 900, reference: "QA-PRIVATE", status: "Verified" },
  ];
  data.studentInvoices = [{ id: "i1", studentId: student.id, amount: 400, status: "Pending" }];
  render(<PortalContext.Provider value={{ data, selectedStudentId: student.id }}><StudentBilling /></PortalContext.Provider>);
  expect(screen.getByText("QA-OWN")).toBeVisible();
  expect(screen.queryByText("QA-PRIVATE")).toBeNull();
  expect(within(screen.getByText("Outstanding Balance").parentElement).getByText("BDT 400")).toBeVisible();
});

test("standalone Faculty portal reports an empty assignment list", () => {
  const data = { ...snapshot(), sections: [] };
  render(<PortalContext.Provider value={{ data, selectedFacultyId: faculty.id }}><FacultyAcademic facultyId={faculty.id} page="Attendance Management" /></PortalContext.Provider>);
  expect(screen.getByText("No assigned sections.")).toBeVisible();
});

test("a direct advisor URL leaves students on the dashboard without requesting recommendations", async () => {
  const previous = window.location.href;
  try {
    window.history.replaceState(null, "", "/course-advisor");
    const { fetch } = mount(path => path === "/api/auth/me" ? success({ user: student }) : success({ data: snapshot() }));
    expect(await screen.findByRole("heading", { name: /Welcome, Fictional Student/ })).toBeVisible();
    expect(screen.queryByText(/course advisor|recommendations/i)).toBeNull();
    expect(fetch.mock.calls.some(([url]) => String(url).includes("/recommendations"))).toBe(false);
  } finally {
    window.history.replaceState(null, "", previous);
  }
});

test("administrators retain their local planning tool", async () => {
  const { user } = mount(path => path === "/api/auth/me" ? success({ user: admin }) : success({ data: snapshot() }));
  await user.click(await screen.findByRole("button", { name: "Student: Course Advisor" }));
  expect(screen.getByRole("button", { name: "Generate Recommendations" })).toBeVisible();
});

test("activity search and role filters preserve the recorded actor and action", async () => {
  const data = snapshot();
  data.activityHistory = [
    { id: "1", actorRole: "Student", actorName: student.name, action: "Course registered", targetId: section.id, timestamp: "2025-01-15T09:00:00Z" },
    { id: "2", actorRole: "Admin", actorName: admin.name, action: "Payment verified", targetId: "PAY", timestamp: "2025-01-15T09:15:00Z" },
  ];
  const {user} = mount(path=>{
    if(path==="/api/auth/me") return success({user:admin});
    if(path==="/api/admin/activities/summary") return success({counts:{Student:1,Admin:1,total:2},options:{}});
    if(path==="/api/admin/activities") {
      const params=new URL(fetch.mock.calls.at(-1)[0]).searchParams;
      const rows=data.activityHistory.filter(r=>(!params.get("role") || params.get("role")===r.actorRole) &&
        (!params.get("search") || r.actorName.includes(params.get("search"))));
      return success({rows,total:rows.length});
    }
    return success({data});
  });
  await user.click(await screen.findByRole("button", { name: "Activity History" }));
  const activity = within(screen.getByRole("main"));
  await user.selectOptions(activity.getByRole("combobox",{name:"Role"}), "Student");
  expect(await activity.findByRole("row", { name: /Fictional Student.*Course registered/ })).toBeVisible();
  expect(activity.queryByText("Payment verified")).toBeNull();
  await user.type(activity.getByPlaceholderText("Search activity"), "missing");
  expect(await activity.findByText("No matching activity records.")).toBeVisible();
});

test("Admin section form surfaces the API conflict and keeps changes available to retry", async () => {
  const writes = [];
  const { user } = mount((path, options) => {
    if (path === "/api/auth/me") return success({ user: admin });
    if (path === "/api/admin/sections") {
      writes.push(JSON.parse(options.body));
      return writes.length === 1 ? failure("That section already exists.", 409) : success({ sectionId: "QA-2" });
    }
    return success({ data: snapshot() });
  });
  const tabs = await screen.findByRole("navigation", { name: "Admin pages" });
  await user.click(within(tabs).getByRole("button", { name: "Sections", exact: true }));
  await user.type(screen.getByLabelText("Course code"), "QA102");
  await user.type(screen.getByLabelText("Course title"), "Applied Testing");
  await user.type(screen.getByLabelText("Section", { exact: true }), "2");
  await user.click(screen.getByRole("button", { name: "Save section" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("That section already exists.");
  expect(screen.getByLabelText("Course code")).toHaveValue("QA102");
  await user.click(screen.getByRole("button", { name: "Save section" }));
  expect(await screen.findByRole("status")).toHaveTextContent("Saved to portal records.");
  expect(writes).toHaveLength(2);
  expect(writes[1]).toMatchObject({ code: "QA102", title: "Applied Testing", section: "2", capacity: "30" });
  expect(screen.getByLabelText("Course code")).toHaveValue("");
});

test("Faculty payroll filters by month and status and totals net payments", async () => {
  const data = snapshot();
  data.facultyPayments = [
    { id: "salary", facultyId: faculty.id, month: "2025-02", type: "Salary", basic: 900, allowance: 100, deduction: 50, status: "Paid" },
    { id: "bonus", facultyId: faculty.id, month: "2025-03", type: "Honorarium", basic: 300, allowance: 0, deduction: 20, status: "Pending" },
  ];
  const user = userEvent.setup();
  render(<PortalContext.Provider value={{ data, selectedFacultyId: faculty.id }}><FacultyPaymentHistory payments={data.facultyPayments} /></PortalContext.Provider>);
  expect(screen.getByRole("status")).toHaveTextContent("2 records");
  await user.selectOptions(screen.getByLabelText("Pay month"), "2025-03");
  expect(screen.getByRole("status")).toHaveTextContent(/1 records.*BDT 280/);
  await user.selectOptions(screen.getByLabelText("Payment status"), "Paid");
  expect(screen.getByText(/No payments match/)).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Clear filters" }));
  expect(screen.getByRole("status")).toHaveTextContent(/2 records.*BDT 1,230/);
});

test.each([student, faculty])("Study Materials navigation and controls for $role", async account => {
  const { user } = mount(path => {
    if (path === "/api/auth/me") return success({ user: account });
    if (path === "/api/materials") return success({
      sections: [{ section_id: "a", course_code: "QA101", section_number: "4", semester: "Spring" }],
      materials: [{ section_id: "a", material_id: "7", title: "Intro", lecture_number: "01",
        original_file_name: "intro.pdf", file_type: "application/pdf", uploaded_at: "2025-01-01" }],
    });
    return success({ data: snapshot() });
  });
  await user.click(await screen.findByRole("button", { name: /Study Materials/ }));
  expect(await screen.findByText("Intro")).toBeVisible();
  expect(screen.getByText("Preview").href).toMatch(/materials\/7\/preview$/);
  expect(Boolean(screen.queryByText("Upload"))).toBe(account.role === "Faculty");
  await user.type(screen.getByRole("searchbox"), "xyz");
  expect(screen.getByText("No matching materials.")).toBeVisible();
});

test("one advisor survives trimester changes and stays off Semester History", async () => {
  const data = snapshot();
  const current = import.meta.env.VITE_CURRENT_SEMESTER || "Fall 2026";
  data.sections = [{ ...section, semester: current },
    { ...section, id: "QA-2", code: "QA102", semester: "Summer 2025" }];
  data.enrollments.push({ studentId: student.id, sectionId: "QA-2" });
  const { user } = mount(path => {
    if (path === "/api/auth/me") return success({ user: student });
    if (path === "/api/student/ai/analysis") return success({ summary: "Ready" });
    return success({ data });
  });
  const panels = () => screen.queryAllByText("AI Academic Advisor");
  await screen.findByText("AI Academic Advisor");
  await user.type(screen.getByLabelText("Study question"), "Exams?");
  const selector = screen.getByRole("group", { name: "Select semester" });
  for (let i = 0; i < 12; i++) {
    await user.click(within(selector).getByText(i % 2 ? current : "Summer 2025"));
    expect(panels()).toHaveLength(1);
    expect(screen.getByLabelText("Study question")).toHaveValue("Exams?");
    expect(screen.getByText(i % 2 ? "QA101" : "QA102")).toBeVisible();
    expect(screen.getByText(i % 2 ? "100.0%" : "No records")).toBeVisible();
  }
  for (let i = 0; i < 4; i++) {
    await user.click(screen.getByRole("button", { name: "Semester History" }));
    expect(screen.getByRole("group", { name: "Select semester" })).toBeVisible();
    expect(panels()).toHaveLength(0);
    await user.click(screen.getByRole("button", { name: "Dashboard" }));
    expect(panels()).toHaveLength(1);
  }
});

test("attendance follows the semester while result history stays mounted", async () => {
  const data = snapshot();
  data.sections = [{ ...section, semester: "Fall 2026" }];
  const { user, fetch } = mount(path => {
    if (path === "/api/auth/me") return success({ user: student });
    if (path === "/api/student/ai/analysis") return success({});
    return success({ data });
  });
  const selector = await screen.findByRole("group", { name: "Select semester" });
  const calls = kind => fetch.mock.calls.filter(([url]) => url.includes("/student/" + kind + "-summary"));
  let previous;
  for (const semester of ["Fall 2026", "Summer 2026", "Spring 2026", "Fall 2025", "Fall 2026"]) {
    await user.click(within(selector).getByText(semester));
    expect(await screen.findByText("No attendance records for " + semester + ".")).toBeVisible();
    expect(screen.getByText("Attendance Summary - " + semester)).toBeVisible();
    const [url, options] = calls("attendance").at(-1);
    expect(new URL(url).searchParams.get("semester")).toBe(semester);
    if (previous) expect(previous.aborted).toBe(true);
    previous = options.signal;
    expect(calls("result")).toHaveLength(1);
    expect(screen.getAllByText("AI Academic Advisor")).toHaveLength(1);
  }
});

test("faculty semester arrows follow chronological order and retain undated records", async () => {
  const data = snapshot();
  data.currentTerm = {semester:"Fall 2026"};
  data.sections.push({ ...section, id: "QA-5", semester: "Fall 2025", active: false },
    { ...section, id: "QA-3", semester: "Fall 2023", active: false },
    { ...section, id: "QA-4", semester: "Spring 2025", active: false });
  const { user } = mount(path => path === "/api/auth/me" ? success({ user: faculty }) : success({ data }));
  await user.click(await screen.findByRole("button", {name:"Semester History"}));
  const group = within(await screen.findByRole("group", { name: "Select semester" }));
  const newer = group.getByRole("button", { name: "Newer semester" });
  const older = group.getByRole("button", { name: "Older semester" });
  expect(newer).toBeDisabled();
  await user.click(group.getByText("Fall 2025"));
  for (const name of ["Spring 2025", "Fall 2023", "QA Term"]) {
    await user.click(older);
    expect(group.getByRole("button", { name, pressed: true })).toBeVisible();
  }
  expect(older).toBeDisabled();
  await user.click(newer);
  expect(group.getByRole("button", { name: "Fall 2023", pressed: true })).toBeVisible();
});

test("faculty previews marks, saves incomplete drafts and confirms publication", async () => {
  const data = snapshot();
  data.currentTerm = {semester: section.semester};
  data.assessmentPolicy = {weights:[15,10,5,30,40], thresholds:[[93,"A"],[0,"F"]]};
  const {user, fetch} = mount(path => path === "/api/auth/me" ? success({user:faculty}) : success({data}));
  await user.click(await screen.findByRole("button",{name:"Manage Grades"}));
  const publish = screen.getByRole("button",{name:"Publish Grades"});
  expect(publish).toBeDisabled();
  await user.click(screen.getByRole("button",{name:"Save Draft"}));
  expect(await screen.findByRole("status")).toHaveTextContent("Grade draft saved");
  for (const [name,mark] of [["Quiz",15],["Assignment",10],["Attendance",5],["Midterm",30],["Final Exam",33]]) {
    await user.type(screen.getByLabelText(name+" for "+student.id),String(mark));
  }
  expect(screen.getByText("4.00")).toBeVisible();
  vi.spyOn(window,"confirm").mockReturnValue(true);
  await user.click(publish);
  const writes = fetch.mock.calls.filter(([url])=>url.endsWith("/QA-1/grades"));
  expect(JSON.parse(writes[0][1].body).marks[student.id]).toEqual([null,null,null,null,null]);
  expect(JSON.parse(writes[1][1].body)).toMatchObject({publish:true,marks:{[student.id]:[15,10,5,30,33]}});
});

test("Admin opens read-only student and faculty overviews and returns to the same directory",async()=>{
  const data=snapshot();
  const {user,fetch}=mount(path=>{
    if(path==="/api/auth/me") return success({user:admin});
    if(path.endsWith("/overview")) return success({
      profile:path.includes("/students/")?student:faculty,term:{semester:"QA Term"},
      sections:[{...section,current:true}],results:[],attendance:[],materials:[],grades:[],payments:[],
      academic:{cgpa:3.75,completedCredits:12}
    });
    return success({data});
  });
  const nav=within(await screen.findByRole("navigation",{name:"Admin pages"}));
  for(const role of ["Student","Faculty"]){
    await user.click(nav.getByRole("button",{name:role==="Student"?"Students":"Faculty"}));
    await user.click(screen.getByRole("button",{name:"View "+role+" Dashboard"}));
    expect(await screen.findByText("Current courses")).toBeVisible();
    if(role==="Student") expect(screen.getByText("Current CGPA 3.75")).toBeVisible();
    expect(screen.queryByRole("button",{name:"Save"})).toBeNull();
    await user.click(screen.getByRole("button",{name:"Back to "+role+" Management"}));
  }
  expect(fetch.mock.calls.some(([url,options])=>url.includes("/auth/login")||options.body)).toBe(false);
});

test("publication locks only that student's grade and leaves attendance editable",async()=>{
  const data=snapshot();
  data.currentTerm={semester:section.semester};
  data.assessmentPolicy={weights:[15,10,5,30,40],thresholds:[[93,"A"],[0,"F"]]};
  data.students.push({...student,id:"QA-OTHER"});
  data.enrollments.push({studentId:"QA-OTHER",sectionId:section.id});
  data.publishedGrades=[{sectionId:section.id,grades:{[student.id]:"A"}}];
  const {user}=mount(path=>path==="/api/auth/me"?success({user:faculty}):success({data}));
  await user.click(await screen.findByRole("button",{name:"Take Attendance"}));
  await user.click(screen.getByRole("button",{name:"Mark All Present"}));
  expect(screen.getByLabelText("Present for "+student.id)).toBeChecked();
  expect(screen.getByRole("button",{name:"Save Attendance"})).toBeEnabled();
  await user.click(screen.getByRole("button",{name:"Grade Management"}));
  expect(screen.getByLabelText("Quiz for "+student.id)).toBeDisabled();
  expect(screen.getByLabelText("Quiz for QA-OTHER")).toBeEnabled();
});

test("admin dashboard follows the selected student with scoped charts and no advisor", async () => {
  const data = snapshot();
  data.students.push({ ...student, id: "QA-OTHER", name: "Other Student" });
  const { user, fetch } = mount(path => {
    if (path === "/api/auth/me") return success({ user: admin });
    return success({ data });
  });
  await user.click(await screen.findByRole("button", { name: "Student: Dashboard" }));
  expect(screen.queryByText("AI Academic Advisor")).toBeNull();
  expect(screen.getByText("Result Summary")).toBeVisible();
  await user.click(within(screen.getByRole("group", { name: "Select semester" })).getByText("Summer 2026"));
  expect(screen.getByText("Attendance Summary - Summer 2026")).toBeVisible();
  const previous = fetch.mock.calls.filter(([url]) => url.includes("/QA-STUDENT/") && url.includes("-summary"));
  expect(previous.length).toBeGreaterThanOrEqual(2);
  await user.selectOptions(screen.getByRole("combobox", { name: /Select Student/ }), "QA-OTHER");
  expect(previous.every(([, options]) => options.signal.aborted)).toBe(true);
  expect(screen.getByText("Welcome, Other Student!")).toBeVisible();
  expect(screen.queryByText("QA101")).toBeNull();
  const paths = fetch.mock.calls.map(([url]) => {
    const { pathname, search } = new URL(url);
    return pathname + search;
  });
  expect(paths).toContain("/api/admin/students/QA-STUDENT/attendance-summary?semester=Summer%202026");
  expect(paths).toContain("/api/admin/students/QA-OTHER/result-summary");
  expect(paths.some(path => path.startsWith("/api/admin/students/QA-OTHER/attendance-summary?semester="))).toBe(true);
  expect(paths.some(path => path.includes("/ai/"))).toBe(false);
  expect(paths.some(path => path.startsWith("/api/student/"))).toBe(false);
});

test("academic corrections search enrollment, require a reason and confirm old and new points", async () => {
  const data = snapshot();
  data.assessmentPolicy = { weights:[15,10,5,30,40], thresholds:[[93,"A"],[0,"F"]] };
  const review = vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true);
  vi.stubGlobal("confirm",review);
  const writes = [];
  let grade = "A";
  const {user} = mount((path,options) => {
    if(path === "/api/auth/me") return success({user:admin});
    if(path.endsWith("/records")) return success({roster:[{...student,grade}],attendance:[]});
    if(path.endsWith("/corrections")) {
      writes.push(JSON.parse(options.body));
      grade = writes[0].grade;
      return success({});
    }
    return success({data});
  });
  await user.click(await screen.findByRole("button",{name:"Academic Corrections"}));
  const search=screen.getByLabelText("Search academic records");
  for(const term of ["missing",student.id,section.code,section.id,section.semester,faculty.id,student.name]){
    await user.clear(search);
    await user.type(search,term);
    expect(screen.getByLabelText("Correction section").options.length).toBe(term==="missing"?1:2);
  }
  await user.selectOptions(screen.getByLabelText("Correction section"),section.id);
  await user.selectOptions(await screen.findByLabelText("Correction student"),student.id);
  await user.selectOptions(screen.getByLabelText("Corrected grade"),"B");
  const save=screen.getByText("Correct published grade");
  expect(save).toBeDisabled();
  await user.type(screen.getByLabelText("Correction reason"),"Verified score");
  await user.click(save);
  expect(writes).toHaveLength(0);
  expect(review.mock.calls[0][0]).toMatch(/4.00 points.*3.00 points/);
  await user.click(save);
  expect(await screen.findByText(/Published grade .*B .*3.00 points/)).toBeVisible();
  expect(writes).toEqual([{studentId:student.id,action:"grade",grade:"B",expected:"A",reason:"Verified score"}]);
});

test("enrollment pickers search indexed records, require selections and submit the original IDs", async () => {
  const data=snapshot();
  data.students.push(...Array.from({length:60},(_,i)=>({id:"EX-"+i,name:"Extra "+i})));
  data.sections.push({...section,id:"OLD",code:"OLD101",active:false});
  data.enrollmentHistory=[{id:1,studentId:student.id,sectionId:section.id,enrolledAt:"2026-01-01"}];
  const writes=[];
  const {user}=mount((path,options)=>{
    if(path==="/api/auth/me") return success({user:admin});
    if(path==="/api/registrations") {
      writes.push(JSON.parse(options.body));
      return success({});
    }
    return success({data});
  });
  await user.click(await screen.findByRole("button",{name:"Enrollments"}));
  const person=screen.getByRole("combobox",{name:"Student"});
  const course=screen.getByRole("combobox",{name:"Section"});
  const submit=screen.getByText("Enroll student");
  await user.click(person);
  expect(screen.getAllByRole("option").length).toBeLessThan(data.students.length);
  await user.type(person,"ex-59");
  expect(screen.getByRole("option",{name:"Extra 59 (EX-59)"})).toBeVisible();
  await user.keyboard("{Escape}");
  expect(person).toHaveAttribute("aria-expanded","false");
  await user.clear(person);
  await user.type(person,"tIoNaL stu");
  await user.keyboard("{ArrowDown}{Enter}");
  expect(person).toHaveValue("Fictional Student (QA-STUDENT)");
  await user.click(screen.getByLabelText("Clear student"));
  expect(person).toHaveValue("");
  await user.type(person,"qa-stu");
  await user.click(screen.getByRole("option",{name:"Fictional Student (QA-STUDENT)"}));
  await user.type(course,"old101");
  expect(screen.getByText("No matching results")).toBeVisible();
  const label="QA101 | 1 | QA Term | Fictional Faculty (QA-FACULTY)";
  for(const term of ["qa10","assur","1","qa term","qa-fac","nal fac"]){
    await user.clear(course);
    await user.type(course,term);
    expect(screen.getByRole("option",{name:label})).toBeVisible();
  }
  expect(submit).toBeDisabled();
  await user.keyboard("{Enter}");
  expect(course).toHaveValue(label);
  await user.click(submit);
  expect(writes).toEqual([{studentId:student.id,sectionIds:[section.id]}]);
  expect(screen.getByLabelText("Section")).toHaveValue("");
  const search=screen.getByLabelText("Search enrollments");
  for(const term of ["missing","qa-stu","qa-fac","nal fac"]){
    await user.clear(search);
    await user.type(search,term);
    expect(Boolean(screen.queryByText("Drop"))).toBe(term!=="missing");
  }
});

test.each([student,faculty,admin])("weekly timetable scopes terms and people for $role", async actor=>{
  const data=snapshot();
  data.currentTerm={semester:"Fall 2026"};
  data.students.push({...student,id:"S2",name:"Second Student"});
  data.faculty.push({...faculty,id:"F2",name:"Second Faculty"});
  data.sections=[{...section,semester:"Fall 2026",schedule:"ST 02:40 PM - 04:10 PM",room:"NAC401"},
    {...section,id:"old",semester:"Spring 2026",active:false,code:"OLD",schedule:"RA 11:20 AM - 12:50 PM"},
    {...section,id:"other",code:"OTHER",semester:"Fall 2026",facultyId:"F2",schedule:"F 09:00-10:00"}];
  data.enrollments.push({studentId:student.id,sectionId:"old"},{studentId:"S2",sectionId:"other"});
  const {user}=mount(path=>path==="/api/auth/me"?success({user:actor}):success({data}));
  for(const role of actor===admin?["Student","Faculty"]:[actor.role]){
    const navigate=async page=>user.click(await screen.findByRole("button",{name:actor===admin?role+": "+page:page}));
    if(role==="Faculty"){
      await navigate("Dashboard");
      expect(await screen.findByLabelText("Weekly timetable")).toBeVisible();
    }
    await navigate(role==="Student"?"Class Schedule":"Class Routine");
    const week=within(await screen.findByLabelText("Weekly timetable"));
    expect(week.getAllByText("QA101")).toHaveLength(2);
    expect(week.getAllByText("NAC401",{selector:"strong"})).toHaveLength(2);
    expect(week.getAllByText("View Room Map")).toHaveLength(2);
    expect(week.queryByText("OTHER")).toBeNull();
    await user.click(within(screen.getByLabelText("Select semester")).getByText("Spring 2026"));
    const past=within(screen.getByLabelText("Weekly timetable"));
    expect(past.getByText("Saturday")).toBeVisible();
    expect(past.getAllByText("OLD")).toHaveLength(2);
    expect(past.queryByText("QA101")).toBeNull();
    if(actor===admin){
      await user.selectOptions(screen.getByRole("combobox",{name:new RegExp("Select "+role)}),role==="Student"?"S2":"F2");
      const next=within(screen.getByLabelText("Weekly timetable"));
      expect(next.getByText("OTHER")).toBeVisible();
      expect(next.queryByText("OLD")).toBeNull();
    }
  }
});
