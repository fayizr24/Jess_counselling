import {jsPDF} from "jspdf";
import {regularFont,boldFont} from "./appointment-pdf-fonts";
import {appointmentPdfLogo} from "./appointment-pdf-logo";
import emblemStamp from "../../public/assets/emblem-stamp.png?inline";
import instagramIcon from "../../public/assets/instagram-pdf.png?inline";
import whatsappIcon from "../../public/assets/whatsapp.jpg?inline";
import {APPOINTMENT_TYPES,appointmentSlotLabel} from "./booking-schedule";

/** The same appointment content, laid out for readable A4 printing. */
export function createAppointmentPdfBlob(details:Record<string,string>){
  const doc=new jsPDF({unit:"pt",format:"a4"});
  doc.addFileToVFS("JessSans-Regular.ttf",regularFont);
  doc.addFont("JessSans-Regular.ttf","JessSans","normal");
  doc.addFileToVFS("JessSans-Bold.ttf",boldFont);
  doc.addFont("JessSans-Bold.ttf","JessSans","bold");
  const normalized=(value:string)=>(value||"Not provided").replace(/[—–]/g,"-").replace(/’/g,"'");
  const width=doc.internal.pageSize.getWidth(),height=doc.internal.pageSize.getHeight();
  const margin=42,contentWidth=width-margin*2,bottom=height-margin;
  const green:[number,number,number]=[0,102,81];
  const ink:[number,number,number]=[27,51,49];
  const muted:[number,number,number]=[83,105,96];
  const sage:[number,number,number]=[238,245,232];
  const cream:[number,number,number]=[255,253,245];
  const highlight:[number,number,number]=[255,250,219];
  let y=0;

  const pageHeader=()=>{
    doc.setFillColor(...cream);doc.rect(0,0,width,height,"F");
    doc.setFillColor(220,227,189);doc.rect(0,0,width,111,"F");
    doc.setFillColor(255,255,255);doc.roundedRect(margin,14,260,83,5,5,"F");
    doc.addImage(appointmentPdfLogo,"PNG",margin+7,14,246,246/3,"Logo-Two-Heads-5","FAST");
    const titleX=width-margin-227;
    doc.setFillColor(...highlight);doc.roundedRect(titleX,41,227,29,5,5,"F");
    doc.setTextColor(...ink);doc.setFont("JessSans","bold");doc.setFontSize(14);
    doc.text("Appointment Booking",titleX+12,60);
    y=135;
  };
  const newPage=()=>{doc.addPage();pageHeader();};
  const ensure=(required:number)=>{if(y+required>bottom)newPage();};
  pageHeader();
  doc.setFont("JessSans","bold");doc.setFontSize(11);doc.setTextColor(...green);
  doc.text("Appointment Details",margin,y);y+=14;

  const contactDetails=Object.entries(details).filter(([key,value])=>key.startsWith("contact_")&&value.trim()).map(([key,value])=>key.slice(8)+": "+value.trim()).join("; ");
  const appointmentType=(details["appointment type"]||"").trim();
  const startTime=details["appointment time (Indian Time)"]?.trim();
  const timeLabel=startTime?`${appointmentSlotLabel(startTime,appointmentType)} (Indian Time)`:"Not provided";
  const rows=[["Name",details.name],["Contact method",details["contact methods"]],["Contact details",contactDetails],["Appointment date",details["appointment date"]],["Session time",timeLabel]];
  if((details["contact methods"]||"").split(",").some(method=>method.trim()==="Google Meet")&&details["Google Meet WhatsApp or email"]?.trim())rows.splice(rows.findIndex(row=>row[0]==="Appointment date"),0,["WhatsApp / email (Meet)",details["Google Meet WhatsApp or email"].trim()]);
  if((details["contact methods"]||"").split(",").some(method=>method.trim()==="Zoom")&&details["Zoom WhatsApp or email"]?.trim())rows.splice(rows.findIndex(row=>row[0]==="Appointment date"),0,["WhatsApp / email (Zoom)",details["Zoom WhatsApp or email"].trim()]);
  if(appointmentType){
    rows.splice(rows.findIndex(row=>row[0]==="Appointment date"),0,["Appointment Type",appointmentType]);
  }
  const fees: Readonly<Record<string,string>> = {
    [APPOINTMENT_TYPES[0]]: "₹990",
    [APPOINTMENT_TYPES[1]]: "₹750",
    [APPOINTMENT_TYPES[2]]: "₹450",
    [APPOINTMENT_TYPES[3]]: "Free",
  };
  rows.push(["Counselling Fee",fees[appointmentType]],["Counsellor Name","Jasseela"]);
  const suppliedBookingId=(details["booking id"]||"").trim();
  if(suppliedBookingId)rows.splice(1,0,["Case ID",suppliedBookingId]);
  for(const [index,[label,value]] of rows.entries()){
    doc.setFont("JessSans","normal");doc.setFontSize(10.5);
    const lines:string[]=doc.splitTextToSize(normalized(value||"Not provided"),contentWidth-176);
    let cursor=0;
    while(cursor<lines.length){
      ensure(30);
      const count=Math.max(1,Math.floor((bottom-y-20)/13));
      const part=lines.slice(cursor,cursor+count);
      const rowHeight=Math.max(30,part.length*13+17);
      doc.setFillColor(...(index%2===0?sage:[255,255,255] as [number,number,number]));
      doc.rect(margin,y,contentWidth,rowHeight,"F");
      doc.setFillColor(...green);doc.rect(margin,y,3,rowHeight,"F");
      doc.setFont("JessSans","bold");doc.setFontSize(9);doc.setTextColor(...muted);
      doc.text(label+":",margin+14,y+20);
      doc.setFont("JessSans",["Appointment date","Session time","WhatsApp / email (Meet)","Appointment Type","Counselling Fee"].includes(label)?"bold":"normal");doc.setFontSize(10.5);doc.setTextColor(...ink);
      doc.text(part,margin+164,y+20,{lineHeightFactor:13/10.5});
      y+=rowHeight;cursor+=part.length;
      if(cursor<lines.length)newPage();
    }
  }
  y+=10;
  doc.setFont("JessSans","normal");doc.setFontSize(9.5);
  doc.setFont("JessSans","bold");
  const payment=doc.splitTextToSize("Payment instructions will be sent to you separately. Appointments are confirmed only after receiving the payment.",contentWidth-30);
  doc.setFont("JessSans","normal");
  const contactNote=doc.splitTextToSize("You can contact us by WhatsApp or Instagram to change or cancel a booked appointment.",contentWidth-30);
  const disclaimerPrefix="Counselling disclaimer can be found at ";
  const disclaimerAddress="www.jesscounselling.online/disclaimer";
  const noteLineHeight=11.5;
  const noteHeight=(payment.length+3+contactNote.length)*noteLineHeight+19;ensure(noteHeight);
  doc.setFontSize(9.5);
  doc.setFillColor(...highlight);doc.roundedRect(margin,y,contentWidth,noteHeight,5,5,"F");
  doc.setTextColor(...ink);doc.setFont("JessSans","bold");
  doc.text(payment,margin+14,y+16,{lineHeightFactor:noteLineHeight/9.5});
  doc.setFont("JessSans","normal");
  doc.text(contactNote,margin+14,y+16+(payment.length+1)*noteLineHeight,{lineHeightFactor:noteLineHeight/9.5});
  const disclaimerY=y+16+(payment.length+2+contactNote.length)*noteLineHeight;
  doc.setFontSize(7);
  doc.text(disclaimerPrefix,margin+14,disclaimerY);
  const disclaimerX=margin+14+doc.getTextWidth(disclaimerPrefix);
  doc.textWithLink(disclaimerAddress,disclaimerX,disclaimerY,{url:"https://"+disclaimerAddress});
  doc.text(".",disclaimerX+doc.getTextWidth(disclaimerAddress),disclaimerY);
  y+=noteHeight+12;

  ensure(124);
  doc.setDrawColor(176,194,174);
  doc.setLineWidth(.6);
  doc.line(margin,y,width-margin,y);
  const columns=[margin+contentWidth/6,width/2,width-margin-contentWidth/6];
  const iconY=y+10;
  const [mailX,whatsappX,instagramX]=columns;
  doc.setDrawColor(...green);
  doc.setLineWidth(1);
  doc.roundedRect(mailX-6,iconY+1,12,9,1,1);
  doc.line(mailX-5,iconY+3,mailX,iconY+6);
  doc.line(mailX,iconY+6,mailX+5,iconY+3);
  doc.addImage(whatsappIcon,"JPEG",whatsappX-7,iconY-1,14,14,"WhatsApp");
  doc.addImage(instagramIcon,"PNG",instagramX-6,iconY,12,12,"Instagram");
  doc.setFont("JessSans","normal");
  doc.setFontSize(8.5);
  doc.setTextColor(0,78,173);
  const link=(label:string,x:number,offset:number,url:string)=>{
    doc.textWithLink(label,x-doc.getTextWidth(label)/2,y+offset,{url});
  };
  link("hello@jesscounselling.online",mailX,34,"mailto:hello@jesscounselling.online");
  link("+91 989 529 6274",whatsappX,34,"https://wa.me/919895296274");
  link("+91 8113 099 754",whatsappX,45,"https://wa.me/918113099754");
  link("@jesscounselling",instagramX,34,"https://www.instagram.com/jesscounselling/");
  doc.setFontSize(7.5);
  doc.setTextColor(...muted);
  doc.text("(Text or recorded voice only)",whatsappX,y+55,{align:"center"});
  doc.addImage(emblemStamp,"PNG",width/2-30,y+62,60,60,"Emblem-Stamp","FAST");
  return doc.output("blob");
}
