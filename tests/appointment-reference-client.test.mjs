import {STAFF_BOOKING_PASSCODE,appointmentSlotLabel,requiresFollowUpCase,FOLLOW_UP_CASE_REQUIRED,FOLLOW_UP_CASE_INVALID} from "../app/lib/booking-schedule.ts";
import {preventPickerLabelActivation} from "../app/lib/use-picker-dismissal.ts";
import {PHONE_VALIDATION_ERROR,formatContactPhone,isPhoneContactMethod,phoneCountries} from '../app/lib/contact-phone.ts';
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import ts from 'typescript';
const source=readFileSync('app/page.tsx','utf8');const code=ts.transpile(source.slice(source.indexOf('function AppointmentForm('),source.indexOf('export default')),{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React});
test('appointment and staff receipts/PDFs retain optional entered ID without replacing it with response codes',async()=>{
 let enteredId='',selectedType='',method='',enteredAge='',country='BH',zoomContact='';const NativeFormData=globalThis.FormData,nav=Object.getOwnPropertyDescriptor(globalThis,'navigator');class Fields{constructor(){this.map=new Map([['name','Client'],['age',enteredAge],['contact_'+method,'36001234'],['country_'+method,country],['appointment date','14 Oct 2030'],['appointment time (Indian Time)','2:00 PM'],['booking id',enteredId]]);if(method==='Zoom'){this.map.set('contact_Zoom','Meeting Link will be provided by us');this.map.set('Zoom WhatsApp or email',zoomContact);}if(selectedType)this.map.set('appointment type',selectedType)}get(k){return this.map.get(k)??null}set(k,v){this.map.set(k,v)}delete(k){this.map.delete(k)}forEach(fn){this.map.forEach(fn)}}globalThis.FormData=Fields;Object.defineProperty(globalThis,'navigator',{value:{},configurable:true});
 try{for(const value of ['', '100-1026-MU'])for(const staff of [false,true])for(const selectedMethod of (staff?['WhatsApp','Botim']:['WhatsApp','Botim','Zoom'])){zoomContact='';method=selectedMethod;enteredId=value;enteredAge='';country='BH';selectedType=enteredId?'Follow-up (30 min session)':'New Appointment (1 hour session)';let index=0,receipt,pdf,marked=0,blocked=false;const warning=staff?"Your booking has been saved, but we could not confirm whether the email was sent.":'Your booking has succeeded. However, form data could not be sent due to a server error. Please contact  Jess Counselling via WhatsApp or email, quoting your Case ID, to confirm your booking. Please do not submit the form again.';const states=[[method],'2030-10-14','',null,'',selectedType,'2:00 PM',false,false,false],refs=[];states[19]=enteredId;const icon=()=>null;
 const scope={revealPhoneError:()=>{},STAFF_BOOKING_PASSCODE,PHONE_VALIDATION_ERROR,appointmentSlotLabel,fetch:async(_url,options)=>({ok:true,json:async()=>({valid:JSON.parse(options.body).caseId==="VALID-CASE"})}),requiresFollowUpCase,FOLLOW_UP_CASE_REQUIRED,FOLLOW_UP_CASE_INVALID,validGoogleMeetContact:value=>value.includes('@'),preventPickerLabelActivation,React:{createElement:(type,props,...children)=>({type,props:props||{},children})},useState:initial=>{const i=index++;return [i in states?states[i]:initial,v=>states[i]=v]},useRef:v=>{const r={current:v};refs.push(r);return r},useEffect:()=>{},useMemo:fn=>fn(),useBookingSlots:()=>({available:()=>true,refresh:async()=>{}}),createDailySubmissionGuard:()=>({blocked:()=>blocked,markSuccessful:()=>{marked++;blocked=true;}}),indianSubmissionDay:()=>new Date().toISOString().slice(0,10),window:{localStorage:null},methods:['WhatsApp','Google Meet','Skype','Botim','Other (please specify)'],publicContactMethods:['WhatsApp','Botim','Google Meet','Zoom'],formatContactPhone,isPhoneContactMethod,CountryCodePicker:({children})=>children,phoneCountries,support:['Family related concerns','Other (please specify)'],AcknowledgementSnapshot:icon,VoiceRecorder:icon,Shell:icon,BrandIcon:icon,AppointmentDatePicker:icon,TimeSlotPicker:icon,ArrowRight:icon,LockKeyhole:icon,CalendarDays:icon,Clock3:icon,Heart:icon,formatBookingStatus:s=>s,reservedEmailWarning:message=>message.startsWith("Your booking has been saved")||message.startsWith("Your booking has succeeded."),isBookingIssue:()=>false,bookingRequest:async()=>({response:{ok:true},data:{bookingId:'opaque-uuid',bookingReference:'100-1026-MU'}}),saveAcknowledgement:(kind,data)=>{receipt={kind,data};return Date.now()+10000},createAppointmentPdfBlob:data=>{pdf=data;return new Blob(['PDF'])},acknowledgementExpiry:()=>Date.now()+10000,useBookingRecovery:()=>({pending:null,hasPending:()=>false,complete:()=>{},submit:async()=>({response:{ok:true},data:{bookingId:'opaque-uuid',bookingReference:'100-1026-MU',warning},submittedAt:Date.now()})}),SUBMISSION_ERROR:'error'};
 if(!staff){
   const initial=flat(new Function(...Object.keys(scope),code+';return AppointmentForm({staff:false});')(...Object.values(scope)));
   const options=initial.find(node=>node.props.className?.includes('appointment-options-button'));
   assert.ok(!options.props.disabled);
   initial.find(node=>node.type==='form').props.ref.current={};
   options.props.onClick();
   assert.equal(states[15],'Please select your age.');
   assert.equal(states[16],undefined);
   states[15]='';
   assert.ok(!initial.some(node=>node.props.className==='appointment-type-field'));assert.ok(!initial.some(node=>node.props.name==='booking id'));
   const regularRecovery=scope.useBookingRecovery;
   scope.useBookingRecovery=()=>({...regularRecovery(),pending:{},recover:async()=>{}});
   index=0;
   const pending=flat(new Function(...Object.keys(scope),code+';return AppointmentForm({staff:false});')(...Object.values(scope)));
   assert.ok(!pending.some(node=>node.props.className==='appointment-type-field'));
   assert.ok(pending.some(node=>node.props.className?.includes('appointment-options-button')&&!node.props.disabled));
   assert.ok(pending.some(node=>node.type==='button'&&node.children.includes('Check booking status')));
   scope.useBookingRecovery=regularRecovery;
   states[16]=true;
   index=0;
 }
 const tree=new Function(...Object.keys(scope),code+';return AppointmentForm({staff:'+staff+'});')(...Object.values(scope));function flat(n){return n&&typeof n==='object'?[n,...(n.children||[]).flatMap(x=>Array.isArray(x)?x.flatMap(flat):flat(x))]:[]}const form=flat(tree).find(n=>n.type==='form');const field=flat(tree).find(n=>n.type==='input'&&n.props.name==='booking id');assert.equal(!!field,staff||!!enteredId);if(field)assert.equal(!!field.props.required,!staff);const nodes=flat(tree);assert.ok(!nodes.some(node=>node.props.className?.includes("appointment-options-button")));const optional=nodes.find(n=>n.props['aria-labelledby']==='appointment-optional-heading');assert.ok(optional);if(!staff){assert.ok(nodes.find(n=>n.type==='select'&&n.props.name==='support requested'&&!n.props.required));assert.ok(nodes.find(n=>n.type==='textarea'&&n.props.name==='additional information'&&!n.props.required));assert.equal(nodes.filter(n=>n.type==='button'&&n.props.type==='submit').length,1);}const timePicker=nodes.find(n=>n.props.name==='appointment time (Indian Time)'&&n.props.formatLabel);assert.equal(timePicker.props.formatLabel('7:00 PM'),enteredId?'7:00 PM - 7:30 PM':'7:00 PM - 8:00 PM');const age=nodes.find(n=>n.type==='select'&&n.props.name==='age');assert.equal(age.props.required,!staff);assert.deepEqual(flat(age).filter(n=>n.type==='option'&&n.props.value!=='').map(n=>n.props.value),Array.from({length:58},(_,i)=>i+18));const types=nodes.filter(n=>n.type==='input'&&n.props.name==='appointment type');assert.equal(types.length,3);assert.deepEqual(nodes.filter(n=>n.props.className==='appointment-type-fee').map(n=>n.children[0]),['₹990','₹750','₹450']);{assert.deepEqual(types.map(n=>n.props.value),['New Appointment (1 hour session)','Follow-up (1 hour session)','Follow-up (30 min session)']);assert.equal(types.find(n=>n.props.value===selectedType).props.checked,true);assert.ok(nodes.findIndex(n=>n.props.className==='appointment-type-field')<nodes.findIndex(n=>n.props.className==='callback appointment-callback'));}if(!staff){
    const event={preventDefault(){},currentTarget:{reset(){}}};
    await form.props.onSubmit(event);
    assert.equal(states[15],"Please select your age.");
    assert.equal(receipt,undefined);
    enteredAge='30';country='';
    await form.props.onSubmit(event);
    if(method==='Zoom'){
      assert.equal(states[15],"Please provide your WhatsApp number with country code or email for Zoom.");
      assert.equal(nodes.find(n=>n.props['aria-label']==='Zoom meeting link').props.disabled,true);
      assert.equal(nodes.find(n=>n.props.name==='Zoom WhatsApp or email').props.required,true);
      zoomContact='client@example.test';
    }else assert.equal(states[15],`Please select the country code for your ${method} number.`);
    assert.equal(receipt,undefined);
    country='BH';
   }
   await form.props.onSubmit({preventDefault(){},currentTarget:{reset(){}}});assert.equal(receipt.kind,staff?'apt':'appointment');assert.equal(receipt.data['booking id'],!enteredId?'100-1026-MU':enteredId);assert.equal(pdf['booking id'],!enteredId?'100-1026-MU':enteredId);assert.equal(pdf['appointment type'],selectedType);assert.equal(pdf['contact_'+method],method==='Zoom'?'Meeting Link will be provided by us':'+973 36001234');if(method==='Zoom')assert.equal(pdf['Zoom WhatsApp or email'],zoomContact);assert.equal(receipt.data['appointment type'],selectedType);assert.equal(marked,staff?0:1);index=0;const receiptTree=new Function(...Object.keys(scope),code+';return AppointmentForm({staff:'+staff+'});')(...Object.values(scope));const caseLine=flat(receiptTree).find(n=>n.props.className==='appointment-confirmation-case-id');assert.ok(caseLine);assert.deepEqual(flat(caseLine).find(n=>n.type==='strong').children,[!enteredId?'100-1026-MU':enteredId]);assert.equal(flat(receiptTree).some(n=>n.props.className==='contact-optional-fields'),staff);assert.equal(flat(receiptTree).some(n=>n.props.className==='contact-optional-intro'),staff);const receiptNodes=flat(receiptTree),submitButton=receiptNodes.find(n=>n.type==='button'&&n.props.type==='submit'),warnings=receiptNodes.filter(n=>n.type==='p'&&n.props.role==='status'&&n.children.includes(warning));assert.equal(warnings.length,1);assert.ok(receiptNodes.indexOf(warnings[0])<receiptNodes.indexOf(submitButton));if(staff){assert.equal(submitButton.props.disabled,false);}else{assert.ok(submitButton.children.includes('Appointment Submitted'));submitButton.props.onClick({preventDefault(){}});index=0;const locked=flat(new Function(...Object.keys(scope),code+';return AppointmentForm({staff:false});')(...Object.values(scope))).find(n=>n.type==='button'&&n.props.type==='submit');assert.equal(locked.props.disabled,true);assert.ok(locked.children.includes('Already submitted today'));}const followUp=types.find(n=>n.props.value==='Follow-up (1 hour session)');
 followUp.props.onChange();
 assert.equal(states[5],'Follow-up (1 hour session)');
 states[16]=true;states[19]='';states[1]='2030-10-14';states[3]=null;states[8]=false;index=0;
 const renderPanel=()=>{index=0;return flat(new Function(...Object.keys(scope),code+';return AppointmentForm({staff:'+staff+'});')(...Object.values(scope)));};
 let panel=renderPanel();
 let caseField=panel.find(n=>n.props.name==='booking id');
 if(!staff){
 assert.ok(caseField.props.required);
 assert.ok(panel.find(n=>n.props.name==='appointment time (Indian Time)').props.disabled);
 caseField.props.ref.current={value:'UNKNOWN',focus(){}};
 const proceed=panel.find(n=>n.type==='button'&&n.props.className.includes('appointment-case-proceed'));
 assert.equal(proceed.props.type,'button');
 assert.ok(proceed.children.includes('Proceed'));
 await proceed.props.onClick();
 assert.equal(states[17],'Invalid Case ID. Please re-enter or contact us directly');
 assert.equal(states[5],'Follow-up (1 hour session)');
 caseField.props.ref.current.value='VALID-CASE';
 caseField.props.onKeyDown({key:'Enter',preventDefault(){}});
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(states[17],'');
 assert.equal(states[19],'VALID-CASE');
 panel=renderPanel();
 panel.find(n=>n.props.value==='New Appointment (1 hour session)').props.onChange();
 assert.ok(!renderPanel().some(n=>n.props.name==='booking id'));
 }else{assert.equal(!!caseField.props.required,false);assert.equal(panel.find(n=>n.props.name==='appointment time (Indian Time)').props.disabled,false);}
 if(!staff){
 blocked=false;states.splice(0,states.length,['WhatsApp'],'2030-10-14','',null,'',selectedType,'2:00 PM',false,false,false,'','',null,true,0);states[16]=true;index=0;
 const busyTree=new Function(...Object.keys(scope),code+';return AppointmentForm({staff:false});')(...Object.values(scope));const busyNodes=flat(busyTree);assert.equal(busyNodes.find(n=>n.type==='button'&&n.props.type==='submit').props.disabled,true);
 const details=busyNodes.find(n=>n.type==='textarea'&&n.props.name==='additional information');details.props.onChange({target:{value:Array(1001).fill('word').join(' ')}});assert.equal(states[11],'');details.props.onChange({target:{value:'Helpful detail'}});assert.equal(states[11],'Helpful detail');
 const before=marked;await busyNodes.find(n=>n.type==='form').props.onSubmit({preventDefault(){},currentTarget:{reset(){}}});assert.equal(marked,before);assert.equal(states[2],'Please stop the voice recording before submitting the form.');
 }}}
 finally{globalThis.FormData=NativeFormData;if(nav)Object.defineProperty(globalThis,'navigator',nav);else delete globalThis.navigator;}
});
