import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync,readdirSync} from 'node:fs';import {resolve,dirname} from 'node:path';import ts from 'typescript';
const folder=readdirSync('node_modules/.pnpm').find(x=>x.startsWith('miniflare@'));
const {Miniflare}=await import(resolve('node_modules/.pnpm',folder,'node_modules/miniflare/dist/src/index.js'));
const raw=ts.transpile(readFileSync('app/lib/booking-reference.ts','utf8'),{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022});const pure=await import('data:text/javascript;base64,'+Buffer.from(raw).toString('base64'));
function loader(env){globalThis.__referenceEnv=env;const cache=new Map(),generation=crypto.randomUUID();function url(file){file=resolve(file);if(cache.has(file))return cache.get(file);let code=ts.transpile(readFileSync(file,'utf8'),{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022});code=code.replace(/import \{ env \} from ['"]cloudflare:workers['"];/g,'const env=globalThis.__referenceEnv;');if(file.endsWith('appointment-pdf.ts'))code='export function createAppointmentPdfBlob(details){throw Error("Server must not generate acknowledgement PDFs")}';if(file.endsWith('namecheap-email.ts'))code='export class EmailConfigurationError extends Error{};export function getNamecheapConfiguration(){};export async function sendNamecheapEmail(message){globalThis.__appointmentMessages.push(message)}';code=code.replace(/from (["'])(\.\.?\/[^"']+)\1/g,(_,q,path)=>'from '+JSON.stringify(url(resolve(dirname(file),path+'.ts'))));const value='data:text/javascript;base64,'+Buffer.from(code).toString('base64')+'#'+generation;cache.set(file,value);return value;}return path=>import(url(path));}
async function database(){const mf=new Miniflare({modules:true,script:'export default {fetch(){return new Response("ok")}}',compatibilityDate:'2026-05-15',d1Databases:['DB']});const DB=await mf.getD1Database('DB');for(const sql of readFileSync('drizzle/0000_new_mysterio.sql','utf8').split('--> statement-breakpoint').map(s=>s.trim()).filter(Boolean))await DB.prepare(sql).run();return {mf,DB};}
test('MMYY prefix follows Indian submission month at midnight/year boundaries',()=>{for(const [instant,expected]of [['2026-10-01T00:00:00Z','1026'],['2026-10-31T18:29:59Z','1026'],['2026-10-31T18:30:00Z','1126'],['2026-12-31T18:30:00Z','0127']])assert.equal(pure.bookingMonthPrefix(Date.parse(instant)),expected);});
test('opt-in reference sequence is atomic across names, replay/cancellation, and appointment bookings do not consume numbers',async()=>{
 const {mf,DB}=await database(),originalNow=Date.now;Date.now=()=>Date.parse('2026-10-10T12:00:00Z');
 try{const store=await loader({DB})('app/lib/booking-store.ts');const keys=[crypto.randomUUID(),crypto.randomUUID()];
 const [a,b]=await Promise.all([store.reserve('contact','2030-10-14','8:00 PM',keys[0],0,'Muju',0,true),store.reserve('contact','2030-10-15','8:00 PM',keys[1],0,'Jasseela',0,true)]);
 assert.deepEqual([a.reference,b.reference].map(x=>Number(x.split('-')[0])).sort(),[100,101]);assert.match(a.reference,/^10[01]-1026-MUJ$/);assert.match(b.reference,/^10[01]-1026-JAS$/);
 const replay=await store.reserve('contact','2030-10-14','8:00 PM',keys[0],0,'Changed',0,true);assert.equal(replay.reference,a.reference);assert.equal(replay.existing,true);
 const apptKey=crypto.randomUUID();const appointment=await store.reserve('appointment','2030-10-16','8:00 PM',apptKey,0,'Muju');assert.equal(appointment.reference,'');assert.equal((await store.reserve('appointment','2030-10-16','8:00 PM',apptKey)).reference,'');assert.equal(await DB.prepare('SELECT reference FROM booking_references WHERE booking_id=?').bind(appointment.id).first(),null);
 await DB.prepare('UPDATE bookings SET active=0 WHERE id=?').bind(a.id).run();const next=await store.reserve('contact','2030-10-14','8:00 PM',crypto.randomUUID(),0,'Ali',0,true);assert.equal(next.reference,'102-1026-ALI');assert.equal(await store.bookingReference(a.id),a.reference);
 // A rejected slot must not consume a sequence number.
 await assert.rejects(store.reserve('contact','2030-10-14','8:00 PM',crypto.randomUUID(),0,'Other',0,true),/booked/);
 assert.equal((await DB.prepare('SELECT MAX(number) n FROM contact_booking_sequence').first()).n,102);
 }finally{Date.now=originalNow;await mf.dispose();}
});
test('sequence continues beyond 999 and across months; legacy random references are preserved without seeding sequence',async()=>{
 const {mf,DB}=await database(),originalNow=Date.now;let clock=Date.parse('2026-10-10T12:00:00Z');Date.now=()=>clock;
 try{await pure.ensureBookingReferences(DB);await DB.prepare("INSERT INTO bookings(id,request_key,date,minute,kind,radius,active,created) VALUES('legacy','legacy-key','2030-10-14',1200,'contact',15,0,?)").bind(new Date(clock).toISOString()).run();await DB.prepare("INSERT INTO booking_references(booking_id,reference) VALUES('legacy','1026-987-MU')").run();const store=await loader({DB})('app/lib/booking-store.ts');assert.equal(await store.bookingReference('legacy'),'1026-987-MU');
 const first=await store.reserve('contact','2030-10-15','8:00 PM',crypto.randomUUID(),0,'Muju',0,true);assert.equal(first.reference,'100-1026-MUJ');
 await DB.prepare('UPDATE contact_booking_sequence SET number=998 WHERE booking_id=?').bind(first.id).run();const last=await store.reserve('contact','2030-10-16','8:00 PM',crypto.randomUUID(),0,'Muju',0,true);assert.equal(last.reference,'999-1026-MUJ');
 clock=Date.parse('2026-10-31T18:30:00Z');const next=await store.reserve('contact','2030-10-17','8:00 PM',crypto.randomUUID(),0,'Muju',0,true);assert.equal(next.reference,'1000-1126-MUJ');
 }finally{Date.now=originalNow;await mf.dispose();}
});
test('failed reservation batch rolls back booking, number and reference together',async()=>{
 const {mf,DB}=await database();try{let fail=true;const wrapped={prepare:sql=>DB.prepare(sql)};
 // Inject a guaranteed failure after all reservation writes, while allowing schema setup.
 wrapped.batch=statements=>{if(fail&&statements.length>2)return DB.batch([...statements,DB.prepare('INSERT INTO missing_table VALUES(1)')]);return DB.batch(statements)};
 const store=await loader({DB:wrapped})('app/lib/booking-store.ts');await assert.rejects(store.reserve('contact','2030-10-14','8:00 PM',crypto.randomUUID(),0,'',0,true));assert.equal((await DB.prepare('SELECT count(*) n FROM bookings').first()).n,0);assert.equal((await DB.prepare('SELECT count(*) n FROM contact_booking_sequence').first()).n,0);fail=false;const a=await store.reserve('contact','2030-10-14','8:00 PM',crypto.randomUUID(),0,'',0,true);assert.match(a.reference,/^100-\d{4}$/);
 }finally{await mf.dispose();}
});
test('name code uses up to three uppercase letters without padding',()=>{
 for(const [name,expected] of [['Muju','MUJ'],['  muju','MUJ'],['M. Uju','MUJ'],['Ab','AB'],['A','A'],['123',''],['éva','ÉVA']]){
  assert.equal(pure.bookingNameCode(name),expected);
 }
});
test('appointment endpoint passes entered ID to email without generating or validating a public code',async()=>{
 const {mf,DB}=await database();try{globalThis.__appointmentMessages=[];const route=await loader({DB})('app/api/appointment/route.ts');const key=crypto.randomUUID();function request(){const form=new FormData();for(const [k,v]of Object.entries({name:'Client',age:'35','confirmation email':'client@example.com','contact methods':'WhatsApp',contact_WhatsApp:'123456','appointment date':'2030-10-14','appointment time (Indian Time)':'8:00 PM','booking id':'untrusted-code','appointment type':'New Appointment (1 hour session)'}))form.set(k,v);return new Request('https://test/api/appointment',{method:'POST',headers:{'Idempotency-Key':key},body:form})}
 const result=await (await route.POST(request())).json();assert.equal(result.ok,true);assert.ok(result.bookingId);assert.equal(result.bookingReference,undefined);assert.equal(globalThis.__appointmentMessages.length,1);const message=globalThis.__appointmentMessages[0];assert.match(message.html,/Case ID<\/td>[\s\S]*?untrusted-code/);assert.match(message.text,/Case ID: untrusted-code/);assert.match(message.html,/Appointment Type/);assert.match(message.html,/New Appointment \(1 hour session\)/);assert.match(message.text,/appointment type: New Appointment \(1 hour session\)/);assert.equal(message.subject,'Client: Appointment');assert.match(message.html,/Age<\/td>[\s\S]*?35/);assert.match(message.text,/age: 35/);assert.ok(!message.html.includes('Confirmation email:'));assert.ok(!message.text.includes('confirmation email:'));assert.equal(message.attachment,undefined);const replay=await (await route.POST(request())).json();assert.equal(replay.bookingId,result.bookingId);assert.equal(replay.bookingReference,undefined);assert.equal(globalThis.__appointmentMessages.length,1);assert.equal((await DB.prepare('SELECT count(*) n FROM bookings').first()).n,1);assert.equal(await DB.prepare("SELECT name FROM sqlite_master WHERE name='contact_booking_sequence'").first(),null);
 }finally{await mf.dispose();}
});
test('apt blank IDs allocate from the shared Contact sequence and survive replay; entered IDs do not allocate, public blanks share sequence',async()=>{
 const {mf,DB}=await database(),originalNow=Date.now;Date.now=()=>Date.parse('2026-10-10T12:00:00Z');try{globalThis.__appointmentMessages=[];const load=loader({DB}),store=await load('app/lib/booking-store.ts'),route=await load('app/api/appointment/route.ts');
 const contact=await store.reserve('contact','2030-10-14','8:00 PM',crypto.randomUUID(),0,'Muju',0,true);assert.equal(contact.reference,'100-1026-MUJ');
 function request(source,date,id,key){const f=new FormData();for(const [k,v]of Object.entries({name:'Jasseela','contact methods':'WhatsApp',contact_WhatsApp:'123','appointment date':date,'appointment time (Indian Time)':'8:00 PM','booking source':source,'booking id':id}))f.set(k,v);return new Request('https://test/api/appointment',{method:'POST',body:f,headers:{'Idempotency-Key':key}})}
 const key=crypto.randomUUID();const made=await (await route.POST(request('apt','2030-10-15','  ',key))).json();assert.equal(made.bookingReference,'101-1026-JAS');assert.match(globalThis.__appointmentMessages[0].html,/101-1026-JAS/);assert.match(globalThis.__appointmentMessages[0].text,/Case ID: 101-1026-JAS/);const replay=await (await route.POST(request('apt','2030-10-15','',key))).json();assert.equal(replay.bookingReference,made.bookingReference);assert.equal(globalThis.__appointmentMessages.length,1);
 const supplied=await (await route.POST(request('apt','2030-10-16','PREVIOUS-ID',crypto.randomUUID()))).json();assert.equal(supplied.bookingReference,undefined);assert.match(globalThis.__appointmentMessages.at(-1).text,/Case ID: PREVIOUS-ID/);assert.equal(globalThis.__appointmentMessages.at(-1).attachment,undefined);assert.equal(await DB.prepare('SELECT reference FROM booking_references WHERE booking_id=?').bind(supplied.bookingId).first(),null);
 const blank=await (await route.POST(request('appointment','2030-10-17','',crypto.randomUUID()))).json();assert.equal(blank.bookingReference,'102-1026-JAS');assert.match(globalThis.__appointmentMessages.at(-1).html,/102-1026-JAS/);assert.equal((await DB.prepare('SELECT MAX(number) n FROM contact_booking_sequence').first()).n,102);
 const next=await store.reserve('contact','2030-10-18','8:00 PM',crypto.randomUUID(),0,'Muju');assert.equal(next.reference,'');assert.equal((await DB.prepare('SELECT MAX(number) n FROM contact_booking_sequence').first()).n,102);
 }finally{Date.now=originalNow;await mf.dispose();}
});
test('admin slot descriptions retain each appointment type from both form sources and across buffer slots; legacy bookings remain valid',async()=>{
 const {mf,DB}=await database();try{globalThis.__appointmentMessages=[];const load=loader({DB}),route=await load('app/api/appointment/route.ts'),store=await load('app/lib/booking-store.ts');const types=['New Appointment (1 hour session)','Follow-up (1 hour session)','Follow-up (30 min session)','Follow-up (Clarifications session, 10 minutes)'];
 await seedPriorCase(DB,'existing-client-code');
 for(const source of ['appointment','apt'])for(let i=0;i<types.length;i++){const date='2030-10-'+String((source==='appointment'?14:21)+i);const f=new FormData();for(const [k,v]of Object.entries({name:'Client','contact methods':'WhatsApp',contact_WhatsApp:'123','appointment date':date,'appointment time (Indian Time)':'8:00 PM','appointment type':types[i],'booking source':source,'booking id':'existing-client-code'}))f.set(k,v);const key=crypto.randomUUID();const request=()=>new Request('https://test/api/appointment',{method:'POST',body:f,headers:{'Idempotency-Key':key}});const response=await (await route.POST(request())).json();assert.equal(response.ok,true);const day=await store.adminDay(date);const list=await store.adminBookingList(date);assert.deepEqual(list.bookings,[{id:response.bookingId,time:'8:00 PM',type:types[i],caseReference:'existing-client-code'}]);for(const minute of [1200-(i<3?30:15),1200,1200+(i<2?75:i===2?30:15)]){const slot=day.slots.find(s=>s.minute===minute);assert.ok(slot.blocked);assert.equal(slot.bookings.find(b=>b.id===response.bookingId).appointmentType,types[i]);}assert.equal((await DB.prepare('SELECT appointment_type FROM booking_appointment_types WHERE booking_id=?').bind(response.bookingId).first()).appointment_type,types[i]);await route.POST(request());assert.equal((await DB.prepare('SELECT count(*) n FROM booking_appointment_types WHERE booking_id=?').bind(response.bookingId).first()).n,1);}
 const legacy=await store.reserve('appointment','2030-10-28','8:00 PM',crypto.randomUUID());assert.equal((await store.adminDay('2030-10-28')).slots.find(s=>s.minute===1200).bookings.find(b=>b.id===legacy.id).appointmentType,undefined);
 }finally{await mf.dispose();}
});
test('type-specific clearances are inclusive and asymmetric in display, stored blocks and atomic reservation, with unchanged contact buffers',async()=>{
 const {mf,DB}=await database();try{const store=await loader({DB})('app/lib/booking-store.ts');const types=['New Appointment (1 hour session)','Follow-up (1 hour session)','Follow-up (30 min session)','Follow-up (Clarifications session, 10 minutes)'],backward=[30,30,30,15],forward=[75,75,30,15];
 for(let i=0;i<4;i++){const date='2030-10-'+(14+i);await DB.batch(Array.from({length:25},(_,j)=>DB.prepare('INSERT OR REPLACE INTO booking_slots(date,minute,manual) VALUES(?,?,-1)').bind(date,1020+j*15)));const reservation=await store.reserve('appointment',date,'8:00 PM',crypto.randomUUID(),0,'Client',0,true,types[i]);const blocks=await DB.prepare('SELECT MIN(minute) lo,MAX(minute) hi,COUNT(*) n FROM booking_blocks WHERE booking_id=?').bind(reservation.id).first();assert.deepEqual([blocks.lo,blocks.hi,blocks.n],[1200-backward[i],1200+forward[i],(backward[i]+forward[i])/15+1]);const state=await store.adminDay(date);for(const point of [1200-backward[i],1200+forward[i]])assert.ok(state.slots.find(s=>s.minute===point).bookings.some(b=>b.id===reservation.id));for(const point of [1200-backward[i]-15,1200+forward[i]+15])assert.ok(!state.slots.find(s=>s.minute===point).bookings.some(b=>b.id===reservation.id));
 const contact=await store.availability('contact',date);for(const point of [1200-backward[i],1200+forward[i]])assert.equal(contact.slots.find(s=>s.time===pureTime(point)).available,false);for(const point of [1200-backward[i]-15,1200+forward[i]+15])assert.equal(contact.slots.find(s=>s.time===pureTime(point)).available,true);
 for(let j=0;j<4;j++){const available=await store.availability('appointment',date,types[j]);for(const delta of [-90,-60,-30,30,60,90])assert.equal(available.slots.find(s=>s.time===pureTime(1200+delta)).available,Math.abs(delta)>Math.max(delta<0?backward[i]:forward[i],delta<0?forward[j]:backward[j]),types[i]+' / '+types[j]+' gap '+delta);}
 await assert.rejects(store.reserve('contact',date,pureTime(1200+forward[i]),crypto.randomUUID()),/booked/);assert.equal((await DB.prepare('SELECT COUNT(*) n FROM bookings WHERE date=?').bind(date).first()).n,1);
 }
 }finally{await mf.dispose();}
 function pureTime(m){const h=Math.floor(m/60);return (h%12||12)+':'+String(m%60).padStart(2,'0')+' '+(h>=12?'PM':'AM')}
});
test('selected type changes weekly forward-fit/calendar and cancellation uses persisted short clearances',async()=>{
 const {mf,DB}=await database();try{const env={DB,BOOKING_ADMIN_PASSWORD:'test-password-at-least-twenty-characters'};const load=loader(env),store=await load('app/lib/booking-store.ts'),admin=await load('app/api/slot-admin/route.ts'),slotsRoute=await load('app/api/slots/route.ts');const short='Follow-up (30 min session)',long='New Appointment (1 hour session)';for(const [type,expected] of [[short,true],[long,false]]){const url='https://test/api/slots?kind=appointment&date=2030-10-18&appointmentType='+encodeURIComponent(type);const data=await (await slotsRoute.GET(new Request(url))).json();assert.equal(data.slots.find(s=>s.time==='10:00 PM').available,expected);}
 const date='2030-10-21';const made=await store.reserve('appointment',date,'10:00 PM',crypto.randomUUID(),0,'Client',0,true,short);assert.ok((await store.monthAvailability('appointment','2030-10',short)).dates[date]);const cancelled=await admin.POST(new Request('https://test/api/slot-admin',{method:'POST',headers:{Origin:'https://test',Authorization:'Bearer '+env.BOOKING_ADMIN_PASSWORD,'Content-Type':'application/json'},body:JSON.stringify({date,minute:1350,blocked:false,cancelIds:[made.id]})}));assert.equal(cancelled.status,200);assert.equal((await DB.prepare('SELECT active FROM bookings WHERE id=?').bind(made.id).first()).active,0);
 // A pre-update booking keeps the former 60-back/75-forward policy even if its saved type says 30 minutes.
 await DB.prepare("INSERT INTO bookings(id,request_key,date,minute,kind,radius,active,created) VALUES('legacy-clearance',?,'2030-10-22',1200,'appointment',60,1,?)").bind(crypto.randomUUID(),new Date().toISOString()).run();const legacy=await store.adminDay('2030-10-22');assert.ok(legacy.slots.find(s=>s.minute===1140).bookings.some(b=>b.id==='legacy-clearance'));assert.ok(legacy.slots.find(s=>s.minute===1275).bookings.some(b=>b.id==='legacy-clearance'));assert.ok(!legacy.slots.find(s=>s.minute===1125).bookings.some(b=>b.id==='legacy-clearance'));
 }finally{await mf.dispose();}
});
test('mixed-type reservation races remain atomic, forward buffers span midnight, and reverse-order Contact conflicts are enforced',async()=>{
 const {mf,DB}=await database();try{const store=await loader({DB})('app/lib/booking-store.ts');const short='Follow-up (30 min session)',quick='Follow-up (Clarifications session, 10 minutes)';
 const race=await Promise.allSettled([store.reserve('appointment','2030-10-14','8:00 PM',crypto.randomUUID(),0,'A',0,true,quick),store.reserve('appointment','2030-10-14','8:30 PM',crypto.randomUUID(),0,'B',0,true,short)]);assert.equal(race.filter(r=>r.status==='fulfilled').length,1);assert.equal((await DB.prepare('SELECT COUNT(*) n FROM booking_clearances').first()).n,1);
 // A Contact at 7:45 PM prevents even a clarification appointment at the inclusive 15-minute boundary.
 await store.reserve('contact','2030-10-15','7:45 PM',crypto.randomUUID());assert.equal((await store.availability('appointment','2030-10-15',quick)).slots.find(s=>s.time==='8:00 PM').available,false);await assert.rejects(store.reserve('appointment','2030-10-15','8:00 PM',crypto.randomUUID(),0,'A',0,true,quick),/booked/);
 await DB.prepare("INSERT OR REPLACE INTO booking_slots(date,minute,manual) VALUES('2030-10-16',1155,-1)").run();await store.reserve('contact','2030-10-16','7:15 PM',crypto.randomUUID());assert.equal((await store.availability('appointment','2030-10-16',short)).slots.find(s=>s.time==='8:00 PM').available,true);assert.equal((await store.availability('appointment','2030-10-16','New Appointment (1 hour session)')).slots.find(s=>s.time==='8:00 PM').available,true);await store.reserve('appointment','2030-10-16','8:00 PM',crypto.randomUUID(),0,'A',0,true,'New Appointment (1 hour session)');
 await DB.batch([DB.prepare("INSERT OR REPLACE INTO booking_slots(date,minute,manual) VALUES('2030-10-31',1410,-1)"),DB.prepare("INSERT OR REPLACE INTO booking_slots(date,minute,manual) VALUES('2030-10-31',1425,-1)"),DB.prepare("INSERT OR REPLACE INTO booking_slots(date,minute,manual) VALUES('2030-11-01',0,-1)"),DB.prepare("INSERT OR REPLACE INTO booking_slots(date,minute,manual) VALUES('2030-11-01',15,-1)"),DB.prepare("INSERT OR REPLACE INTO booking_slots(date,minute,manual) VALUES('2030-11-01',30,-1)")]);const cross=await store.reserve('appointment','2030-10-31','11:30 PM',crypto.randomUUID(),0,'A',0,true,short);const next=await store.adminDay('2030-11-01');assert.ok(next.slots.find(s=>s.minute===0).bookings.some(b=>b.id===cross.id));assert.ok(!next.slots.find(s=>s.minute===15).bookings.some(b=>b.id===cross.id));assert.equal((await store.availability('contact','2030-11-01')).slots.find(s=>s.time==='12:00 AM').available,false);assert.equal((await store.availability('contact','2030-11-01')).slots.find(s=>s.time==='12:15 AM').available,true);
 }finally{await mf.dispose();}
});
test('only scheduled openings and the earliest daily manual opening waive backward clearance, atomically and in calendars',async()=>{
 const {mf,DB}=await database();try{const store=await loader({DB})('app/lib/booking-store.ts');const long='New Appointment (1 hour session)';
 const open=async(date,a,b)=>DB.batch(Array.from({length:(b-a)/15+1},(_,i)=>DB.prepare('INSERT OR REPLACE INTO booking_slots(date,minute,manual) VALUES(?,?,-1)').bind(date,a+i*15)));
 const available=async(kind,date,time,type='')=>(await store.availability(kind,date,type)).slots.find(s=>s.time===time)?.available;
 // Thursday scheduled opening succeeds despite a previous short session within its normal backward radius.
 await open('2030-10-17',1125,1155);await store.reserve('contact','2030-10-17','7:00 PM',crypto.randomUUID());
 assert.equal(await available('appointment','2030-10-17','7:30 PM',long),true);
 const scheduled=await store.reserve('appointment','2030-10-17','7:30 PM',crypto.randomUUID(),0,'Client',0,true,long);
 assert.equal((await DB.prepare('SELECT radius FROM bookings WHERE id=?').bind(scheduled.id).first()).radius,0);
 assert.deepEqual(await DB.prepare('SELECT MIN(minute) lo,MAX(minute) hi,COUNT(*) n FROM booking_blocks WHERE booking_id=?').bind(scheduled.id).first(),{lo:1170,hi:1245,n:6});
 assert.ok(!(await store.adminDay('2030-10-17')).slots.find(s=>s.minute===1155).bookings.some(b=>b.id===scheduled.id));
 // Noon is the earliest manual opening, independently of the later scheduled window.
 await open('2030-10-24',720,1155);
 const manual=await store.reserve('appointment','2030-10-24','12:00 PM',crypto.randomUUID(),0,'Client',0,true,long);
 assert.equal((await DB.prepare('SELECT radius FROM bookings WHERE id=?').bind(manual.id).first()).radius,0);
 assert.equal((await DB.prepare('SELECT MIN(minute) lo FROM booking_blocks WHERE booking_id=?').bind(manual.id).first()).lo,720);
 // Friday has two scheduled openings; Saturday has none. A later manual segment is not another exception.
 for(const time of ['10:30 AM','7:30 PM']){const date=time==='10:30 AM'?'2030-10-18':'2030-10-25';const made=await store.reserve('appointment',date,time,crypto.randomUUID(),0,'Client',0,true,long);assert.equal((await DB.prepare('SELECT radius FROM bookings WHERE id=?').bind(made.id).first()).radius,0);}
 await open('2030-10-26',720,810);await open('2030-10-26',1080,1260);
 const later=await store.reserve('appointment','2030-10-26','6:00 PM',crypto.randomUUID(),0,'Client',0,true,long);
 assert.equal((await DB.prepare('SELECT radius FROM bookings WHERE id=?').bind(later.id).first()).radius,30);
 // A blocked first manual slot does not shift the exception to the next available slot.
 await open('2030-10-31',720,1155);await DB.prepare("UPDATE booking_slots SET manual=1 WHERE date='2030-10-31' AND minute=735").run();
 assert.equal(await available('appointment','2030-10-31','12:00 PM',long),false);
 await assert.rejects(store.reserve('appointment','2030-10-31','12:00 PM',crypto.randomUUID(),0,'Client',0,true,long));
 // First manual slot moves when an administrator removes that explicit opening; re-read it inside the insert.
 await open('2030-11-07',720,1155);assert.equal(await available('appointment','2030-11-07','12:00 PM',long),true);
 await DB.prepare("UPDATE booking_slots SET manual=0 WHERE date='2030-11-07' AND minute=720").run();
 await assert.rejects(store.reserve('appointment','2030-11-07','12:00 PM',crypto.randomUUID(),0,'Client',0,true,long));
 const after=await store.reserve('appointment','2030-11-07','12:30 PM',crypto.randomUUID(),0,'Client',0,true,long);
 assert.equal((await DB.prepare('SELECT radius FROM bookings WHERE id=?').bind(after.id).first()).radius,30,'12:15, not 12:30, is now the earliest manually opened slot');
 // Contact uses the same opening exception, and duplicate requests cannot reserve the same start.
 const first=await store.reserve('contact','2030-11-14','7:30 PM',crypto.randomUUID());assert.equal((await DB.prepare('SELECT radius FROM bookings WHERE id=?').bind(first.id).first()).radius,0);
 await assert.rejects(store.reserve('contact','2030-11-14','7:30 PM',crypto.randomUUID()));
 // Existing forward clearance is not waived by a scheduled opening.
 await open('2030-11-21',1155,1170);await store.reserve('contact','2030-11-21','7:15 PM',crypto.randomUUID());assert.equal(await available('appointment','2030-11-21','7:30 PM',long),false);await assert.rejects(store.reserve('appointment','2030-11-21','7:30 PM',crypto.randomUUID(),0,'Client',0,true,long));
 // The exception cannot bypass missing forward schedule coverage, for either booking kind.
 await open('2030-11-23',720,750);assert.equal(await available('appointment','2030-11-23','12:00 PM',long),false);await assert.rejects(store.reserve('appointment','2030-11-23','12:00 PM',crypto.randomUUID(),0,'Client',0,true,long));
 assert.equal((await store.monthAvailability('appointment','2030-11',long)).dates['2030-11-23'],false);
 await open('2030-11-30',720,720);assert.equal(await available('contact','2030-11-30','12:00 PM'),false);await assert.rejects(store.reserve('contact','2030-11-30','12:00 PM',crypto.randomUUID()));
 }finally{await mf.dispose();}
});
test('appointment optional text and validated recordings reach email without a PDF; invalid audio does not reserve',async()=>{
 const {mf,DB}=await database();try{globalThis.__appointmentMessages=[];const load=loader({DB}),route=await load('app/api/appointment/route.ts');
 const request=(date,key,audio)=>{const f=new FormData();for(const [k,v]of Object.entries({name:'Client','contact methods':'WhatsApp',contact_WhatsApp:'123','appointment date':date,'appointment time (Indian Time)':'8:00 PM','appointment type':'New Appointment (1 hour session)','support requested':'Family related concerns','additional information':'Needs & concerns <script>\nമലയാളം'}))f.set(k,v);if(audio)f.set('voice recording',audio);return new Request('https://test/api/appointment',{method:'POST',headers:{'Idempotency-Key':key},body:f});};
 const audio=new File([new Uint8Array([0x1a,0x45,0xdf,0xa3,1,2,3])],'message.webm',{type:'audio/webm;codecs=opus'}),key=crypto.randomUUID();
 const response=await route.POST(request('2030-10-14',key,audio));assert.equal(response.status,200);const message=globalThis.__appointmentMessages[0];assert.equal(message.attachment.contentType,'audio/webm');assert.equal(message.attachment.base64,Buffer.from(await audio.arrayBuffer()).toString('base64'));assert.match(message.html,/Family related concerns/);assert.match(message.html,/Needs &amp; concerns &lt;script&gt;/);assert.match(message.text,/മലയാളം/);assert.match(message.text,/Voice recording: attached/);assert.equal(message.subject,'Client: Appointment 🔴 (Voice attached)');
 await route.POST(request('2030-10-14',key,audio));assert.equal(globalThis.__appointmentMessages.length,1,'replay does not resend the voice attachment');
 for(const bad of [new File(['wrong'],'bad.webm',{type:'audio/webm'}),new File(['wrong'],'bad.txt',{type:'text/plain'}),new File([],'empty.webm',{type:'audio/webm'}),new File([new Uint8Array(5*1024*1024+1)],'large.webm',{type:'audio/webm'})]){const r=await route.POST(request('2030-10-15',crypto.randomUUID(),bad));assert.equal(r.status,400);}
 const oversized=await route.POST(new Request('https://test/api/appointment',{method:'POST',headers:{'content-length':String(6*1024*1024+1)},body:'large'}));assert.equal(oversized.status,413);
 assert.equal((await DB.prepare('SELECT count(*) n FROM bookings').first()).n,1);assert.equal(globalThis.__appointmentMessages.length,1);
 // Text-only submissions send no attachments.
 assert.equal((await route.POST(request('2030-10-15',crypto.randomUUID()))).status,200);assert.equal(globalThis.__appointmentMessages[1].attachment,undefined);
 }finally{await mf.dispose();}
});
test('admin Case ID uses generated references and reused entered references without changing allocation or validating IDs',async()=>{
 const {mf,DB}=await database();try{globalThis.__appointmentMessages=[];const load=loader({DB}),store=await load('app/lib/booking-store.ts'),route=await load('app/api/appointment/route.ts');const contact=await store.reserve('contact','2030-10-14','8:00 PM',crypto.randomUUID(),0,'Muju',0,true);const generated=await store.reserve('appointment','2030-10-15','8:00 PM',crypto.randomUUID(),0,'Ali',0,true,'Follow-up (30 min session)');
 for(const [date,id,reference]of [['2030-10-14',contact.id,contact.reference],['2030-10-15',generated.id,generated.reference]]){const day=await store.adminDay(date);for(const slot of day.slots.filter(s=>s.bookings.some(b=>b.id===id)))assert.equal(slot.bookings.find(b=>b.id===id).caseReference,reference);}
 const last=(await DB.prepare('SELECT MAX(number) n FROM contact_booking_sequence').first()).n;
 for(const [source,date]of [['appointment','2030-10-16'],['apt','2030-10-17']]){const key=crypto.randomUUID();const request=reference=>{const f=new FormData();for(const [k,v]of Object.entries({name:'Client','contact methods':'WhatsApp',contact_WhatsApp:'123','appointment date':date,'appointment time (Indian Time)':'8:00 PM','appointment type':'New Appointment (1 hour session)','booking source':source,'booking id':reference}))f.set(k,v);return new Request('https://test/api/appointment',{method:'POST',headers:{'Idempotency-Key':key},body:f});};
 const result=await (await route.POST(request(contact.reference))).json();assert.equal(result.ok,true);const day=await store.adminDay(date);for(const slot of day.slots.filter(s=>s.bookings.some(b=>b.id===result.bookingId)))assert.equal(slot.bookings.find(b=>b.id===result.bookingId).caseReference,contact.reference);
 await route.POST(request('CHANGED-ON-REPLAY'));assert.equal((await DB.prepare('SELECT reference FROM booking_case_inputs WHERE booking_id=?').bind(result.bookingId).first()).reference,contact.reference);
 }
 assert.equal((await DB.prepare('SELECT MAX(number) n FROM contact_booking_sequence').first()).n,last,'entered references do not consume a new number');
 await DB.prepare("INSERT INTO bookings(id,request_key,date,minute,kind,radius,active,created) VALUES('legacy-no-case',?,'2030-10-18',1200,'appointment',60,1,?)").bind(crypto.randomUUID(),new Date().toISOString()).run();assert.equal((await store.adminDay('2030-10-18')).slots.find(s=>s.minute===1200).bookings[0].caseReference,undefined,'legacy rows have no invented ID');
 assert.equal((await store.adminDay('2030-10-18')).slots.find(s=>s.minute===0).bookings.length,0);
 }finally{await mf.dispose();}
});


async function seedPriorCase(db,reference,{kind='appointment',date='2025-01-15',active=1,entered=false}={}){
 const id=crypto.randomUUID();
 await pure.ensureCaseDisplayReferences(db);
 await db.prepare("INSERT INTO bookings(id,request_key,date,minute,kind,radius,active,created) VALUES(?,?,?,?,?,?,?,?)")
   .bind(id,crypto.randomUUID(),date,1200,kind,30,active,'2025-01-01T00:00:00Z').run();
 const table=entered?'booking_case_inputs':'booking_references';
 await db.prepare('INSERT INTO '+table+' (booking_id,reference) VALUES(?,?)').bind(id,reference).run();
}

test('follow-up Case ID check and booking require a prior active counselling appointment',async()=>{
 const {mf,DB}=await database();
 try{
  await seedPriorCase(DB,'PAST-CASE');
  await seedPriorCase(DB,'REUSED-CASE',{entered:true});
  await seedPriorCase(DB,'FREE-CASE',{kind:'contact'});
  await seedPriorCase(DB,'FUTURE-CASE',{date:'2030-10-18'});
  await seedPriorCase(DB,'CANCELLED-CASE',{active:0});
  globalThis.__appointmentMessages=[];
  const load=loader({DB}),check=await load('app/api/appointment/case-id/route.ts'),booking=await load('app/api/appointment/route.ts');
  for(const [caseId,valid] of [[' past-case ',true],['REUSED-CASE',true],['FREE-CASE',false],['FUTURE-CASE',false],['CANCELLED-CASE',false],['UNKNOWN',false],['',false]]){
   const response=await check.POST(new Request('https://test/api/appointment/case-id',{method:'POST',body:JSON.stringify({caseId})}));
   assert.deepEqual(await response.json(),{valid});
   assert.equal(response.headers.get('Cache-Control'),'no-store');
  }
  const key=crypto.randomUUID();
  const request=(caseId,type='Follow-up (30 min session)')=>{
   const form=new FormData();
   for(const [k,v] of Object.entries({name:'Client','booking id':caseId,'booking source':'apt','appointment type':type,'appointment date':'2030-10-14','appointment time (Indian Time)':'8:00 PM'}))form.set(k,v);
   return new Request('https://test/api/appointment',{method:'POST',headers:{'Idempotency-Key':key},body:form});
  };
  assert.equal((await booking.POST(request('','Follow-up (1 hour session)'))).status,422);
  assert.equal((await booking.POST(request('UNKNOWN'))).status,422);
  assert.equal(globalThis.__appointmentMessages.length,0);
  const accepted=await booking.POST(request('PAST-CASE'));
  assert.equal(accepted.status,200);
  const receipt=await accepted.json();
  assert.ok(receipt.bookingId);
  assert.equal((await booking.POST(request('PAST-CASE'))).status,200);
  assert.equal(globalThis.__appointmentMessages.length,1);
 }finally{await mf.dispose();}
});
