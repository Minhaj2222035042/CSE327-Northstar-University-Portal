import { confirmAction } from "../components/common/confirmAction";
import SemesterSelector from "./SemesterSelector.jsx";
import { useEffect, useState } from "react";
import { API_URL, request } from "../services/authService";

const panel = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";
const field = "block w-full min-w-0 rounded-lg border border-slate-300 bg-white p-2 text-sm";
const action = "font-semibold text-cyan-800 hover:underline disabled:opacity-50";

function send(data, id, progress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(id ? "PUT" : "POST", API_URL + "/materials" + (id ? "/" + id : ""));
    xhr.withCredentials = true;
    xhr.responseType = "json";
    xhr.upload.onprogress = e => e.lengthComputable && progress(Math.round(100 * e.loaded / e.total));
    xhr.onerror = () => reject(new Error("Connection lost. Refresh before retrying."));
    xhr.onload = () => xhr.response?.success ? resolve() : reject(new Error(xhr.response?.message || "Upload failed."));
    xhr.send(data);
  });
}

function Picker({ label, options, value, change }) {
  return <label className="grid min-w-0 gap-2 font-medium">{label}
    <select className={field} value={value} onChange={e => change(e.target.value)}>
      {options.map(([id, text]) => <option key={id} value={id}>{text}</option>)}
    </select>
  </label>;
}

export default function StudyMaterials({ faculty, initialSection }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [selection, select] = useState(initialSection || "");
  const [revision, refresh] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    request("/materials", { signal: controller.signal }).then(setData).catch(e => {
      if (!controller.signal.aborted) setError(e.message);
    });
    return () => controller.abort();
  }, [revision]);
  function reload() {
    setError("");
    setData(null);
    refresh(n => n + 1);
  }
  const sections = data?.sections || [];
  const current = sections.find(s => s.section_id === selection) || sections[0];
  const term = sections.filter(s => s.semester === current.semester);
  const course = term.filter(s => s.course_code === current.course_code);
  return <section className="grid min-w-0 gap-5 text-sm text-slate-800">
    <h1 className="text-2xl font-bold">Study Materials</h1>
    {error ? <p role="alert">{error} <button className={action} onClick={reload}>Retry</button></p>
      : !data ? <p>Loading materials…</p> : !current ? <p>No courses available.</p> : <>
      <div className={panel + " grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]"}>
        <div className="col-span-full min-w-0">
          <h2 className="mb-2 font-semibold">Semester</h2>
          <SemesterSelector semesters={sections.map(s => s.semester)} value={current.semester}
            onChange={v => select(sections.find(s => s.semester === v).section_id)} />
        </div>
        <Picker label="Course" value={current.course_code} options={[...new Map(term.map(s => [s.course_code, s.course_code + " · " + s.course_title]))]}
          change={v => select(term.find(s => s.course_code === v).section_id)} />
        <Picker label="Section" value={current.section_id} options={course.map(s => [s.section_id, s.section_number])} change={select} />
      </div>
      <Library key={current.section_id} id={current.section_id} faculty={faculty} reload={reload}
        rows={data.materials.filter(m => m.section_id === current.section_id)} />
    </>}
  </section>;
}

function Library({ id, faculty, rows, reload }) {
  const [edit, setEdit] = useState(null);
  const [search, setSearch] = useState("");
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState("");
  const visible = rows.filter(m => (m.title + " " + m.lecture_number).toLowerCase().includes(search.trim().toLowerCase()));
  const busy = progress !== null;
  async function save(event, remove) {
    event.preventDefault();
    if (remove && !confirmAction("Delete " + remove.title + "?")) return;
    setError("");
    setProgress(0);
    try {
      if (remove) await request("/materials/" + remove.material_id, { method: "DELETE" });
      else {
        const data = new FormData(event.currentTarget);
        data.set("section_id", id);
        if (data.get("file").size > 25 * 1024 ** 2) throw new Error("Maximum file size is 25 MB.");
        await send(data, edit?.material_id, setProgress);
      }
      reload();
    } catch (e) {
      setError(e.message);
      setProgress(null);
    }
  }
  return <>
    {faculty && <form key={edit?.material_id || "new"} className={panel} onSubmit={e => save(e)}>
      <fieldset disabled={busy} className="grid min-w-0 gap-4 sm:grid-cols-2">
        <legend className="mb-4 text-lg font-bold">{edit ? "Edit material" : "Upload material"}</legend>
        <label>Title<input className={field} name="title" required maxLength={180} defaultValue={edit?.title} /></label>
        <label>Lecture number or topic<input className={field} name="lecture_number" required maxLength={100} defaultValue={edit?.lecture_number} /></label>
        <label>Description (optional)<textarea className={field} name="description" maxLength={2000} defaultValue={edit?.description} /></label>
        <label className="min-w-0">{edit ? "Replacement file (optional)" : "File"}
          <input className={field} type="file" name="file" required={!edit} accept=".pdf,.ppt,.pptx,.doc,.docx" />
          <span className="text-xs text-slate-500">PDF, PowerPoint or Word · Up to 25 MB</span>
        </label>
        <div className="flex items-center gap-4">
          <button className="rounded-lg bg-cyan-800 px-4 py-2 font-semibold text-white">{edit ? "Save changes" : "Upload"}</button>
          {edit && <button type="button" onClick={() => setEdit(null)}>Cancel</button>}
        </div>
      </fieldset>
      {busy && <progress className="mt-3 w-full" aria-label="Upload progress" value={progress} max="100" />}
      {error && <p role="alert" className="mt-2 text-red-700">{error}</p>}
    </form>}
    <div className={panel + " min-w-0"}>
      <input type="search" className={field} aria-label="Search materials" placeholder="Search by title or lecture number" value={search} onChange={e => setSearch(e.target.value)} />
      {!visible.length ? <p className="mt-5">{rows.length ? "No matching materials." : "No materials uploaded yet."}</p> :
      <div className="overflow-x-auto"><table className="mt-4 w-full text-left">
        <thead className="bg-slate-50 text-slate-600"><tr>{["Lecture", "Material", "Faculty", "Actions"].map(h => <th className="p-3" key={h}>{h}</th>)}</tr></thead>
        <tbody>{visible.map(m => {
          const url = API_URL + "/materials/" + m.material_id;
          return <tr key={m.material_id} className="border-t border-slate-100 align-top">
            <td className="p-3">{m.lecture_number}</td>
            <td className="min-w-48 max-w-xs break-words p-3"><strong>{m.title}</strong>
              <p className="whitespace-pre-wrap">{m.description}</p>
              <small>{m.original_file_name.split(".").pop().toUpperCase()} · {m.uploaded_at.slice(0,10)}</small></td>
            <td className="p-3">{m.faculty_name}</td>
            <td className="p-3"><div className="flex flex-wrap gap-3">
              {m.file_type === "application/pdf" && <a className={action} target="_blank" rel="noreferrer" href={url + "/preview"}>Preview</a>}
              <a className={action} href={url + "/download"}>Download</a>
              {faculty && <>
                <button disabled={busy} className={action} onClick={() => { setEdit(m); setError(""); document.querySelector('input[name="title"]')?.focus(); }}>Edit</button>
                <button disabled={busy} className="font-semibold text-red-700" onClick={e => save(e,m)}>Delete</button>
              </>}
            </div></td>
          </tr>;
        })}</tbody>
      </table></div>}
    </div>
  </>;
}
