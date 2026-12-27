export default function Pagination({page, pages, onChange, className, buttonClass, children}) {
  return <div className={className}>
    <button type="button" className={buttonClass} disabled={page<=1} onClick={()=>onChange(page-1)}>Previous</button>
    {children}
    <button type="button" className={buttonClass} disabled={page>=pages} onClick={()=>onChange(page+1)}>Next</button>
  </div>;
}
