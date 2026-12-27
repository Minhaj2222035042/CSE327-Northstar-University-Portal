import {clock} from "./timetable.js";

function identity(model) {
  return [model.person.name,(model.faculty?"Faculty":"Student")+" ID "+model.person.id,model.semester].join("   |   ");
}

export function scheduleCsv(model) {
  const rows=[["Name","ID","Semester","Day","Start","End","Course","Title","Section","Room","Faculty","Recorded schedule"]];
  function add(s,day="",start="",end=""){
    rows.push([model.person.name,model.person.id,model.semester,day,start,end,s.code,s.title,s.section,s.room,s.facultyName,s.schedule]);
  }
  for(const day of model.days) for(const m of day.entries) add(m.section,day.name,clock(m.start),clock(m.end));
  for(const section of model.incomplete) add(section,"Incomplete");
  return rows.map(row=>row.map(value=>{
    const text=String(value??"");
    return '"'+(/^[=+@\-\t\r\n]/.test(text)?"'":"")+text.replaceAll('"','""')+'"';
  }).join(",")).join("\r\n");
}

export async function schedulePdf(model) {
  const {jsPDF}=await import("jspdf");
  const doc=new jsPDF({orientation:"landscape",format:"a4",unit:"mm"});
  const width=277, gutter=25, cell=(width-gutter)/model.days.length;
  const navy="#0f172a", ink="#1e293b";
  let y;
  function header(){
    doc.setFillColor(navy).rect(10,9,width,18,"F");
    doc.setFont("helvetica","bold").setFontSize(14).setTextColor("#ffffff").text("Northstar University Portal",14,17);
    doc.setFontSize(10).text("Weekly Class Routine",283,17,{align:"right"});
    const line=identity(model);
    doc.setFont("helvetica","normal").setFontSize(10);
    doc.setFontSize(Math.min(10,2680/doc.getTextWidth(line))).text(line,14,23);
    doc.setFillColor("#155e75").rect(10,27,width,9,"F");
    doc.setFont("helvetica","bold").setFontSize(9).text("Time",13,33);
    model.days.forEach((day,i)=>doc.text(day.name,35+(i+.5)*cell,33,{align:"center"}));
    y=36;
  }
  header();
  // Stack simultaneous meetings in additional rows instead of drawing over another class.
  function row(label,items,full=false){
    const w=full?width-gutter:cell;
    doc.setFont("helvetica","bold").setFontSize(8);
    const cards=items.map(m=>{
      if(!m) return null;
      const s=m.section;
      const fields=[s.code+" | Sec "+s.section,s.title,
        full?s.schedule || "Time TBA":clock(m.start)+" - "+clock(m.end),s.room,s.facultyName];
      if(model.faculty && s.enrolled!=null) fields.push(s.enrolled+" enrolled");
      return {color:s.color,lines:fields.flatMap(t=>doc.splitTextToSize(String(t),w-6))};
    });
    const lines=Math.max(2,...cards.map(c=>c?.lines.length || 0));
    for(let offset=0;offset<lines;){
      const count=Math.min(40,lines-offset);
      const height=count*3.6+7;
      if(y+height>198){doc.addPage();header();}
      doc.setDrawColor("#cbd5e1").setLineWidth(.2).setTextColor(ink).setFontSize(8);
      doc.rect(10,y,gutter,height).text(offset?"Continued":label,12,y+6);
      cards.forEach((card,i)=>{
        const x=35+i*w;
        doc.rect(x,y,w,height);
        if(!card || offset>=card.lines.length) return;
        doc.setFillColor(card.color[0]).roundedRect(x+1,y+1,w-2,height-2,1,1,"F");
        doc.setFillColor(card.color[1]).rect(x+1,y+2,.8,height-4,"F");
        card.lines.slice(offset,offset+count).forEach((line,j)=>{
          doc.setTextColor(!offset && !j?card.color[1]:ink).text(line,x+3,y+6+j*3.6);
        });
      });
      y+=height;
      offset+=count;
    }
  }
  for(const start of [...new Set(model.sessions.map(m=>m.start))].sort((a,b)=>a-b)){
    const groups=model.days.map(d=>d.entries.filter(m=>m.start===start));
    const depth=Math.max(...groups.map(g=>g.length));
    for(let n=0;n<depth;n++) row(clock(start),groups.map(g=>g[n]));
  }
  for(const section of model.incomplete) row("Incomplete",[{section}],true);
  if(!model.sections) doc.setTextColor(ink).text("No classes for this semester.",12,45);
  const pages=doc.getNumberOfPages();
  for(let i=1;i<=pages;i++){
    doc.setPage(i).setFontSize(8).setTextColor("#475569").text(i+" / "+pages,286,204,{align:"right"});
  }
  return doc;
}

export async function exportSchedule(type,model) {
  const name=("Schedule-"+model.person.id+"-"+model.semester).replace(/[^\w.-]/g,"_");
  if(type==="print"){
    const tab=window.open("","_blank");
    if(!tab) throw new Error("Allow popups to print your schedule.");
    try{
      const doc=await schedulePdf(model);
      doc.autoPrint();
      const url=doc.output("bloburl");
      tab.location.replace(url);
      setTimeout(()=>URL.revokeObjectURL(url),120000);
    }catch(error){tab.close();throw error;}
  }else if(type==="pdf"){
    (await schedulePdf(model)).save(name+".pdf");
  }else{
    const link=document.createElement("a");
    link.href=URL.createObjectURL(new Blob(["\ufeff",scheduleCsv(model)],{type:"text/csv;charset=utf-8"}));
    link.download=name+".csv";
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  }
}
