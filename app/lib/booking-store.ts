import {ensureBookingReferences,ensureCaseDisplayReferences,contactReferenceStatements,readBookingReference} from "./booking-reference";
import {AVAILABILITY_ERROR} from './booking-messages';
import {env} from 'cloudflare:workers';
import {consultationDateIso,defaultSlot,openingBackwardRadius,scheduledOpening,forwardScheduleClosures,forwardRadiusFor,type BookingKind,radiusFor,scheduleAvailable,timeMinute,timeLabel,timesFor,validDate,APPOINTMENT_TYPES,requiresFollowUpCase,FOLLOW_UP_CASE_REQUIRED,FOLLOW_UP_CASE_INVALID} from './booking-schedule';
export class BookingError extends Error{constructor(message:string,public status=503){super(message);}}
export function database(){if(!env.DB)throw new BookingError(AVAILABILITY_ERROR);return env.DB;}
export const APPOINTMENT_TYPE_SCHEMA="CREATE TABLE IF NOT EXISTS booking_appointment_types (booking_id TEXT PRIMARY KEY NOT NULL REFERENCES bookings(id), appointment_type TEXT NOT NULL)";
async function ensureAppointmentTypes(db:D1Database){await db.prepare(APPOINTMENT_TYPE_SCHEMA).run();}
export const BOOKING_CLEARANCE_SCHEMA="CREATE TABLE IF NOT EXISTS booking_clearances (booking_id TEXT PRIMARY KEY NOT NULL REFERENCES bookings(id), forward_minutes INTEGER NOT NULL)";
export async function ensureClearances(db:D1Database){await db.prepare(BOOKING_CLEARANCE_SCHEMA).run();}
export async function dayState(date:string){
 if(!validDate(date))throw new BookingError('Please select a valid date.',400);
 const db=database();await ensureClearances(db);
 // One statement gives a consistent read snapshot.
 const result=await db.prepare(`SELECT CASE WHEN minute=-1 THEN 'day' WHEN manual=-1 THEN 'allow' ELSE 'manual' END AS source, minute+CAST((julianday(date)-julianday(?))*1440 AS INTEGER) AS minute, NULL AS id, NULL AS kind, NULL AS radius, NULL AS notification,NULL AS forward FROM booking_slots WHERE (date=? OR (date=date(?,'+1 day') AND (manual=-1 OR minute=-1))) AND manual!=0 UNION ALL SELECT 'booking',minute+CAST((julianday(date)-julianday(?))*1440 AS INTEGER),id,kind,radius,notification,COALESCE((SELECT forward_minutes FROM booking_clearances WHERE booking_id=bookings.id),CASE WHEN kind='appointment' THEN 75 ELSE 15 END) AS forward FROM bookings WHERE date BETWEEN date(?,'-1 day') AND date(?,'+1 day') AND active=1`).bind(date,date,date,date,date,date).all<{source:string;minute:number;id:string|null;kind:BookingKind|null;radius:number|null;notification:string|null;forward:number|null}>();
 return result.results;
}
export function availabilityFromRows(kind:BookingKind,date:string,rows:Awaited<ReturnType<typeof dayState>>,now=Date.now(),appointmentType=""){
 const closedDays=new Set(rows.filter(r=>r.source==='day').map(r=>r.minute));
 const times=[...new Set([...timesFor(kind,date),...rows.filter(r=>r.source==='allow'&&r.minute>=0&&r.minute<1440&&r.minute%(kind==='contact'?15:30)===0).map(r=>timeLabel(r.minute))])].filter(time=>defaultSlot(kind,date,time)||rows.some(r=>r.source==='allow'&&r.minute===timeMinute(time))).sort((a,b)=>timeMinute(a)-timeMinute(b));
 return {date,serverNow:now,slots:times.map(time=>{const minute=timeMinute(time),backward=openingBackwardRadius(kind,date,minute,rows.filter(r=>r.source==='allow').map(r=>r.minute),appointmentType),allowed=rows.some(r=>r.source==='allow'&&r.minute===minute);const forwardBlocked=forwardScheduleClosures(kind,date,minute,appointmentType).some(point=>!rows.some(r=>r.source==='allow'&&r.minute===point.offsetMinute));const dayForwardBlocked=closedDays.size>0&&Array.from({length:forwardRadiusFor(kind,appointmentType)/15},(_,i)=>minute+(i+1)*15).some(point=>closedDays.has(Math.floor(point/1440)*1440-1)&&!rows.some(r=>r.source==='allow'&&r.minute===point));const blocked=forwardBlocked||dayForwardBlocked||rows.some(r=>r.source==='day'?r.minute===-1&&!allowed:r.source==='manual'?r.minute===minute:r.source==='booking'&&Math.abs(r.minute-minute)<=(r.minute>=minute?Math.max(r.radius!,forwardRadiusFor(kind,appointmentType)):Math.max(r.forward??(r.kind==='appointment'?75:15),backward)));return {time,available:scheduleAvailable(kind,date,time,now,allowed)&&!blocked,blocked};})};
}
export async function availability(kind:BookingKind,date:string,appointmentType=""){return availabilityFromRows(kind,date,await dayState(date),Date.now(),appointmentType);}
export async function monthAvailability(kind:BookingKind,month:string,appointmentType=""){if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))throw new BookingError('Invalid month.',400);const db=database();await ensureClearances(db);const rows=await db.prepare(`SELECT date,CASE WHEN minute=-1 THEN 'day' WHEN manual=-1 THEN 'allow' ELSE 'manual' END AS source,minute,NULL AS id,NULL AS kind,NULL AS radius,NULL AS notification,NULL AS forward FROM booking_slots WHERE (date LIKE ? OR (date=date(?,'+1 month') AND (manual=-1 OR minute=-1))) AND manual!=0 UNION ALL SELECT date,'booking',minute,id,kind,radius,notification,COALESCE((SELECT forward_minutes FROM booking_clearances WHERE booking_id=bookings.id),CASE WHEN kind='appointment' THEN 75 ELSE 15 END) AS forward FROM bookings WHERE date BETWEEN date(?,'-1 day') AND date(?,'+1 month') AND active=1`).bind(month+'-%',month+'-01',month+'-01',month+'-01').all<Awaited<ReturnType<typeof dayState>>[number]&{date:string}>();const count=new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5)),0)).getUTCDate(),now=Date.now();return {month,dates:Object.fromEntries(Array.from({length:count},(_,i)=>{const date=month+'-'+String(i+1).padStart(2,'0');return [date,availabilityFromRows(kind,date,rows.results.filter(r=>r.source==='booking'||r.date===date||((r.source==='allow'||r.source==='day')&&r.date===new Date(Date.parse(date+'T00:00:00Z')+86400000).toISOString().slice(0,10))).map(r=>({...r,minute:r.minute+((r.source==='booking'||r.source==='allow'||r.source==='day')?Math.round((Date.parse(r.date+'T00:00:00Z')-Date.parse(date+'T00:00:00Z'))/60000):0)})),now,appointmentType).slots.some(s=>s.available)];}))};}
export async function hasPriorCounsellingCase(caseId:string){
 const reference=caseId.trim();
 if(!reference||reference.length>100)return false;
 const db=database();
 await ensureCaseDisplayReferences(db);
 await ensureAppointmentTypes(db);
 const prior=await db.prepare(`
  SELECT 1 AS eligible
  FROM (
    SELECT booking_id FROM booking_references WHERE reference=? COLLATE NOCASE
    UNION
    SELECT booking_id FROM booking_case_inputs WHERE reference=? COLLATE NOCASE
  ) matching
  JOIN bookings b ON b.id=matching.booking_id
  LEFT JOIN booking_appointment_types t ON t.booking_id=b.id
  WHERE b.kind='appointment' AND b.active=1
   AND COALESCE(t.appointment_type,'') NOT LIKE '%Clarification%'
   AND datetime(b.date, printf('%+d minutes',b.minute-330+CASE WHEN t.appointment_type=? THEN 30 ELSE 60 END))<=datetime(?)
  LIMIT 1
 `).bind(reference,reference,APPOINTMENT_TYPES[2],new Date().toISOString()).first();
 return !!prior;
}

export async function reserve(kind:BookingKind,dateValue:string,time:string,key:string,optionalExpiresAt=0,name="",referenceAttempt=0,generateReference=false,appointmentType="",caseReference="",validateFollowUp=false){
 const date=consultationDateIso(dateValue),minute=timeMinute(time),db=database();await ensureClearances(db);
 if(!/^[0-9a-f-]{36}$/i.test(key))throw new BookingError('Please refresh the form and try again.',400);
 const previous=await db.prepare('SELECT * FROM bookings WHERE request_key=?').bind(key).first<{id:string;date:string;minute:number;kind:string;active:number;notification:string}>();
 if(previous){if(previous.date!==date||previous.minute!==minute||previous.kind!==kind||!previous.active)throw new BookingError('This submission reference is no longer valid. Please choose your slot again.',409);return {id:previous.id,reference:generateReference?await readBookingReference(db,previous.id,''):'',existing:true,notification:previous.notification};}
 if(validateFollowUp&&kind==="appointment"&&requiresFollowUpCase(appointmentType)){
  if(!caseReference.trim())throw new BookingError(FOLLOW_UP_CASE_REQUIRED,422);
  if(!await hasPriorCounsellingCase(caseReference))throw new BookingError(FOLLOW_UP_CASE_INVALID,422);
 }
 if(!scheduleAvailable(kind,date,time,Date.now(),true))throw new BookingError('Please choose an available slot at least two hours from now (Indian time).',400);
 const id=crypto.randomUUID(),radius=radiusFor(kind,appointmentType),forwardRadius=forwardRadiusFor(kind,appointmentType),submittedAt=Date.now();
 if(referenceAttempt>=10)throw new BookingError(AVAILABILITY_ERROR);
 if(generateReference)try{await ensureBookingReferences(db);}catch{throw new BookingError(AVAILABILITY_ERROR);}
 if(kind==='appointment'){await ensureAppointmentTypes(db);if(caseReference.trim())await ensureCaseDisplayReferences(db);}
 const forwardClosures=forwardScheduleClosures(kind,date,minute,appointmentType);
 const forwardSql=forwardClosures.map(()=> ' AND EXISTS(SELECT 1 FROM booking_slots WHERE date=? AND minute=? AND manual=-1)').join('');
 const forwardDayPoints=Array.from({length:forwardRadius/15},(_,i)=>{const point=minute+(i+1)*15;return {date:new Date(Date.parse(date+'T00:00:00Z')+Math.floor(point/1440)*86400000).toISOString().slice(0,10),minute:point%1440};});
 const forwardDaySql=" AND NOT EXISTS(SELECT 1 FROM json_each(?) point JOIN booking_slots closed ON closed.date=json_extract(point.value,'$.date') AND closed.minute=-1 AND closed.manual=1 WHERE NOT EXISTS(SELECT 1 FROM booking_slots opened WHERE opened.date=closed.date AND opened.minute=json_extract(point.value,'$.minute') AND opened.manual=-1))";
 const statements=[db.prepare("WITH candidate(backward) AS (SELECT CASE WHEN ?=1 OR ?=(SELECT MIN(minute) FROM booking_slots WHERE date=? AND manual=-1 AND minute>=0 AND minute<1440) THEN 0 ELSE ? END) INSERT INTO bookings(id,request_key,date,minute,kind,radius,created) SELECT ?,?,?,?,?,candidate.backward,? FROM candidate WHERE (?=1 OR EXISTS(SELECT 1 FROM booking_slots WHERE date=? AND minute=? AND manual=-1)) AND NOT EXISTS(SELECT 1 FROM booking_slots WHERE date=? AND manual=1 AND (minute=? OR (minute=-1 AND NOT EXISTS(SELECT 1 FROM booking_slots opened WHERE opened.date=booking_slots.date AND opened.minute=? AND opened.manual=-1)))) AND NOT EXISTS(SELECT 1 FROM bookings WHERE date BETWEEN date(?,'-1 day') AND date(?,'+1 day') AND active=1 AND abs((julianday(date)-julianday(?))*1440+minute-?)<=CASE WHEN (julianday(date)-julianday(?))*1440+minute-?>=0 THEN max(radius,?) ELSE max(COALESCE((SELECT forward_minutes FROM booking_clearances WHERE booking_id=bookings.id),CASE WHEN kind='appointment' THEN 75 ELSE 15 END),candidate.backward) END)"+forwardSql+forwardDaySql).bind(scheduledOpening(date,minute)?1:0,minute,date,radius,id,key,date,minute,kind,new Date(submittedAt).toISOString(),defaultSlot(kind,date,time)?1:0,date,minute,date,minute,minute,date,date,date,minute,date,minute,forwardRadius,...forwardClosures.flatMap(point=>[point.date,point.minute]),JSON.stringify(forwardDayPoints))];
 statements.push(db.prepare('INSERT INTO booking_clearances(booking_id,forward_minutes) SELECT id,? FROM bookings WHERE id=?').bind(forwardRadius,id));
 if(generateReference)statements.push(...contactReferenceStatements(db,id,submittedAt,name));
 if(kind==='appointment'&&!generateReference&&caseReference.trim())statements.push(db.prepare("INSERT INTO booking_case_inputs(booking_id,reference) SELECT id,? FROM bookings WHERE id=?").bind(caseReference.trim(),id));
 if(kind==='appointment'&&appointmentType.trim())statements.push(db.prepare("INSERT INTO booking_appointment_types(booking_id,appointment_type) SELECT id,? FROM bookings WHERE id=?").bind(appointmentType.trim(),id));
 if(optionalExpiresAt)statements.push(db.prepare('INSERT INTO consultation_followups(booking_id,expires_at) SELECT id,? FROM bookings WHERE id=?').bind(optionalExpiresAt,id));
 // Materialize all 96 quarter-hour points for the day, regardless of each form's opening hours.
 for(let m=0;m<1440;m+=15)statements.push(db.prepare('INSERT OR IGNORE INTO booking_slots(date,minute) VALUES(?,?)').bind(date,m));
 for(let m=minute-radius;m<=minute+forwardRadius;m+=15){const blockDate=new Date(Date.parse(date+'T00:00:00Z')+Math.floor(m/1440)*86400000).toISOString().slice(0,10),blockMinute=((m%1440)+1440)%1440;statements.push(db.prepare('INSERT INTO booking_blocks(booking_id,date,minute) SELECT id,?,? FROM bookings WHERE id=? AND ?>=minute-radius').bind(blockDate,blockMinute,id,m));}
 try{await db.batch(statements);const inserted=await db.prepare('SELECT id FROM bookings WHERE id=? AND active=1').bind(id).first();if(!inserted){const existing=await db.prepare('SELECT id FROM bookings WHERE request_key=?').bind(key).first();if(existing)return reserve(kind,dateValue,time,key,optionalExpiresAt,name,referenceAttempt,generateReference,appointmentType,caseReference,validateFollowUp);throw new BookingError('That time slot has just been booked by another user. Please select another time slot.',409);}}catch(error){if(error instanceof BookingError)throw error;if(String(error).includes('SLOT_UNAVAILABLE')&&await db.prepare('SELECT id FROM bookings WHERE request_key=?').bind(key).first())return reserve(kind,dateValue,time,key,optionalExpiresAt,name,referenceAttempt,generateReference,appointmentType,caseReference,validateFollowUp);if(String(error).includes('SLOT_UNAVAILABLE'))throw new BookingError('That time slot has just been booked by another user. Please select another time slot.',409);if(String(error).includes('UNIQUE'))return reserve(kind,dateValue,time,key,optionalExpiresAt,name,referenceAttempt+1,generateReference,appointmentType,caseReference,validateFollowUp);throw new BookingError(AVAILABILITY_ERROR);}
 return {id,reference:generateReference?await readBookingReference(db,id,''):'',existing:false,notification:'pending'};
}
export async function bookingReference(id:string){return readBookingReference(database(),id,'');}
export async function notificationResult(id:string,status:'sent'|'failed'){await database().prepare('UPDATE bookings SET notification=? WHERE id=?').bind(status,id).run();}
export function bookingError(error:unknown){return Response.json({error:error instanceof BookingError?error.message:AVAILABILITY_ERROR},{status:error instanceof BookingError?error.status:503,headers:{'Cache-Control':'no-store'}});}
export async function adminDay(date:string){const rows=await dayState(date);const db=database();await ensureAppointmentTypes(db);await ensureCaseDisplayReferences(db);const types=await db.prepare("SELECT b.id AS booking_id,t.appointment_type,COALESCE(i.reference,r.reference) AS case_reference FROM bookings b LEFT JOIN booking_appointment_types t ON t.booking_id=b.id LEFT JOIN booking_references r ON r.booking_id=b.id LEFT JOIN booking_case_inputs i ON i.booking_id=b.id WHERE b.date BETWEEN date(?,'-1 day') AND date(?,'+1 day') AND b.active=1").bind(date,date).all<{booking_id:string;appointment_type:string|null;case_reference:string|null}>();const appointmentTypes=new Map(types.results.map(row=>[row.booking_id,row.appointment_type]));const caseReferences=new Map(types.results.map(row=>[row.booking_id,row.case_reference]));const dayBlocked=rows.some(r=>r.source==='day'&&r.minute===-1);return {date,dayBlocked,slots:Array.from({length:96},(_,i)=>{const minute=i*15;const defaultBlocked=!defaultSlot('contact',date,timeLabel(minute));const enabled=rows.some(r=>r.source==='allow'&&r.minute===minute);const bookings=rows.filter(r=>r.source==='booking'&&Math.abs(r.minute-minute)<=(r.minute>=minute?r.radius!:(r.forward??(r.kind==='appointment'?75:15))));const manual=rows.some(r=>r.source==='manual'&&r.minute===minute);return {minute,time:timeLabel(minute),manual,enabled,defaultBlocked,blocked:(dayBlocked&&!enabled)||manual||bookings.length>0||(defaultBlocked&&!enabled),bookings:bookings.map(r=>({id:r.id,kind:r.kind,time:timeLabel(((r.minute%1440)+1440)%1440),notification:r.notification,appointmentType:appointmentTypes.get(r.id!)||undefined,caseReference:caseReferences.get(r.id!)||undefined}))};})};}

export async function adminMonth(month:string){if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))throw new BookingError('Invalid month.',400);const result=await database().prepare('SELECT date FROM booking_slots WHERE date LIKE ? AND minute=-1 AND manual=1').bind(month+'-%').all<{date:string}>();return {month,blockedDates:result.results.map(r=>r.date)};}

export async function adminBookingList(date:string){
 if(!validDate(date))throw new BookingError('Please select a valid date.',400);
 const db=database();await ensureAppointmentTypes(db);await ensureCaseDisplayReferences(db);
 const rows=await db.prepare('SELECT b.id,b.minute,b.kind,t.appointment_type,COALESCE(i.reference,r.reference) AS case_reference FROM bookings b LEFT JOIN booking_appointment_types t ON t.booking_id=b.id LEFT JOIN booking_references r ON r.booking_id=b.id LEFT JOIN booking_case_inputs i ON i.booking_id=b.id WHERE b.date=? AND b.active=1 ORDER BY b.minute,b.id').bind(date).all<{id:string;minute:number;kind:string;appointment_type:string|null;case_reference:string|null}>();
 return {date,bookings:rows.results.map(row=>({id:row.id,time:timeLabel(row.minute),type:row.kind==='contact'?'Free Consult':row.appointment_type||'Appointment',caseReference:row.case_reference||''}))};
}
