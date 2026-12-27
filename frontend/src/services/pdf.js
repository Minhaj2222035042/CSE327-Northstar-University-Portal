export async function landscapePdf(){
  const {jsPDF} = await import("jspdf");
  return new jsPDF({orientation:"landscape",format:"a4",unit:"mm"});
}
