import { Room } from "./Rooms";
import { usePortal } from "../context/usePortal.js";



const weekdays = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
];

export default function ClassSchedule() {
  const { data, role, actor, selectedStudentId } = usePortal();

  const studentId =
    role === "Admin" ? selectedStudentId : actor.id;

  const enrolledIds = new Set(
    data.enrollments
      .filter(e => e.studentId === studentId)
      .map(e => e.sectionId)
  );

  const dayNames = {
    Sun: "Sunday",
    Mon: "Monday",
    Tue: "Tuesday",
    Wed: "Wednesday",
    Thu: "Thursday",
    Fri: "Friday",
    Sat: "Saturday",
  };

  const classes = data.sections
    .filter(s => enrolledIds.has(s.id) && s.active !== false &&
      (!data.currentTerm || !s.semester || s.semester === data.currentTerm.semester))
    .map(section => {
      const schedule = String(section.schedule || "");
      const days = Array.isArray(section.days)
        ? section.days.map(day => dayNames[day] || day)
        : Object.entries(dayNames)
            .filter(([short, full]) =>
              new RegExp(`\\b(${short}|${full})\\b`, "i").test(schedule)
            )
            .map(([, full]) => full);

      return {
        ...section,
        days,
        time: section.time || schedule || "TBA",
        room: section.room || "TBA",
        facultyName: data.faculty.find(person => person.id === section.facultyId)?.name || "TBA",
        color: "bg-cyan-50 border-cyan-200 text-cyan-900",
      };
    });
  const displayDays = [...weekdays, ...["Friday", "Saturday"].filter(day => classes.some(course => course.days.includes(day)))];
  const unscheduled = classes.filter(course => course.days.length === 0);
  const terms = [...new Set(classes.map(section => section.semester).filter(Boolean))];
  const semester = data.currentTerm?.semester || (terms.length ? terms.join(", ") : "Unspecified");
  const totalSessions = classes.reduce(
    (total, course) => total + course.days.length,
    0
  );

  const downloadSchedule = () => {
    const header = [
      "Course",
      "Title",
      "Section",
      "Days",
      "Time",
      "Room",
      "Faculty",
    ];

    const rows = classes.map((course) => [
      course.code,
      course.title,
      course.section,
      course.days.join(" & "),
      course.time,
      course.room,
      course.facultyName,
    ]);

    const csv = [header, ...rows]
      .map((row) =>
        row
          .map((value) => {
            const cell = String(value);
            const safe = /^[=+@\-\t\r\n]/.test(cell) ? "'" + cell : cell;
            return `"${safe.replace(/"/g, '""')}"`;
          })
          .join(",")
      )
      .join("\r\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "northstar-class-schedule.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-4 rounded-2xl bg-gradient-to-r from-slate-950 to-cyan-900 p-7 text-white sm:flex-row sm:items-center">
        <div>
          <p className="text-sm text-cyan-300">
            Academic Timetable
          </p>
          <h2 className="mt-2 text-3xl font-bold">
            Class Schedule
          </h2>
          <p className="mt-2 text-sm text-slate-300">
            Your weekly class schedule for {semester}.
          </p>
        </div>

        <button
          type="button"
          onClick={downloadSchedule}
          className="rounded-xl bg-cyan-400 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-cyan-300"
        >
          Download Schedule
        </button>
      </section>

      <section className="grid gap-5 sm:grid-cols-3">
        {[
          {
            label: "Total Courses",
            value: classes.length,
          },
          {
            label: "Weekly Sessions",
            value: totalSessions,
          },
          {
            label: "Current Semester",
            value: semester,
          },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <p className="text-sm text-slate-500">
              {stat.label}
            </p>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              {stat.value}
            </p>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-5">
          <h3 className="text-lg font-bold text-slate-900">
            Weekly Timetable
          </h3>
          <p className="text-sm text-slate-500">
            Classes organized by day
          </p>
        </div>

        <div className="grid gap-4 lg:grid-cols-5">
          {displayDays.map((day) => {
            const dayClasses = classes.filter((course) =>
              course.days.includes(day)
            );

            return (
              <div
                key={day}
                className="min-h-56 rounded-xl border border-slate-200 bg-slate-50 p-3"
              >
                <h4 className="mb-4 border-b border-slate-200 pb-3 text-center text-sm font-bold text-slate-800">
                  {day}
                </h4>

                <div className="space-y-3">
                  {dayClasses.length === 0 ? (
                    <p className="py-8 text-center text-xs text-slate-400">
                      No classes
                    </p>
                  ) : (
                    dayClasses.map((course) => (
                      <div
                        key={`${day}-${course.id}`}
                        className={`rounded-xl border p-3 ${course.color}`}
                      >
                        <p className="text-sm font-bold">
                          {course.code}
                        </p>
                        <p className="mt-1 text-xs">
                          {course.title}
                        </p>
                        <p className="mt-3 text-xs font-semibold">
                          {course.time}
                        </p>
                        <p className="mt-1 text-xs">
                          Section {course.section}
                        </p>
                        <p className="mt-1 text-xs">Faculty: {course.facultyName}</p>
                        <Room section={course} />
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {unscheduled.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h3 className="font-semibold">Sections without a scheduled day</h3>
          <ul className="mt-3 space-y-2 text-sm">
            {unscheduled.map(course => <li key={course.id}>{course.code} · {course.time} · {course.facultyName}<Room section={course} /></li>)}
          </ul>
        </section>
      )}
    </div>
  );
}
