import { expect, test } from "@playwright/test";

const accounts = JSON.parse(process.env.NORTHSTAR_BROWSER_FIXTURES);
const credentials = role => ({
  id: accounts.find(account => account.role === role).id,
  password: role + "@123",
});

function nav(page, role, name) {
  return page.getByRole("navigation", { name: role + " navigation" }).getByRole("button", { name, exact: true });
}
function adminTab(page, name) {
  return page.getByRole("navigation", { name: "Admin pages" }).getByRole("button", { name, exact: true });
}
function main(page) {
  return page.getByRole("main");
}

async function signIn(page, role, { choose = role, password } = {}) {
  const account = credentials(role);
  await page.getByLabel("University ID").fill(account.id);
  await page.getByLabel("Password").fill(password ?? account.password);
  await page.getByLabel("Role").selectOption(choose);
  await page.getByRole("button", { name: "Sign In" }).click();
}

async function openRole(page, role) {
  await page.goto("/");
  await signIn(page, role);
  await expect(page.getByRole("navigation", { name: role + " navigation" })).toBeVisible();
}

for (const role of ["Student", "Faculty", "Admin"]) {
  test(role + " rejects an incorrect password, restores session on refresh and logs out", async ({ page }) => {
    await page.goto("/admin");
    await expect(page.getByRole("button", { name: "Sign In" })).toBeVisible();
    await signIn(page, role, { password: "wrong" });
    await expect(page.getByRole("alert")).toContainText("incorrect");
    await signIn(page, role);
    await expect(page.getByRole("navigation", { name: role + " navigation" })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("navigation", { name: role + " navigation" })).toBeVisible();
    await page.getByRole("button", { name: "Logout" }).click();
    await expect(page.getByRole("button", { name: "Sign In" })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("button", { name: "Sign In" })).toBeVisible();
  });
}

test("Student cannot choose an Admin role and can switch to Faculty after logout", async ({ page }) => {
  await page.goto("/");
  await signIn(page, "Student", { choose: "Admin" });
  await expect(page.getByRole("alert")).toContainText("incorrect");
  await signIn(page, "Student");
  await expect(nav(page, "Student", "Registration")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Admin pages" })).toHaveCount(0);
  await page.getByRole("button", { name: "Logout" }).click();
  await signIn(page, "Faculty");
  await expect(nav(page, "Faculty", "Student Roster")).toBeVisible();
  await expect(nav(page, "Student", "Registration")).toHaveCount(0);
});

test("Student registers, sees the schedule, drops the course and regains the seat", async ({ page }) => {
  await openRole(page, "Student");
  await nav(page, "Student", "Registration").click();
  await page.getByPlaceholder("Search course code or title").fill("NSP201");
  const course = page.getByRole("article").filter({ hasText: "Northstar Practice Registration" });
  await expect(course).toContainText("Available seats: 20 of 20");
  await course.getByRole("button", { name: "Register Course" }).click();
  await expect(page.getByRole("status")).toContainText("Course registered successfully");
  await expect(course).toContainText("Available seats: 19 of 20");
  await nav(page, "Student", "Class Schedule").click();
  await expect(main(page).getByText("NSP201", { exact: true })).toBeVisible();
  await nav(page, "Student", "Registration").click();
  page.once("dialog", dialog => dialog.accept());
  await course.getByRole("button", { name: "Drop Course" }).click();
  await expect(page.getByRole("status")).toContainText("Course dropped successfully");
  await expect(course).toContainText("Available seats: 20 of 20");
});

test("Faculty saves attendance and publishes a previously private grade draft", async ({ page, browser, baseURL }) => {
  const studentContext = await browser.newContext({ baseURL });
  try {
    const student = await studentContext.newPage();
    await openRole(student, "Student");
    await openRole(page, "Faculty");
    await nav(page, "Faculty", "Attendance Management").click();
    await page.getByLabel("Course", {exact:true}).selectOption("NSP202");
    await page.getByLabel("Assigned Section").selectOption("NSP2-DRAFT");
    await page.getByLabel("Recorded Session").selectOption("2026-09-10");
    await expect(page.getByLabel("Present for " + credentials("Student").id)).toBeChecked();
    await page.getByRole("button", { name: "Mark All Present" }).click();
    await page.getByLabel("Late for " + credentials("Student").id).check();
    page.once("dialog", dialog => dialog.accept());
    await page.getByRole("button", { name: "Update Attendance" }).click();
    await expect(page.getByRole("status")).toContainText("Attendance saved");
    await student.reload();
    await nav(student, "Student", "Attendance").click();
    await main(student).getByText("Session history", { exact: true }).click();
    await expect(main(student).getByRole("listitem").filter({ hasText: "2026-09-10" })).toContainText("Late");
    await expect(main(student).getByText("100.0%", { exact: true }).first()).toBeVisible();

    await nav(page, "Faculty", "Grade Management").click();
    await page.getByLabel("Course", {exact:true}).selectOption("NSP202");
    await page.getByLabel("Assigned Section").selectOption("NSP2-DRAFT");
    for (const [id,final] of [[credentials("Student").id,33],["NSP2-STUDENT",23]]) {
      for (const [label,mark] of [["Quiz",15],["Assignment",10],["Attendance",5],["Midterm",30],["Final Exam",final]]) {
        await page.getByLabel(label+" for "+id).fill(String(mark));
      }
    }
    await page.getByRole("button", { name: "Save Draft" }).click();
    await expect(page.getByRole("status")).toContainText("Grade draft saved");
    await nav(student, "Student", "Grade Sheet").click();
    await expect(main(student).getByText("NSP202", { exact: true })).toHaveCount(0);
    page.once("dialog", dialog => dialog.accept());
    await page.getByRole("button", { name: "Publish Grades" }).click();
    await expect(page.getByRole("status")).toContainText("Grades published");
    await expect(page.getByRole("button", { name: "Publish Grades" })).toBeDisabled();
    await student.reload();
    await nav(student, "Student", "Grade Sheet").click();
    await expect(main(student).getByRole("row").filter({ hasText: "NSP202" })).toContainText("4.00");
    await expect(main(student).getByText("Semester GPA: 3.65")).toBeVisible();
  } finally {
    await studentContext.close();
  }
});

test("Admin verifies a Student payment and records Faculty payroll", async ({ page, browser, baseURL }) => {
  await openRole(page, "Admin");
  await adminTab(page, "Payment Verification").click();
  await page.getByRole("row").filter({ hasText: "NSP2-TUITION-PENDING" }).getByRole("button", { name: "Verify" }).click();
  await page.getByPlaceholder("Describe the review outcome.").fill("Approved fictional transaction");
  await page.getByRole("button", { name: "Confirm review" }).click();
  await expect(page.getByRole("row").filter({ hasText: "NSP2-TUITION-PENDING" })).toContainText("Verified");
  await adminTab(page, "Faculty Payments").click();
  await page.getByLabel("Faculty member").selectOption(credentials("Faculty").id);
  await page.getByLabel("Payment type").selectOption("Honorarium");
  await page.getByLabel("Month").fill("2025-03");
  await page.getByLabel("Basic amount").fill("1200");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  const payment = main(page).getByRole("listitem").filter({ hasText: /Honorarium.*2025-03/ });
  await payment.getByRole("button", { name: "Mark paid" }).click();
  await page.getByLabel("Payment date").fill("2025-03-01");
  await page.getByLabel("Transaction reference").fill("BROWSER-PAYROLL");
  await page.getByRole("button", { name: "Confirm payment" }).click();
  await expect(payment).toContainText("Paid");
  const context = await browser.newContext({ baseURL });
  try {
    const faculty = await context.newPage();
    await openRole(faculty, "Faculty");
    await nav(faculty, "Faculty", "Payment History").click();
    await expect(main(faculty).getByText("BROWSER-PAYROLL")).toBeVisible();
  } finally {
    await context.close();
  }
  const studentContext = await browser.newContext({ baseURL });
  try {
    const student = await studentContext.newPage();
    await openRole(student, "Student");
    await nav(student, "Student", "Billing").click();
    await expect(main(student).getByRole("row").filter({ hasText: "NSP2-TUITION-PENDING" })).toContainText("Verified");
    await expect(main(student).getByText("Total invoiced: BDT 900")).toBeVisible();
    await expect(main(student).getByText("Open invoice balance: BDT 900")).toBeVisible();
  } finally {
    await studentContext.close();
  }
});

test("dashboard transport failure offers Retry and Back to Login", async ({ page }) => {
  await page.goto("/");
  await page.route("**/api/portal", route => route.abort());
  await signIn(page, "Student");
  await expect(page.getByRole("alert")).toContainText("Unable to reach");
  await page.getByRole("button", { name: "Back to Login" }).click();
  await expect(page.getByRole("button", { name: "Sign In" })).toBeVisible();
  await signIn(page, "Student");
  await expect(page.getByRole("alert")).toBeVisible();
  await page.unroute("**/api/portal");
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(nav(page, "Student", "Dashboard")).toBeVisible();
});
