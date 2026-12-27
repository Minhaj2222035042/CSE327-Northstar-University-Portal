import {useState} from "react";

export function usePage(rows,filter,size=25) {
  const [selection,set]=useState({filter,page:1});
  const count=Math.max(1,Math.ceil(rows.length/size));
  const page=selection.filter===filter?Math.min(selection.page,count):1;
  const start=(page-1)*size;
  const style="rounded-lg border bg-white px-3 py-2 disabled:opacity-40";
  const controls=count>1 && <div className="my-3 flex flex-wrap items-center gap-3 text-sm">
    <button type="button" className={style} disabled={page===1} onClick={()=>set({filter,page:page-1})}>Previous</button>
    <span>{start+1} to {Math.min(start+size,rows.length)} of {rows.length}</span>
    <button type="button" className={style} disabled={page===count} onClick={()=>set({filter,page:page+1})}>Next</button>
  </div>;
  return [rows.slice(start,start+size),controls];
}
