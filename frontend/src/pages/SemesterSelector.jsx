import { useEffect, useRef } from "react";
import { semesterOrder } from "../services/academicProgress.js";

const arrow = "grid size-10 shrink-0 place-items-center rounded-full border border-slate-200 bg-white text-cyan-900 shadow-sm transition hover:border-cyan-300 hover:bg-cyan-50 focus-visible:outline-cyan-700 disabled:pointer-events-none disabled:opacity-35 sm:size-11";

export default function SemesterSelector({ semesters, value, onChange, current }) {
  const track = useRef(null);
  const active = useRef(null);
  // Keep undated records accessible after the chronological terms.
  const options = [...new Set(semesters)].sort((a, b) =>
    (semesterOrder(b) ?? -1) - (semesterOrder(a) ?? -1));
  const index = options.indexOf(value);

  useEffect(() => {
    const row = track.current;
    const button = active.current;
    if (!button) return;
    function reveal() {
      const left = button.offsetLeft - (row.clientWidth - button.offsetWidth) / 2;
      row.scrollTo?.({ left });
    }
    reveal();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(reveal);
    observer.observe(row);
    return () => observer.disconnect();
  }, [value, index, options.length]);

  return <div role="group" aria-label="Select semester" className="flex w-full min-w-0 items-center gap-1 sm:gap-3">
    <button type="button" className={arrow} aria-label="Newer semester" disabled={index <= 0}
      onClick={() => onChange(options[index - 1])}>
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 fill-none stroke-current stroke-2"><path d="M15 5l-7 7 7 7" /></svg>
    </button>
    <div ref={track} className="relative flex min-w-0 flex-1 flex-nowrap gap-2 overflow-x-auto overscroll-x-contain p-1.5 motion-safe:scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {options.map(term => {
        const selected = term === value;
        return <button key={term} ref={selected ? active : null} type="button" aria-pressed={selected}
          onClick={() => onChange(term)}
          className={"min-h-11 shrink-0 grow whitespace-nowrap rounded-xl border px-3 text-sm font-semibold transition duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-700 sm:px-5 " +
            (selected ? "border-cyan-800 bg-cyan-800 text-white shadow-md shadow-cyan-900/20"
              : "border-slate-200 bg-slate-50 text-slate-800 hover:border-cyan-300 hover:bg-cyan-50 hover:text-cyan-900")}>
          {term === "Unspecified" ? "Term not recorded" : term}
          {term === current && <span className="sr-only"> (Current)</span>}
        </button>;
      })}
    </div>
    <button type="button" className={arrow} aria-label="Older semester" disabled={index < 0 || index === options.length - 1}
      onClick={() => onChange(options[index + 1])}>
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 fill-none stroke-current stroke-2"><path d="M9 5l7 7-7 7" /></svg>
    </button>
  </div>;
}
