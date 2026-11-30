
const sampleAttendanceRecords = [
  {
    code: "CSE327",
    title: "Software Engineering",
    section: "1",
    total: 24,
    present: 22,
  },
  {
    code: "CSE331",
    title: "Computer Organization and Architecture",
    section: "2",
    total: 26,
    present: 23,
  },
  {
    code: "CSE273",
    title: "Introduction to Theory of Computation",
    section: "1",
    total: 25,
    present: 20,
  },
];

export default function StudentAttendance({ liveRecords = [] }) {
  const attendanceRecords = [...sampleAttendanceRecords.filter(s => !liveRecords.some(r => r.code === s.code)), ...liveRecords];
  const totalClasses = attendanceRecords.reduce(
    (sum, course) => sum + course.total,
    0
  );

  const totalPresent = attendanceRecords.reduce(
    (sum, course) => sum + course.present,
    0
  );

  const totalAbsent = totalClasses - totalPresent;

  const overallPercentage =
    totalClasses > 0
      ? ((totalPresent / totalClasses) * 100).toFixed(1)
      : "0.0";

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-gradient-to-r from-slate-950 to-cyan-900 p-7 text-white">
        <p className="text-sm text-cyan-300">
          Academic Records
        </p>

        <h2 className="mt-2 text-3xl font-bold">
          My Attendance
        </h2>

        <p className="mt-2 text-sm text-slate-300">
          Track your course-wise demo attendance and overall
          class participation.
        </p>
      </section>

      <section className="grid gap-5 sm:grid-cols-4">
        {[
          {
            label: "Overall Attendance",
            value: `${overallPercentage}%`,
          },
          {
            label: "Total Classes",
            value: totalClasses,
          },
          {
            label: "Classes Attended",
            value: totalPresent,
          },
          {
            label: "Classes Missed",
            value: totalAbsent,
          },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <p className="text-sm text-slate-500">
              {stat.label}
            </p>

            <h3 className="mt-2 text-2xl font-bold text-slate-900">
              {stat.value}
            </h3>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h3 className="text-lg font-bold text-slate-900">
          Course-wise Attendance
        </h3>

        <p className="mt-1 text-sm text-slate-500">
          Fall 2026 · CSE327/CSE331 reflect saved faculty demo sessions; CSE273 is a static sample.
        </p>

        <div className="mt-6 grid gap-5 md:grid-cols-2">
          {attendanceRecords.map((course) => {
            const percentage =
              course.total > 0
                ? (course.present / course.total) * 100
                : 0;

            const absent = course.total - course.present;

            const barColor =
              percentage >= 90
                ? "bg-green-500"
                : percentage >= 75
                  ? "bg-cyan-500"
                  : "bg-red-500";

            return (
              <article
                key={course.code}
                className="rounded-xl border border-slate-200 p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="rounded-lg bg-cyan-100 px-3 py-1 text-xs font-bold text-cyan-800">
                      {course.code}
                    </span>

                    <h4 className="mt-3 font-bold text-slate-900">
                      {course.title}
                    </h4>

                    <p className="mt-1 text-xs text-slate-500">
                      Section {course.section}
                    </p>
                  </div>

                  <span className="text-xl font-bold text-slate-900">
                    {percentage.toFixed(1)}%
                  </span>
                </div>

                <div className="mt-5 h-3 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full ${barColor}`}
                    style={{ width: `${percentage}%` }}
                  />
                </div>

                <div className="mt-4 grid grid-cols-3 gap-3 text-center">
                  <div className="rounded-lg bg-slate-50 p-3">
                    <p className="text-xs text-slate-500">
                      Total
                    </p>
                    <p className="mt-1 font-bold">
                      {course.total}
                    </p>
                  </div>

                  <div className="rounded-lg bg-green-50 p-3">
                    <p className="text-xs text-green-700">
                      Present
                    </p>
                    <p className="mt-1 font-bold text-green-700">
                      {course.present}
                    </p>
                  </div>

                  <div className="rounded-lg bg-red-50 p-3">
                    <p className="text-xs text-red-700">
                      Absent
                    </p>
                    <p className="mt-1 font-bold text-red-700">
                      {absent}
                    </p>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="rounded-xl border border-cyan-200 bg-cyan-50 p-5">
        <h3 className="font-bold text-cyan-900">
          Attendance Information
        </h3>

        <p className="mt-2 text-sm text-cyan-800">
          Attendance percentage is calculated as:
          (Classes Attended / Total Classes) × 100.
          All records shown here are demonstration data.
          Actual attendance will be retrieved from the
          university database after backend integration.
        </p>
      </section>
    </div>
  );
}
