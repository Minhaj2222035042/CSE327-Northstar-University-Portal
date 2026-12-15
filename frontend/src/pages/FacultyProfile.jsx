
import { useState } from "react";
import { usePortal } from "../context/usePortal.js";

const panel =
  "rounded-2xl border border-slate-200 bg-white p-6 shadow-sm";

const fields = [
  { key: "name", label: "Full Name", type: "text" },
  { key: "email", label: "Email Address", type: "email" },
  { key: "phone", label: "Phone Number", type: "tel" },
  { key: "emergencyContact", label: "Emergency Contact", type: "tel" },
  { key: "dateOfBirth", label: "Date of Birth", type: "date" },
  { key: "education", label: "Educational Qualification", type: "text" },
  { key: "department", label: "Department", type: "text" },
  { key: "designation", label: "Position / Designation", type: "text" },
];

export default function FacultyProfile({ profile }) {
  if (!profile) {
    return (
      <div className={panel}>
        No faculty profile available.
      </div>
    );
  }

  return (
    <FacultyProfileForm
      key={profile.id}
      profile={profile}
    />
  );
}

function FacultyProfileForm({ profile }) {
  const { actor, commitChange } = usePortal();

  const [editing, setEditing] = useState(false);
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [picture, setPicture] = useState(
    profile.profilePicture || ""
  );
  const [draft, setDraft] = useState({ ...profile });

  const canEdit =
    actor.role === "Faculty" &&
    actor.id === profile.id;

  function startEditing() {
    setDraft({ ...profile });
    setPicture(profile.profilePicture || "");
    setFeedback(null);
    setEditing(true);
  }

  function cancelEditing() {
    setDraft({ ...profile });
    setPicture(profile.profilePicture || "");
    setFeedback(null);
    setEditing(false);
  }

  function handlePicture(event) {
    const file = event.target.files?.[0];

    if (!file) return;

    if (
      !["image/jpeg", "image/png", "image/webp"]
        .includes(file.type)
    ) {
      setFeedback({
        error: true,
        message: "Please select a JPG, PNG or WebP image.",
      });
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setFeedback({
        error: true,
        message: "Profile picture must be smaller than 2 MB.",
      });
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      setPicture(String(reader.result));
      setFeedback(null);
    };

    reader.onerror = () => {
      setFeedback({
        error: true,
        message: "Unable to read the selected image.",
      });
    };

    reader.readAsDataURL(file);
  }

  async function saveProfile(event) {
    event.preventDefault();

    if (!canEdit || pending) return;

    if (!draft.name?.trim()) {
      setFeedback({
        error: true,
        message: "Full name is required.",
      });
      return;
    }

    const unsupportedChanges = fields.some(
      ({ key }) =>
        !["email", "phone"].includes(key) &&
        (draft[key] || "") !== (profile[key] || "")
    ) || picture !== (profile.profilePicture || "");

    if (unsupportedChanges) {
      setFeedback({
        error: true,
        message:
          "Extended profile fields and pictures require backend support. Email and phone can currently be saved.",
      });
      return;
    }

    setPending(true);
    setFeedback(null);

    try {
      await commitChange("/profiles/me", "PATCH", {
        email: draft.email || "",
        phone: draft.phone || "",
      });

      setEditing(false);

      setFeedback({
        error: false,
        message: "Contact information updated successfully.",
      });
    } catch (error) {
      setFeedback({
        error: true,
        message: error.message || "Unable to update profile.",
      });
    } finally {
      setPending(false);
    }
  }

  function renderField(field) {
    return (
      <div key={field.key} className="space-y-2">
        <label
          htmlFor={`faculty-${field.key}`}
          className="block text-sm font-medium text-slate-500"
        >
          {field.label}
        </label>

        {editing ? (
          <input
            id={`faculty-${field.key}`}
            type={field.type}
            value={draft[field.key] || ""}
            required={field.key === "name"}
            disabled={pending}
            max={
              field.type === "date"
                ? new Date().toISOString().slice(0, 10)
                : undefined
            }
            onChange={event =>
              setDraft(previous => ({
                ...previous,
                [field.key]: event.target.value,
              }))
            }
            className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-cyan-600 focus:ring-2 focus:ring-cyan-100"
          />
        ) : (
          <p className="rounded-xl bg-slate-50 px-4 py-3 font-medium text-slate-800">
            {profile[field.key] || "Not provided"}
          </p>
        )}
      </div>
    );
  }

  return (
    <form
      onSubmit={saveProfile}
      className="space-y-6"
    >
      {/* Profile Header */}
      <section className="rounded-2xl bg-gradient-to-r from-slate-950 to-cyan-900 p-7 text-white">

        <p className="text-xs font-semibold tracking-wider text-cyan-300">
          FACULTY PROFILE
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-6">

          <div className="flex h-28 w-28 items-center justify-center overflow-hidden rounded-full border-4 border-white/30 bg-cyan-800">

            {picture ? (
              <img
                src={picture}
                alt="Faculty profile"
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="text-4xl font-bold">
                {(profile.name || "Faculty")
                  .trim()
                  .split(/\s+/)
                  .slice(0, 2)
                  .map(part => part[0])
                  .join("")
                  .toUpperCase()}
              </span>
            )}

          </div>

          <div className="flex-1">

            <h2 className="text-3xl font-bold">
              {profile.name}
            </h2>

            <p className="mt-2 text-cyan-200">
              {profile.designation || "Faculty Member"}
            </p>

            <p className="mt-1 text-sm text-slate-300">
              {profile.department || "Department not provided"}
            </p>

            <p className="mt-2 text-sm text-slate-300">
              Faculty ID: {profile.id}
            </p>

          </div>

          {canEdit && !editing && (
            <button
              type="button"
              onClick={startEditing}
              className="rounded-xl bg-white px-5 py-3 text-sm font-semibold text-slate-900 hover:bg-cyan-50"
            >
              Edit Profile
            </button>
          )}

        </div>

        {editing && (
          <div className="mt-6">

            <label className="inline-block cursor-pointer rounded-xl bg-cyan-700 px-5 py-3 text-sm font-semibold hover:bg-cyan-600">

              Upload / Change Profile Picture

              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handlePicture}
                disabled={pending}
                className="sr-only"
              />

            </label>

            <p className="mt-2 text-xs text-slate-300">
              JPG, PNG or WebP. Maximum 2 MB.
            </p>

          </div>
        )}

      </section>

      {/* Personal Information */}
      <section className={panel}>

        <h3 className="text-xl font-bold text-slate-900">
          Personal Information
        </h3>

        <p className="mt-1 text-sm text-slate-500">
          Manage your personal and contact details.
        </p>

        <div className="mt-6 grid gap-5 sm:grid-cols-2">

          <div className="space-y-2">
            <p className="text-sm font-medium text-slate-500">
              Faculty ID
            </p>

            <p className="rounded-xl bg-slate-100 px-4 py-3 font-medium">
              {profile.id}
            </p>
          </div>

          {fields.slice(0, 5).map(renderField)}

        </div>

      </section>

      {/* Professional Information */}
      <section className={panel}>

        <h3 className="text-xl font-bold text-slate-900">
          Professional Information
        </h3>

        <p className="mt-1 text-sm text-slate-500">
          Academic qualifications and university position.
        </p>

        <div className="mt-6 grid gap-5 sm:grid-cols-2">

          {fields.slice(5).map(renderField)}

        </div>

      </section>

      {/* Feedback */}
      {feedback && (
        <div
          role={feedback.error ? "alert" : "status"}
          className={`rounded-xl border p-4 text-sm ${
            feedback.error
              ? "border-red-200 bg-red-50 text-red-700"
              : "border-green-200 bg-green-50 text-green-700"
          }`}
        >
          {feedback.message}
        </div>
      )}

      {/* Save and Cancel */}
      {editing && (
        <section className="flex flex-wrap justify-end gap-3">

          <button
            type="button"
            onClick={cancelEditing}
            disabled={pending}
            className="rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-100"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={pending}
            className="rounded-xl bg-cyan-700 px-6 py-3 text-sm font-semibold text-white hover:bg-cyan-800 disabled:opacity-50"
          >
            {pending
              ? "Updating..."
              : "Update Information"}
          </button>

        </section>
      )}

    </form>
  );
}
