// @vitest-environment jsdom
import { afterEach, expect, test } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import StudentGradeSheet from "../../src/pages/StudentGradeSheet.jsx";

afterEach(cleanup);

test("GPA uses credit weights and retains the existing letter points", () => {
  render(<StudentGradeSheet publishedRecords={[
    { code: "QA1", title: "Testing", semester: "QA", grade: "A", credits: 3, point: 4 },
    { code: "QA2", title: "Validation", semester: "QA", grade: "B", credits: 1, point: 3 },
  ]} />);
  const cgpa = screen.getByText("Cumulative CGPA").parentElement;
  expect(within(cgpa).getByText("3.75")).toBeVisible();
  expect(screen.getByText("Semester GPA: 3.75")).toBeVisible();
});

test("missing credits make GPA unavailable", () => {
  render(<StudentGradeSheet publishedRecords={[
    { code: "QA1", title: "Testing", semester: "QA", grade: "A", credits: 0, point: 4 },
  ]} />);
  expect(screen.getByText("Semester GPA: N/A")).toBeVisible();
});

test("failed courses affect GPA and graded credits while excluding completed credits", () => {
  render(<StudentGradeSheet publishedRecords={[
    { code: "QA1", title: "Testing", semester: "QA", grade: "A", credits: 3, point: 4 },
    { code: "QA2", title: "Validation", semester: "QA", grade: "F", credits: 3, point: 0 },
  ]} />);
  expect(within(screen.getByText("Graded Credits").parentElement).getByText("6")).toBeVisible();
  expect(within(screen.getByText("Completed Credits").parentElement).getByText("3")).toBeVisible();
  expect(screen.getByText("Semester GPA: 2.00")).toBeVisible();
});
