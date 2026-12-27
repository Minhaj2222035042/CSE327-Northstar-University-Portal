import { useId, useMemo, useRef, useState } from "react";

const batch = 40;

export default function EnrollmentPicker({ label, placeholder, options, value, change }) {
  const id = useId();
  const input = useRef(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [limit, setLimit] = useState(batch);
  const selected = options.find(option => option.id === value);
  const results = useMemo(() => {
    const term = query.trim().toLowerCase();
    return term ? options.filter(option => option.search.includes(term)) : options;
  }, [options, query]);

  function close() {
    setOpen(false);
    setActive(-1);
    setLimit(batch);
  }

  function edit(text) {
    if (value) change("");
    setQuery(text);
    setOpen(true);
    setActive(-1);
    setLimit(batch);
  }

  function choose(option) {
    change(option.id);
    setQuery("");
    close();
  }

  function keyDown(event) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Escape" && open) {
      event.preventDefault();
      close();
    } else if (event.key === "Enter" && open) {
      event.preventDefault();
      const option = results[active] ?? (results.length === 1 ? results[0] : null);
      if (option) choose(option);
    } else if (["ArrowDown", "ArrowUp"].includes(event.key)) {
      event.preventDefault();
      setOpen(true);
      if (!results.length) return;
      const next = event.key === "ArrowDown" ? Math.min(active + 1, results.length - 1)
        : Math.max(0, active - 1);
      setActive(next);
      if (next >= limit) setLimit(limit + batch);
      requestAnimationFrame(() => document.getElementById(id + "-" + next)?.scrollIntoView?.({ block: "nearest" }));
    }
  }

  return <div className="relative min-w-0 text-sm">
    <label htmlFor={id} className="mb-1 block font-medium text-slate-900">{label}</label>
    <div className="flex items-center rounded-lg border border-slate-300 bg-white focus-within:border-cyan-600 focus-within:ring-2 focus-within:ring-cyan-100">
      <input id={id} ref={input} role="combobox" autoComplete="off" required
        aria-autocomplete="list" aria-expanded={open} aria-controls={open ? id+"-list" : undefined}
        aria-activedescendant={open && results[active] ? id+"-"+active : undefined}
        placeholder={placeholder} value={selected?.label ?? query}
        className="min-w-0 flex-1 rounded-lg p-2.5 text-slate-900 outline-none"
        onFocus={e => { setOpen(true); e.target.select(); }} onClick={() => setOpen(true)}
        onBlur={close} onChange={e => edit(e.target.value)} onKeyDown={keyDown} />
      {(selected || query) && <button type="button" aria-label={"Clear "+label.toLowerCase()}
        className="px-3 text-xl text-cyan-800 hover:text-slate-950"
        onMouseDown={e => e.preventDefault()} onClick={() => { edit(""); input.current.focus(); }}>&times;</button>}
      <button type="button" tabIndex={-1} aria-label={"Toggle "+label.toLowerCase()+" options"}
        className="px-3 py-2 text-cyan-800" onMouseDown={e => e.preventDefault()}
        onClick={() => { if (open) close(); else { input.current.focus(); setOpen(true); } }}>&#9662;</button>
    </div>
    {open && <div className="absolute z-30 mt-1 w-full rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
      <ul key={query} id={id+"-list"} role="listbox" aria-label={label} className="max-h-64 overflow-y-auto"
        onMouseDown={e => e.preventDefault()}
        onScroll={e => {
          const list = e.currentTarget;
          if (limit < results.length && list.scrollTop + list.clientHeight >= list.scrollHeight - 48) setLimit(limit + batch);
        }}>
        {results.slice(0,limit).map((option,index) => <li key={option.id} id={id+"-"+index}
          role="option" aria-selected={option.id===value}
          className={"cursor-pointer break-words rounded-lg px-3 py-2 " + (active===index ? "bg-cyan-800 text-white" :
            option.id===value ? "bg-cyan-100 text-slate-950" : "text-slate-800 hover:bg-cyan-50")}
          onClick={()=>choose(option)}>{option.label}</li>)}
      </ul>
      {!results.length && <p role="status" className="p-3 text-slate-500">No matching results</p>}
    </div>}
  </div>;
}
