


function calculateGPA(records) {
  const totalCredits = records.reduce(
    (sum, record) => sum + record.credits,
    0
  );

  if (totalCredits === 0 || records.some(r => !Number.isFinite(r.credits) || r.credits <= 0)) return "N/A";

  const qualityPoints = records.reduce(
    (sum, record) => sum + record.credits * record.point,
    0
  );

  return (qualityPoints / totalCredits).toFixed(2);
}

export default function StudentGradeSheet({ publishedRecords = [], summary }) {
  const gradeRecords = publishedRecords;
  const semesterNames = [...new Set(gradeRecords.map(r => r.semester))];
  const gradedCredits = summary?.gradedCredits ?? gradeRecords.reduce(
    (sum, record) => sum + (record.credits ?? 0),
    0
  );
  const completedCredits = summary?.completedCredits ?? gradeRecords.reduce(
    (sum, record) => sum + (record.grade !== "F" ? record.credits ?? 0 : 0),
    0
  );

  const cgpa = summary ? summary.cgpa?.toFixed(2) ?? "N/A" : calculateGPA(gradeRecords);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-gradient-to-r from-slate-950 to-cyan-900 p-7 text-white">
        <p className="text-sm text-cyan-300">
          Academic Performance
        </p>

        <h2 className="mt-2 text-3xl font-bold">
          Grade Sheet
        </h2>

        <p className="mt-2 text-sm text-slate-300">
          View semester results, course grades, GPA,
          and cumulative academic performance.
        </p>
      </section>

      <section className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: "Cumulative CGPA",
            value: cgpa,
          },
          {
            label: "Graded Credits",
            value: gradedCredits,
          },
          {
            label: "Completed Credits",
            value: completedCredits,
          },
          {
            label: "Courses Graded",
            value: summary?.coursesGraded ?? gradeRecords.length,
          },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <p className="text-sm text-slate-500">
              {stat.label}
            </p>

            <h3 className="mt-2 text-3xl font-bold text-slate-900">
              {stat.value}
            </h3>
          </div>
        ))}
      </section>

      {!gradeRecords.length && <p className="rounded-xl bg-white p-5">No published grades yet.</p>}
      {semesterNames.map((semester) => {
        const records = gradeRecords.filter(
          (record) => record.semester === semester
        );

        const term = summary?.semesters.find(item => item.semester === semester);
        const gpa = term ? term.gpa?.toFixed(2) ?? "N/A" : calculateGPA(records);
        const semesterCredits = term?.gradedCredits ?? records.reduce(
          (sum, record) => sum + record.credits,
          0
        );

        return (
          <section
            key={semester}
            className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
          >
            <div className="flex items-center justify-between gap-4 p-5">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {semester}
                </h3>

                <p className="mt-1 text-sm text-slate-500">
                  Semester Academic Results
                </p>
              </div>

              <span className="rounded-lg bg-cyan-100 px-3 py-2 text-sm font-semibold text-cyan-800">
                GPA: {gpa}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-sm">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-5 py-4">Course</th>
                    <th className="px-5 py-4">Credits</th>
                    <th className="px-5 py-4">Grade</th>
                    <th className="px-5 py-4">Grade Point</th>
                  </tr>
                </thead>

                <tbody>
                  {records.map((record) => (
                    <tr
                      key={record.id ?? record.code}
                      className="border-t border-slate-100"
                    >
                      <td className="px-5 py-4">
                        <p className="font-semibold text-slate-900">
                          {record.code}
                        </p>

                        <p className="text-xs text-slate-500">
                          {record.title}
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        {record.credits}
                      </td>

                      <td className="px-5 py-4">
                        <span className="rounded-full bg-green-100 px-3 py-1 font-semibold text-green-700">
                          {record.grade}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        {record.point.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-between border-t border-slate-200 bg-slate-50 px-5 py-4 text-sm font-semibold text-slate-800">
              <span>
                Semester Credits: {semesterCredits}
              </span>

              <span>
                Semester GPA: {gpa}
              </span>
            </div>
          </section>
        );
      })}

      <section className="rounded-xl border border-amber-200 bg-amber-50 p-5">
        <h3 className="font-bold text-amber-900">
          Grade Sheet Information
        </h3>

        <p className="mt-2 text-sm text-amber-800">
          GPA is calculated from published grades and courses with recorded credits.
        </p>
      </section>
    </div>
  );
}
