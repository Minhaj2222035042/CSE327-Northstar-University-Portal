import { useState } from "react";
import { usePortal } from "../context/usePortal.js";

export default function PortalProfile({ profile }) {
  const { actor, commitChange } = usePortal();
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState(null);
  if (!profile) return <p className="rounded-2xl bg-white p-5">No profile record available.</p>;

  const ownProfile = actor.role !== "Admin" && actor.id === profile.id;

  async function save(event) {
    event.preventDefault();
    setPending(true);
    try {
      const fields = Object.fromEntries(new FormData(event.currentTarget));
      await commitChange("/profiles/me", "PATCH", fields);
      setFeedback({ message: "Contact information saved." });
    } catch (error) {
      setFeedback({ message: error.message, error: true });
    } finally {
      setPending(false);
    }
  }

  const details = [
    ["University ID", profile.id], ["Department", profile.department],
    ["Designation", profile.designation], ["Email", profile.email], ["Phone", profile.phone],
  ];
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="text-xl font-semibold">{profile.name}</h2>
      <dl className="mt-4 grid gap-4 sm:grid-cols-2">
        {details.filter(([, value]) => value).map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-slate-500">{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {ownProfile && (
        <form className="mt-6 border-t border-slate-200 pt-5" onSubmit={save}>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-sm">Email
              <input className="rounded-lg border border-slate-300 p-2" name="email" type="email"
                defaultValue={profile.email ?? ""} maxLength={150} />
            </label>
            <label className="grid gap-1 text-sm">Phone
              <input className="rounded-lg border border-slate-300 p-2" name="phone" type="tel"
                defaultValue={profile.phone ?? ""} maxLength={30} />
            </label>
          </div>
          <button className="mt-4 rounded-lg bg-cyan-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
            disabled={pending}>{pending ? "Saving…" : "Save contact details"}</button>
          {feedback && <p className="mt-3 text-sm" role={feedback.error ? "alert" : "status"}>{feedback.message}</p>}
        </form>
      )}
    </section>
  );
}
