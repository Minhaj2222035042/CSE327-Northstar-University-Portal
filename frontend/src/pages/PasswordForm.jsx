import {useState} from "react";
import {request} from "../services/authService";

export default function PasswordForm() {
  const [message,set]=useState("");
  const [pending,wait]=useState(false);
  async function save(event) {
    event.preventDefault();
    const form=event.currentTarget;
    wait(true);
    try {
      await request("/auth/password",{method:"PUT",body:JSON.stringify(Object.fromEntries(new FormData(form)))});
      form.reset();
      set("Password changed. Other sessions have been signed out.");
    } catch(e){set(e.message);} finally {wait(false);}
  }
  return <details className="mt-5 rounded-2xl border border-slate-200 bg-white p-5">
    <summary className="cursor-pointer font-semibold">Change password</summary>
    <form className="mt-4 grid max-w-md gap-3" onSubmit={save}>
      <label className="grid gap-1">Current password<input className="rounded border p-2" type="password" required name="current" autoComplete="current-password"/></label>
      <label className="grid gap-1">New password (10 to 256 characters)<input className="rounded border p-2" type="password" required name="replacement" minLength={10} maxLength={256} autoComplete="new-password"/></label>
      <button disabled={pending} className="rounded bg-cyan-800 p-2 text-white">Update password</button>
      {message && <p role="status">{message}</p>}
    </form>
  </details>;
}
