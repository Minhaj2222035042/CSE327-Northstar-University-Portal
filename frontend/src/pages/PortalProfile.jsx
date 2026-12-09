export default function PortalProfile({ profile }) {
  if (!profile) return <p className="rounded-2xl bg-white p-5">No profile record available.</p>;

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
    </section>
  );
}
