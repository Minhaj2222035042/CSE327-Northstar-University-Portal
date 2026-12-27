export default function Table({headers,rows}) {
  if (!rows.length) return <p className="py-3 text-sm text-slate-600">No records available.</p>;
  return <div className="mt-3 overflow-x-auto"><table className="w-full whitespace-nowrap text-left text-sm [&_td]:p-2 [&_th]:p-2">
    <thead className="bg-slate-100"><tr>{headers.map(h=><th key={h}>{h}</th>)}</tr></thead>
    <tbody>{rows.map((row,i)=><tr className="border-b border-slate-100" key={i}>{row.map((v,j)=><td key={j}>{v??"-"}</td>)}</tr>)}</tbody>
  </table></div>;
}
