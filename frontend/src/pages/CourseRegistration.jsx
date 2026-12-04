
import { useState, useEffect } from "react";

export default function CourseRegistration() {
  const [availableSections, setAvailableSections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedSections, setSelectedSections] = useState([]);
  const [search, setSearch] = useState("");

  // Fetch course sections from MySQL through the backend
  useEffect(() => {
    fetch(
      `${import.meta.env.VITE_API_BASE_URL}/api/student/sections`
    )
      .then((response) => {
        if (!response.ok) {
          throw new Error("Failed to load course sections.");
        }

        return response.json();
      })
      .then((data) => {
        if (!data.success) {
          throw new Error("Could not load course sections.");
        }

        setAvailableSections(
          data.sections.map((course) => ({
            ...course,
            id: Number(course.id),
            seats: Number(course.seats),
            credits: Number(course.credits),
          }))
        );
      })
      .catch((err) => {
        console.error("Course loading error:", err);
        setError(err.message);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  // Select or remove a course section
  const toggleSection = (sectionId) => {
    setSelectedSections((current) =>
      current.includes(sectionId)
        ? current.filter((id) => id !== sectionId)
        : [...current, sectionId]
    );
  };

  // Search courses by code or title
  const filteredSections = availableSections.filter((course) =>
    `${course.code} ${course.title}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  // Calculate selected credits
  const selectedCredits = availableSections
    .filter((course) => selectedSections.includes(course.id))
    .reduce((total, course) => total + course.credits, 0);

  // Loading message
  if (loading) {
    return (
      <div className="rounded-2xl bg-white p-8 text-center text-slate-600">
        Loading course sections...
      </div>
    );
  }

  // Error message
  if (error) {
    return (
      <div className="rounded-2xl bg-red-50 p-8 text-center text-red-700">
        <h2 className="text-lg font-bold">
          Unable to Load Courses
        </h2>
        <p className="mt-2">{error}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-4 rounded-xl bg-red-600 px-5 py-2 text-white hover:bg-red-700"
        >
          Try Again
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">

      {/* Page Header */}
      <section className="rounded-2xl bg-gradient-to-r from-slate-950 to-cyan-900 p-7 text-white">
        <p className="text-sm text-cyan-300">
          Student Enrollment
        </p>

        <h2 className="mt-2 text-3xl font-bold">
          Course Registration
        </h2>

        <p className="mt-2 text-sm text-slate-300">
          Browse available sections and prepare your course selection.
        </p>
      </section>

      {/* Registration Statistics */}
      <section className="grid gap-5 sm:grid-cols-3">
        {[
          {
            label: "Available Sections",
            value: availableSections.length,
          },
          {
            label: "Selected Sections",
            value: selectedSections.length,
          },
          {
            label: "Selected Credits",
            value: selectedCredits,
          },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <p className="text-sm text-slate-500">
              {stat.label}
            </p>

            <p className="mt-2 text-3xl font-bold text-slate-900">
              {stat.value}
            </p>
          </div>
        ))}
      </section>

      {/* Search */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <label
          htmlFor="registration-search"
          className="mb-2 block text-sm font-semibold"
        >
          Search Available Sections
        </label>

        <input
          id="registration-search"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search by course code or name..."
          className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
        />
      </section>

      {/* Course Sections */}
      <section className="space-y-4">
        {filteredSections.map((course) => {
          const isSelected = selectedSections.includes(course.id);
          const isFull = course.seats === 0;

          return (
            <article
              key={course.id}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <div className="flex flex-col justify-between gap-5 md:flex-row md:items-center">

                {/* Course Information */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="rounded-lg bg-cyan-100 px-3 py-1 text-sm font-bold text-cyan-800">
                      {course.code}
                    </span>

                    <span className="text-xs text-slate-500">
                      Section {course.section}
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-slate-900">
                    {course.title}
                  </h3>

                  <div className="space-y-1 text-sm text-slate-500">
                    <p>
                      Faculty: {course.faculty}
                    </p>

                    <p>
                      Schedule: {course.schedule}
                    </p>

                    <p>
                      Credits: {course.credits}
                    </p>

                    <p>
                      Capacity: {course.capacity}
                    </p>
                  </div>
                </div>

                {/* Seats and Selection */}
                <div className="flex flex-col items-start gap-3 md:items-end">

                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      isFull
                        ? "bg-red-100 text-red-700"
                        : "bg-green-100 text-green-700"
                    }`}
                  >
                    {isFull
                      ? "Section Full"
                      : `${course.seats} Seats Available`}
                  </span>

                  <button
                    type="button"
                    disabled={isFull}
                    onClick={() => toggleSection(course.id)}
                    className={`rounded-xl px-5 py-2.5 text-sm font-semibold transition ${
                      isFull
                        ? "cursor-not-allowed bg-slate-200 text-slate-400"
                        : isSelected
                          ? "bg-red-100 text-red-700 hover:bg-red-200"
                          : "bg-cyan-500 text-slate-950 hover:bg-cyan-400"
                    }`}
                  >
                    {isFull
                      ? "Unavailable"
                      : isSelected
                        ? "Remove Selection"
                        : "Select Section"}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </section>

      {/* No Search Results */}
      {filteredSections.length === 0 && (
        <div className="rounded-2xl bg-white p-8 text-center text-slate-500">
          No matching sections found.
        </div>
      )}

      {/* Registration Summary */}
      <section className="rounded-2xl border border-cyan-200 bg-cyan-50 p-6">
        <h3 className="text-lg font-bold text-slate-900">
          Registration Summary
        </h3>

        <p className="mt-2 text-sm text-slate-600">
          {selectedSections.length} section(s) selected,
          totaling {selectedCredits} credits.
        </p>

        <p className="mt-3 text-xs text-slate-500">
          Demo only: selections are not saved or submitted yet.
          Actual enrollment requires backend validation of
          prerequisites, capacity, duplicate registrations,
          and timetable conflicts.
        </p>
      </section>

    </div>
  );
}
