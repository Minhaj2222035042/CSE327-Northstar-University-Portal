export const localTime = value => new Date(value).toLocaleString("en-GB",{timeZone:"Asia/Dhaka"});
export const columns = ["Time (Dhaka)","Role","Actor ID","Name","Department","Activity","Course","Section","Semester","Target","Description","Status"];
export function cells(r) {
  return [localTime(r.timestamp),r.actorRole,r.actorId,r.actorName,r.department,r.action,r.course,
    r.sectionNumber,r.semester,[r.targetType,r.targetId].filter(Boolean).join(" "),r.note,r.status].map(v=>String(v ?? ""));
}
export function csv(rows) {
  const escape = value => '"' + (/^\s*[=+@-]/.test(value) ? "'" : "") + value.replaceAll('"','""') + '"';
  return [columns,...rows.map(cells)].map(row=>row.map(escape).join(",")).join("\r\n");
}
export async function exportActivities(rows,type) {
  if (type==="CSV") {
    const link=document.createElement("a");
    link.href=URL.createObjectURL(new Blob(["\ufeff",csv(rows)],{type:"text/csv;charset=utf-8"}));
    link.download="northstar-activities.csv";
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
    return;
  }
  const {jsPDF}=await import("jspdf");
  const pdf=activityPdf(jsPDF,rows);
  pdf.save("northstar-activities.pdf");
}
export function activityPdf(jsPDF,rows) {
  const pdf=new jsPDF();
  let y=0;
  function header() {
    pdf.setFontSize(14).setTextColor(10,70,90).text("Northstar University  /  Activity History",14,16);
    pdf.setFontSize(9).text("Asia/Dhaka   |   "+rows.length+" records   |   Page "+pdf.getNumberOfPages(),14,23);
    y=33;
  }
  header();
  for (const row of rows) {
    const [time,role,id,name,dept,action,course,section,term,target,note,status]=cells(row);
    const lines=pdf.splitTextToSize([time,role,id,name,dept,status].filter(Boolean).join("  |  ")+"\n"+
      [action,course,section && "Section "+section,term,target].filter(Boolean).join("  /  ")+"\n"+note,180);
    if (y+lines.length*5>282) {pdf.addPage();header();}
    pdf.setTextColor(25,42,60).text(lines,14,y);
    y+=lines.length*5+4;
  }
  return pdf;
}
