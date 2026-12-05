import {STAFF_BOOKING_PASSCODE,appointmentSlotLabel} from "../../lib/booking-schedule";
import {EMAIL_WARNING,notificationWarning} from "../../lib/booking-messages";
import {reserve,notificationResult,bookingError} from "../../lib/booking-store";
import { EmailConfigurationError, getNamecheapConfiguration, sendNamecheapEmail, type EmailAttachment } from "../../lib/namecheap-email";

const escapeHtml=(value:FormDataEntryValue|null)=>String(value||"Not provided")
  .replaceAll("&","&amp;")
  .replaceAll("<","&lt;")
  .replaceAll(">","&gt;")
  .replaceAll('"',"&quot;")
  .replaceAll("'","&#039;");

export async function POST(request:Request){
  if(Number(request.headers.get("content-length")||0)>6*1024*1024)return Response.json({error:"The recording is too large. Please record a shorter message."},{status:413});
  let form:FormData;
  try{form=await request.formData();}catch{return Response.json({error:"The form could not be read. Please try again."},{status:400});}

  const staffPasscode=form.get("staff booking passcode");
  const staffBooking=staffPasscode===STAFF_BOOKING_PASSCODE;
  if(staffPasscode!==null&&!staffBooking)return Response.json({error:"Incorrect staff passcode."},{status:403});
  form.delete("staff booking passcode");
  if(staffBooking&&!String(form.get("name")||"").trim())return Response.json({error:"Please enter your name."},{status:400});
  const selectedMethods=String(form.get("contact methods")||"").split(",").map(method=>method.trim());
  const googleMeetSelected=selectedMethods.includes("Google Meet");
  if(!staffBooking&&selectedMethods.includes("Zoom")){
    const contact=String(form.get("Zoom WhatsApp or email")||"").trim();
    if(!(/^[^\s@]+@[^\s@]+$/.test(contact)||(/^[+\d\s().-]+$/.test(contact)&&/\d/.test(contact))))return Response.json({error:"Please provide your WhatsApp number with country code or email for Zoom."},{status:400});
    form.set("Zoom WhatsApp or email",contact);
  }
  if(!staffBooking&&googleMeetSelected&&!String(form.get("Google Meet WhatsApp or email")||"").trim())return Response.json({error:"Please provide your WhatsApp number or email for Google Meet."},{status:400});
  let voiceAttachment:EmailAttachment|undefined;
  const recording=form.get("voice recording");
  if (recording!==null) {
    if (typeof recording === "string" || !recording.size || recording.size>5*1024*1024) return Response.json({error:"Please record a voice message smaller than 5 MB."},{status:400});
    const type=recording.type.split(";")[0].toLowerCase();
    const extensions:Record<string,string>={"audio/webm":"webm","audio/mp4":"m4a","audio/ogg":"ogg"};
    if (!extensions[type]) return Response.json({error:"Unsupported recording format. Please record again or use the text box."},{status:400});
    const bytes=new Uint8Array(await recording.arrayBuffer());
    const starts=(values:number[])=>values.every((value,index)=>bytes[index]===value);
    if (!(type==="audio/webm"&&starts([0x1a,0x45,0xdf,0xa3]) || type==="audio/ogg"&&starts([0x4f,0x67,0x67,0x53]) || type==="audio/mp4"&&String.fromCharCode(...bytes.slice(4,8))==="ftyp")) return Response.json({error:"The recording is invalid. Please record again."},{status:400});
    let binary="";for(let offset=0;offset<bytes.length;offset+=16384)binary+=String.fromCharCode(...bytes.subarray(offset,offset+16384));
    voiceAttachment={filename:`counselling-voice-message.${extensions[type]}`,contentType:type,base64:btoa(binary)};
  }
  try {
    getNamecheapConfiguration("appointment");
  } catch (error) {
    if (error instanceof EmailConfigurationError) return Response.json({error:"The email service is not configured yet. Please email hello@jesscounselling.online directly."},{status:503});
    throw error;
  }

  const generateReference=!String(form.get("booking id")||"").trim();
  let reservation:Awaited<ReturnType<typeof reserve>>;
  try { reservation=await reserve("appointment",String(form.get("appointment date")||""),String(form.get("appointment time (Indian Time)")||""),request.headers.get("Idempotency-Key")||"",0,String(form.get("name")||""),0,generateReference,String(form.get("appointment type")||""),generateReference?"":String(form.get("booking id")||""),!staffBooking); } catch(e){return bookingError(e);}
  const generatedReference=generateReference?reservation.reference:"";
  if(reservation.existing)return Response.json({ok:true,bookingId:reservation.id,...(generatedReference?{bookingReference:generatedReference}:{}),warning:notificationWarning(reservation.notification)});
  if(generatedReference)form.set("booking id",generatedReference);
  const name=escapeHtml(form.get("name"));
  const age=escapeHtml(form.get("age"));
  // Reuse a supplied Case ID in the booking correspondence.
  const suppliedBookingId=String(form.get("booking id")||"").trim();
  const methods=String(form.get("contact methods")||"Not provided");
  const contactRows=methods.split(",").map(method=>method.trim()).filter(Boolean).map(method=>{
    const detail=escapeHtml(form.get("contact_"+method))+(method==="Google Meet"?`<br/><span style="font-weight:400">WhatsApp or email: ${escapeHtml(form.get("Google Meet WhatsApp or email"))}</span>`:method==="Zoom"?`<br/><span style="font-weight:400">WhatsApp or email: ${escapeHtml(form.get("Zoom WhatsApp or email"))}</span>`:"");
    return `<tr><td style="padding:6px 0;color:#51636a;width:42%;vertical-align:top;">${escapeHtml(method)}</td><td style="padding:6px 0;color:#071a58;font-weight:600;vertical-align:top;">${detail}</td></tr>`;
  }).join("");
  const appointmentDate=escapeHtml(form.get("appointment date"));
  const timeField="appointment time (Indian Time)";
  const startTime=String(form.get(timeField)||"");
  const timeRange=!staffBooking&&form.get("booking source")==="apt"?startTime:appointmentSlotLabel(startTime,String(form.get("appointment type")||""));
  const appointmentTime=escapeHtml(timeRange);
  const section=(title:string,content:string)=>`<tr><td style="padding:0 28px 20px;"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;background:#f4f7e8;border-radius:10px;"><tr><td style="padding:11px 16px;background:#6f7f32;color:#fff;font-size:16px;font-weight:700;border-radius:10px 10px 0 0;">${title}</td></tr><tr><td style="padding:14px 16px;">${content}</td></tr></table></td></tr>`;

  const html=`<!doctype html><html><body style="margin:0;padding:0;background:#eef7f2;font-family:Arial,Helvetica,sans-serif;color:#071a58;"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;background:#eef7f2;"><tr><td align="center" style="padding:24px 12px;"><table role="presentation" width="640" cellspacing="0" cellpadding="0" style="width:100%;max-width:640px;border-collapse:collapse;background:#fff;border:1px solid #d7dfdd;border-radius:14px;overflow:hidden;">
    <tr><td style="padding:26px 28px 20px;background:#071a58;color:#fff;"><div style="font-family:Georgia,'Times New Roman',serif;font-size:30px;font-weight:700;">Jess Counselling</div><span style="display:inline-block;margin-top:7px;padding:3px 9px;background:#fff3a3;color:#111;border-radius:4px;font-family:Georgia,'Times New Roman',serif;font-size:15px;">Online Counselling Services</span><div style="margin-top:14px;font-size:22px;font-weight:700;">New Appointment Booking</div></td></tr>
    ${section("Client",name)}
    ${section("Age",age)}
    ${suppliedBookingId?section("Case ID",escapeHtml(suppliedBookingId)):""}
    ${section("Counselling Contact Method",`<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">${contactRows}</table>`)}
    ${String(form.get("appointment type")||"").trim()?section("Appointment Type",escapeHtml(form.get("appointment type"))):""}
    ${section("Appointment",`<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;"><tr><td style="padding:6px 0;color:#51636a;width:42%;">Date</td><td style="padding:6px 0;color:#071a58;font-weight:600;">${appointmentDate}</td></tr><tr><td style="padding:6px 0;color:#51636a;">Time</td><td style="padding:6px 0;color:#071a58;font-weight:600;">${appointmentTime} <span style="background:#fff3a3;color:#111;padding:1px 5px;">(Indian Time)</span></td></tr></table>`)}
    ${String(form.get("support requested")||"").trim()?section("Areas of Support",escapeHtml(form.get("support requested"))):""}
    ${String(form.get("additional information")||"").trim()?section("Additional Information",`<div style="white-space:pre-wrap;line-height:1.55">${escapeHtml(form.get("additional information"))}</div>`):""}
    ${voiceAttachment?section("Voice Recording","The client’s voice recording is attached to this email."):""}
    <tr><td style="padding:2px 28px 26px;text-align:center;color:#66777b;font-size:12px;">Submitted through the private Jess Counselling appointment page.</td></tr>
  </table></td></tr></table></body></html>`;

  const rows:string[]=suppliedBookingId?[`Case ID: ${suppliedBookingId}`]:[];
  form.forEach((value,label)=>{if(typeof value==="string"&&label!=="booking id"&&label!=="booking source"&&label!=="confirmation email")rows.push(`${label}: ${label===timeField?timeRange:value}`)});
  if(voiceAttachment)rows.push("Voice recording: attached");
  try {
    await sendNamecheapEmail({subject:`${form.get("name")}: Appointment${voiceAttachment?" 🔴 (Voice attached)":""}`,html,text:rows.join("\n"),attachment:voiceAttachment}, "appointment");
  } catch {
    try {await notificationResult(reservation.id,'failed');}catch{}
    return Response.json({ok:true,bookingId:reservation.id,...(generatedReference?{bookingReference:generatedReference}:{}),warning:EMAIL_WARNING});
  }
  try {await notificationResult(reservation.id,'sent');}catch{}
  return Response.json({ok:true,bookingId:reservation.id,...(generatedReference?{bookingReference:generatedReference}:{})});
}
