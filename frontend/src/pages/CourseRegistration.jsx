
import { useState } from "react";
import { usePortal } from "../context/usePortal.js";

export default function CourseRegistration() {
  const { data, selectedStudentId, commitChange } = usePortal();
  const sections = (data?.sections || []).filter(section => section.active).map(section => ({
    ...section,
    faculty: data.faculty.find(person => person.id === section.facultyId)?.name,
    seats: section.academicLocked ? 0 : Math.max(0, section.capacity - section.enrolled),
  }));
  const [selectedSections, setSelectedSections] = useState([]);
  const [search, setSearch] = useState("");

  const loading = data === null;
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Select or remove a course
  function toggleSection(sectionId) {
    setSelectedSections((current) => {
      if (current.includes(sectionId)) {
        return current.filter((id) => id !== sectionId);
      }

      return [...current, sectionId];
    });

    setError("");
    setSuccess("");
  }

  // Submit registration to backend
  async function handleRegistration() {
    if (selectedSections.length === 0) {
      setError("Please select at least one course.");
      return;
    }

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const result = await commitChange("/registrations", "POST", { studentId: selectedStudentId, sectionIds: selectedSections });

      setSuccess(result.message);
      setSelectedSections([]);

    } catch (err) {
      setError(err.message);

    } finally {
      setSaving(false);
    }
  }

  // Search courses
  const filteredSections = sections.filter((course) =>
    `${course.code} ${course.title}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  // Calculate selected credits
  const selectedCredits = sections
    .filter((course) => selectedSections.includes(course.id))
    .reduce((total, course) => total + course.credits, 0);

  return (
    <div className="p-6 space-y-6">

      <div>
        <h1 className="text-2xl font-bold">
          Course Registration
        </h1>

        <p className="text-gray-500 mt-1">
          Select your courses and register.
        </p>

        <p className="text-sm mt-2">
          Student ID: {selectedStudentId}
        </p>
      </div>

      {/* Registration Summary */}
      <div className="grid grid-cols-2 gap-4">

        <div className="border rounded-xl p-4">
          <p className="text-gray-500">
            Selected Sections
          </p>

          <h2 className="text-2xl font-bold">
            {selectedSections.length}
          </h2>
        </div>

        <div className="border rounded-xl p-4">
          <p className="text-gray-500">
            Selected Credits
          </p>

          <h2 className="text-2xl font-bold">
            {selectedCredits}
          </h2>
        </div>

      </div>

      {/* Search */}
      <input
        type="text"
        placeholder="Search course code or title..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="w-full border rounded-lg p-3"
      />

      {/* Messages */}
      {loading && (
        <p>Loading courses from database...</p>
      )}

      {error && (
        <div className="bg-red-100 text-red-700 p-3 rounded-lg">
          {error}
        </div>
      )}

      {success && (
        <div className="bg-green-100 text-green-700 p-3 rounded-lg">
          {success}
        </div>
      )}

      {/* Course List */}
      {!loading && filteredSections.length === 0 && (
        <p>No courses found.</p>
      )}

      <div className="grid gap-4">

        {filteredSections.map((course) => {
          const isSelected = selectedSections.includes(course.id);

          return (
            <div
              key={course.id}
              className="border rounded-xl p-5 space-y-3"
            >

              <div className="flex justify-between gap-3">

                <div>
                  <h2 className="font-bold text-lg">
                    {course.code} - {course.title}
                  </h2>

                  <p className="text-gray-500">
                    Section {course.section}
                  </p>
                </div>

                <p className="font-semibold">
                  {course.credits} Credits
                </p>

              </div>

              <p>Faculty: {course.faculty}</p>

              <p>Schedule: {course.schedule}</p>

              <p>Room: {course.room}</p>

              <p>
                Available Seats: {course.seats}
              </p>

              <button
                type="button"
                disabled={course.seats <= 0 || saving}
                onClick={() => toggleSection(course.id)}
                className={`px-4 py-2 rounded-lg text-white ${
                  isSelected
                    ? "bg-red-600"
                    : course.seats > 0
                    ? "bg-blue-600"
                    : "bg-gray-400"
                }`}
              >
                {isSelected
                  ? "Remove Selection"
                  : course.seats > 0
                  ? "Select Section"
                  : "Section Full"}
              </button>

            </div>
          );
        })}

      </div>

      {/* Submit Registration */}
      <button
        type="button"
        onClick={handleRegistration}
        disabled={
          saving ||
          loading ||
          selectedSections.length === 0
        }
        className="bg-green-600 text-white px-6 py-3 rounded-lg disabled:bg-gray-400"
      >
        {saving
          ? "Registering..."
          : "Register Selected Courses"}
      </button>

    </div>
  );
}
