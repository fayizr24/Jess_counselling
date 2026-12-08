"use client";
import {SUBMISSION_ERROR,isBookingIssue} from "./lib/booking-messages";
import {readAcknowledgement,saveAcknowledgement,acknowledgementExpiry,clearAcknowledgement} from "./lib/submission-acknowledgement";
import {createDailySubmissionGuard,indianSubmissionDay} from "./lib/daily-submission";
import {useBookingSlots,useBookingCalendarPicker} from "./lib/use-booking-slots";
import {STAFF_BOOKING_PASSCODE,appointmentSlotLabel,contactSlotLabel,scheduleAvailable,requiresFollowUpCase,FOLLOW_UP_CASE_REQUIRED,FOLLOW_UP_CASE_INVALID} from "./lib/booking-schedule";
import {PHONE_VALIDATION_ERROR,formatContactPhone,isPhoneContactMethod,phoneCountries} from "./lib/contact-phone";
import {CONSULTATION_NOTICE_MESSAGE} from "./lib/consultation-slots";
import {ContactAcknowledgement,createContactAcknowledgementData} from "./components/contact-acknowledgement";
import {preventPickerLabelActivation,usePickerDismissal} from "./lib/use-picker-dismissal";
import {CountryCodePicker} from "./components/country-code-picker";
import {TimeSlotPicker} from "./components/time-slot-picker";
import {VoiceRecorder} from "./components/voice-recorder";
import {createAppointmentPdfBlob} from "./lib/appointment-pdf";
import {AcknowledgementSnapshot} from "./components/acknowledgement-snapshot";
import {useBookingRecovery} from "./lib/use-booking-recovery";
import {type BookingReply} from "./lib/booking-recovery";
import {FormEvent,ReactNode,useEffect,useMemo,useRef,useState} from "react";
import {Flame,Briefcase,HeartHandshake,CloudSun,ArrowRight,Heart,Leaf,LockKeyhole,Mail,Building,PersonStanding,Sprout,Users,Video,Phone,CalendarDays,Clock3,Brain,Puzzle,Baby,UserRound} from "lucide-react";
type PageName="home"|"about"|"services"|"contact"|"contact-directory"|"appointment"|"disclaimer";
const routes:Array<[PageName,string]>=[["home","/"],["about","/about"],["services","/services"]];
function LogoFinal(){return <div className="jess-final"><img className="jess-final-art" src="/assets/logo-two-heads-5-slate.png" alt="Jess Counselling — Your Mind. Your Space. Confidential Online Counselling in Malayalam and English"/></div>}
function Header({active}:{active:PageName}){return <header className="site-header"><a className="brand" href="/"><LogoFinal/></a><nav aria-label="Main navigation">{routes.map(([n,h])=><a className={active===n?"active":""} href={h} key={n}>{n[0].toUpperCase()+n.slice(1)}</a>)}<a className={active==="contact-directory"?"active":""} href="/contact" aria-current={active==="contact-directory"?"page":undefined}>Contact Us</a></nav>{active!=="appointment"&&<a className="button header-button" href="/appointment"><span className="consultation-banner-copy">Book a <span className="consultation-banner-highlight">Counselling Session</span></span></a>}</header>}
function Footer(){return <footer className="site-footer"><a className="footer-brand" href="/"><LogoFinal/></a><div className="footer-item footer-company"><Building/><span><b>Jess Counselling LLP</b><br/><small>Established as a limited liability entity in Kerala, India</small></span></div><div className="footer-item footer-contacts">
  <a href="https://www.instagram.com/jesscounselling/" aria-label="Instagram @jesscounselling"><img className="instagram-icon" src="/assets/instagram.svg" alt=""/><span>@jesscounselling</span></a>
  <a href="mailto:hello@jesscounselling.online"><Mail/><span>hello@jesscounselling.online</span></a>
</div><img className="footer-script" src="/assets/footer-script.png" alt="Compassion Creates Change"/><small className="footer-copy">© {new Date().getFullYear()} Jess Counselling LLP. All rights reserved. <a className="footer-disclaimer" href="/disclaimer">Counselling Disclaimer</a></small></footer>}
function Shell({page,children,staff=false}:{page:PageName,children:ReactNode,staff?:boolean}){return <main className={"page page-"+page+(staff?" page-staff":"")}><div className="paper"><Header active={page}/>{children}<Footer/></div></main>}
const directoryChannels=[
  {name:"WhatsApp",links:[
    {label:"+91 9895 296 274",href:"https://wa.me/919895296274"},
    {label:"+91 8113 099 754",href:"https://wa.me/918113099754"}
  ],note:"Text or recorded voice only"},
  {name:"Email",links:[{label:"hello@jesscounselling.online",href:"mailto:hello@jesscounselling.online"}]},
  {name:"Instagram",links:[{label:"@jesscounselling",href:"https://www.instagram.com/jesscounselling/"}]},
  {name:"Botim",links:[{label:"+91 730 604 7921",href:"https://botim.me/download/"}],note:"Add this number in Botim"},
  {name:"Zoom",links:[{label:"hello@jesscounselling.online",href:"https://app.zoom.us/wc"}],note:"Add this email in Zoom Chat"}
];

export function ContactDirectoryPage(){
  return <Shell page="contact-directory">
    <section className="contact-directory" aria-labelledby="contact-directory-title">
      <img className="contact-directory-stamp" src="/assets/emblem-stamp.png" alt="Jess Counselling emblem stamp" width={144} height={144}/>
      <h1 id="contact-directory-title">Contact Us</h1>
      <div className="contact-directory-grid">
        {directoryChannels.map(({name,links,note})=><section key={name} className={"contact-directory-card"+(name==="WhatsApp"?" contact-directory-whatsapp":"")}>
          <span className="contact-directory-icon" aria-hidden="true">
            {name==="Email"?<Mail color="#006651"/>:name==="Instagram"?<img src="/assets/instagram.svg" alt=""/>:<BrandIcon name={name}/>}
          </span>
          <div className="contact-directory-card-body">
            <h2>{name}</h2>
            <ul>{links.map(({label,href})=><li key={href}><a href={href} aria-label={name+": "+label}>{label}</a></li>)}</ul>
            {note&&<p>{note}</p>}
          </div>
        </section>)}
      </div>
    </section>
  </Shell>;
}
const values=[{icon:Heart,title:"Compassionate Support"},{icon:Leaf,title:"Confidential and Safe"},{icon:Users,title:"Personalised Approach"},{icon:Sprout,title:"A Brighter Tomorrow"}];
export function HomePage(){return <Shell page="home"><section className="home-hero"><div className="home-copy"><p className="eyebrow">A SAFE SPACE TO TALK</p><h1><span>You’re Not</span><span className="home-title-second">Alone</span></h1><p>Life doesn’t always go according to plan. Whether you’re feeling overwhelmed, facing relationship challenges, struggling with parenting, or simply need someone to talk to — <strong>Jess Counselling</strong> offers a compassionate and confidential space to help you heal, grow and move forward.</p><a className="button hero-button" href="/appointment"><span className="consultation-banner-copy">Book a <span className="consultation-banner-highlight">Counselling Session</span></span> <ArrowRight/></a></div><div className="home-scene"><img src="/assets/home-room-no-story.png" alt="A peaceful counselling room with a chair, table, mug and plant"/><a href="/about" className="meet-card"><img src="/assets/jasseela-home.jpg" alt="Jasseela, Chief Counsellor"/><span><strong>Meet Jasseela</strong><small>The Chief Counsellor <svg className="meet-arrow" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
  <g className="meet-arrow-dots" fill="currentColor"><circle cx="2" cy="12" r="1.25"/><circle cx="6" cy="12" r="1.25"/><circle cx="10" cy="12" r="1.25"/></g>
  <path className="meet-arrow-tip" d="M13 12h7m-4-4 4 4-4 4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
</svg></small></span><img className="meet-leaves" src="/assets/leaf-branch-transparent.png" alt=""/></a><img className="story-script" src="/assets/story-script-repaired.png" alt="Your Story Matters"/></div></section><section className="home-values">{values.map(({icon:Icon,title})=><div key={title}><Icon/><span>{title}</span></div>)}</section><blockquote>“A safe place to talk. A supportive space to grow.”</blockquote></Shell>}
export function AboutPage(){return <Shell page="about"><section className="about-intro"><img className="branch" src="/assets/leaf-branch-transparent.png" alt=""/><p className="eyebrow">ABOUT</p><h1>Jess Counselling</h1><h2 className="about-tagline"><span>Compassion.</span>{" "}<span>Understanding.</span>{" "}<span>Positive Change.</span></h2><div className="about-grid"><img className="about-photo" src="/assets/jasseela-about.jpg" alt="Jasseela, Chief Counsellor at Jess Counselling"/><div className="about-copy"><p>Feeling overwhelmed by stress or anxiety, struggling in a difficult relationship, or worried about your child’s behaviour? You don’t have to face these concerns alone. At Jess Counselling, we offer compassionate online support in Malayalam and English, giving you space to share your worries, feel understood and take the next step towards emotional wellbeing.</p><p><strong>Jess Counselling</strong> was established in response to the growing demand for online counselling services in the aftermath of COVID-19 pandemic. Founded by <strong>Jasseela</strong>, a highly experienced counsellor with extensive practice in both the <strong>Gulf region and Kerala</strong>, the platform was created to provide a safe and supportive online space where individuals can be heard, understood, and guided through life’s challenges with practical advice and compassionate support.</p><p>Originally from <strong>Palakkad, Kerala</strong>, Jaseela has combined her professional expertise, real-life experiences, and deep understanding of social and family dynamics to help individuals, couples, and families navigate personal and emotional difficulties. Her dedication to the field has earned her recognition through a <strong>Best Counsellor Award</strong> in the Gulf, further driving the increasing demand for her services. She has extensive experience supporting couples facing relationship challenges, as well as providing guidance to parents seeking support in raising and nurturing their children.</p><p>Jasseela holds a <strong>BSc in Biological Sciences</strong> and a <strong>Master’s Degree in Social Work (MSW)</strong>. She also possesses a <strong>Diploma in Applied Counselling</strong> and is currently pursuing <strong>PhD in Psychology</strong>, focusing on new frontiers in counselling and mental health.</p><p>In addition to her academic qualifications, Jasseela holds several professional certifications in the areas of counselling, health, and personal development. She is a <strong>Certified Health Coach</strong> accredited by a recognized United States-based health services organization. She is also a <strong>Mind and Wellness Coach</strong> and a <strong>Certified Yoga Coach</strong>, enabling her to adopt a holistic approach to emotional well-being, personal growth, and overall wellness. She has also completed the US-based <strong>ABA Certification (Applied Behavior Analysis)</strong>, further developing her understanding of supporting children and families in this area.</p><p>Jasseela is also the author of <strong>DE-STRESS</strong>, a handbook that explores practical techniques for tackling stress. Through the book, she shares guidance to help readers manage everyday pressures and support their emotional wellbeing.</p></div><aside className="quote-card"><Sprout/><p><span>“People start</span><br/><span>to heal the moment</span><br/><span>they feel heard.”</span></p></aside></div></section><section className="about-values"><div><Heart/><span><b>A Safe Space</b>Talk without judgement</span></div><div><Sprout/><span><b>Understanding</b>Gain clarity and insight</span></div><div><Users/><span><b>Positive Change</b>A happier you</span></div><div><Leaf/><span><b>You Are Not Alone</b>Support at every step</span></div></section></Shell>}
const services=[[UserRound,"Individual Counselling","A private and supportive space to explore personal concerns, emotions, stress and life challenges."],[Brain,"Stress & Anxiety Support","Learn healthier ways to manage stress, excessive worry, emotional pressure and everyday challenges."],[PersonStanding,"Family Counselling","Improve communication, understanding and emotional connection within your family."],[Users,"Couples & Relationship Counselling","Work towards healthier communication, greater understanding and stronger emotional connection."],[Baby,"Parenting Support","Support for parents navigating emotional, behavioural and parenting challenges."],[Puzzle,"Autism Parent Support","A dedicated space for parents and caregivers of autistic children to receive emotional support, guidance and coping strategies."],[UserRound,"Children & Adolescents","Age-appropriate emotional and behavioural support for children and young people facing personal, family or school-related challenges."],[Heart,"Self-Esteem & Emotional Wellbeing","Develop self-awareness, confidence, emotional resilience and healthier ways of relating to yourself and others."],[Briefcase,"Work & Career Challenges","Explore work-related stress, career uncertainty and workplace relationships, and develop healthier ways to manage challenges and find balance."],[HeartHandshake,"Grief & Loss","A compassionate space to express your feelings, navigate grief and adjust to life after a loss, at your own pace."],[CloudSun,"Depression Support","Support to explore persistent low mood, loss of interest and emotional difficulties, and work towards helpful coping strategies and everyday wellbeing."],[Flame,"Anger Management","Understand what triggers your anger, recognise emotional patterns and develop calmer, healthier ways to express your feelings and respond to difficult situations."]] as const;
export function ServicesPage(){return <Shell page="services"><section className="services-intro"><img className="branch" src="/assets/leaf-branch-transparent.png" alt=""/><p className="eyebrow">OUR SERVICES</p><h1>Support for a Brighter Tomorrow</h1><p>We offer online counselling services in Malayalam and English for individuals, couples, families and children,{" "}<br/>providing a safe and supportive space to navigate life’s challenges and work{" "}<br/>towards positive change.</p></section><section className="service-grid">{services.map(([Icon,title,text])=><article key={title}><Icon/><h2>{title}</h2><p>{text}</p></article>)}</section></Shell>}
const publicContactMethods=["WhatsApp","Botim","Google Meet","Zoom"];
const methods=["WhatsApp","Google Meet","Skype","Botim","Other (please specify)"];const support=["Family related concerns","Marital / spouse relationship issues","Pre-marriage counselling","Stress, anxiety or emotional issues","Work-related challenges or career concerns","Parenting challenges","Child with learning difficulties or disabilities","Autism-related parental support","Other (please specify)"];
function CallbackDatePicker({value,onChange}:{value:string;onChange:(value:string)=>void}){const calendar=useBookingCalendarPicker("contact"),{open,view,close,toggle,moveMonth}=calendar,wrapRef=useRef<HTMLDivElement>(null);usePickerDismissal(wrapRef,open,close);const display=value?new Intl.DateTimeFormat("en-GB",{day:"numeric",month:"short",year:"numeric"}).format(new Date(value+"T00:00:00")):"Select date";const year=view.getFullYear(),month=view.getMonth(),firstOffset=(new Date(year,month,1).getDay()+6)%7,count=new Date(year,month+1,0).getDate(),cells=[...Array(firstOffset).fill(null),...Array.from({length:count},(_,i)=>i+1)];const iso=(day:number)=>year+"-"+String(month+1).padStart(2,"0")+"-"+String(day).padStart(2,"0");return <div className="date-wrap" ref={wrapRef}><button className="date-field" type="button" aria-expanded={open} onClick={toggle}><CalendarDays/><span className="date-display">{display}</span></button>{open&&<div className="calendar-popover"><div className="calendar-head"><button type="button" aria-label="Previous month" onClick={()=>moveMonth(-1)}>‹</button><b>{new Intl.DateTimeFormat("en-GB",{month:"long",year:"numeric"}).format(view)}</b><button type="button" aria-label="Next month" onClick={()=>moveMonth(1)}>›</button></div><div className="calendar-grid">{["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(d=><span className="weekday" key={d}>{d}</span>)}{cells.map((day,i)=>day===null?<span className="calendar-empty" key={"e"+i}/>:<button type="button" key={day} className={iso(day)===value?"selected":""} disabled={!calendar.available(iso(day))} onClick={event=>{if(window.matchMedia("(max-width: 600px)").matches){event.preventDefault();event.stopPropagation()}onChange(iso(day));close()}}>{day}</button>)}</div>{calendar.message&&<small role="status" className={isBookingIssue(calendar.message)?"booking-message-error":calendar.message==="Checking available dates…"?"calendar-availability-pending":undefined}>{calendar.message}</small>}</div>}</div>}
function BrandIcon({name}:{name:string}){if(name==="WhatsApp")return <img className="whatsapp-image" src="/assets/whatsapp.jpg" alt=""/>;if(name==="Google Meet")return <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#00AC47" d="M3 6h10v12H3z"/><path fill="#FFBA00" d="M3 6l4 4-4 4z"/><path fill="#EA4335" d="M13 8l4-3v14l-4-3z"/><path fill="#00832D" d="M17 9l4-2v10l-4-2z"/><path fill="#2684FC" d="M7 6h6v6z"/></svg>;if(name==="Zoom")return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#0B5CFF"/><path fill="#fff" d="M6 8h7a2 2 0 0 1 2 2v6H8a2 2 0 0 1-2-2zm10 2 3-2v8l-3-2z"/></svg>;if(name==="Skype")return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#00AFF0"/><path d="M15.8 14.2c0 2-1.7 3.2-4.2 3.2-2.4 0-4-1.1-4.3-3l2-.3c.2 1.1 1 1.6 2.4 1.6 1.1 0 1.8-.4 1.8-1.1 0-.8-.9-1-2.4-1.4-2-.5-3.5-1.1-3.5-3 0-1.8 1.5-3 3.8-3 2.2 0 3.6 1 4 2.7l-2 .4c-.2-.9-.9-1.4-2-1.4-1 0-1.6.4-1.6 1 0 .7.8.9 2.3 1.3 2.1.5 3.7 1.1 3.7 3z" fill="white"/></svg>;if(name==="Botim")return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5" fill="#1F8BFF"/><path d="M6.5 7.5h11v7.2a2.8 2.8 0 0 1-2.8 2.8h-2.3L9 20v-2.5H6.5z" fill="white"/><path d="M9.1 10.2c.2-.2.5-.1.6.1l.6 1c.1.2 0 .4-.1.5l-.4.4c.5.9 1.1 1.6 2.1 2l.4-.4c.1-.2.3-.2.5-.1l1 .6c.2.1.3.4.1.6-.4.6-1 .8-1.6.7-2.2-.5-3.7-2-4.2-4.2-.1-.5.2-1 .6-1.3z" fill="#1F8BFF"/></svg>;return <span className="other-icon">…</span>}
function reservedEmailWarning(message:string){return message.includes("Your slot is reserved, but the notification email could not be sent")||message.startsWith("Your booking has been saved")||message.startsWith("Your booking has succeeded.")}
function formatBookingStatus(message:string){message=message.replace("Please use Check booking status or contact", "Please contact");return reservedEmailWarning(message)?message.replace(/\s*(Please do not submit the form again\.|Do not submit the form again\.)/,"\n\n$1"):message}
function validGoogleMeetContact(value:string){
  return /^[^\s@]+@[^\s@]+$/.test(value)||(/^[+\d\s().-]+$/.test(value)&&/\d/.test(value));
}
function revealPhoneError(element:HTMLParagraphElement|null){
  if(!element)return;
  requestAnimationFrame(()=>{
    if(!element.isConnected)return;
    const {top,bottom}=element.getBoundingClientRect();
    const viewportTop=window.visualViewport?.offsetTop??0;
    const viewportBottom=viewportTop+(window.visualViewport?.height??window.innerHeight);
    if(top<viewportTop||bottom>viewportBottom)element.scrollIntoView({block:"center",inline:"nearest"});
  });
}

export function ContactPage({staff=false}:{staff?:boolean}={}){const[voiceFile,setVoiceFile]=useState<File|null>(null),[voiceBusy,setVoiceBusy]=useState(false),[voiceReset,setVoiceReset]=useState(0);const[acknowledgement,setAcknowledgement]=useState<ReturnType<typeof createContactAcknowledgementData>|null>(null);const[chosen,setChosen]=useState<string[]>([]),[selectedSupport,setSelectedSupport]=useState<string[]>([]),[info,setInfo]=useState(""),[status,setStatus]=useState(""),[callbackDate,setCallbackDate]=useState("");const sendingRef=useRef(false),successfulDayRef=useRef(""),acknowledgementExpiryRef=useRef(0);const slots=useBookingSlots("contact",callbackDate);const requestRef=useRef({slot:"",key:""});
useEffect(()=>{const saved=readAcknowledgement(staff?"free":"contact");if(saved){acknowledgementExpiryRef.current=saved.expiresAt;setAcknowledgement({...saved.data,bookingId:saved.data.bookingId||"",submittedWithoutOptionalDetails:saved.data.submittedWithoutOptionalDetails??false});setStatus(saved.message);(document.getElementById("consultation-form") as HTMLFormElement|null)?.reset()}},[]);
const[callbackTime,setCallbackTime]=useState(""),[slotNow,setSlotNow]=useState(()=>Date.now());
useEffect(()=>{if(!sendingRef.current&&!recovery.hasPending()&&callbackTime&&(!scheduleAvailable("contact",callbackDate,callbackTime,slotNow,true)||(!slots.loading&&!slots.available(callbackTime)))){setCallbackTime("");setFormError(current=>current||{field:"time",message:!scheduleAvailable("contact",callbackDate,callbackTime,slotNow,true)?CONSULTATION_NOTICE_MESSAGE:"That time has just become unavailable. Please select another slot."})}},[callbackDate,callbackTime,slotNow,slots]);
useEffect(()=>{const refresh=()=>setSlotNow(Date.now());const visible=()=>{if(document.visibilityState==="visible")refresh()};refresh();const timer=window.setInterval(refresh,1000);window.addEventListener("focus",refresh);document.addEventListener("visibilitychange",visible);return()=>{window.clearInterval(timer);window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",visible)}},[]);

const[isSending,setIsSending]=useState(false),[dailyBlocked,setDailyBlocked]=useState(false),[repeatAttempted,setRepeatAttempted]=useState(false);
const[formError,setFormError]=useState<{field:string;message:string}|null>(null);
function clearFormError(field:string){setFormError(current=>current?.field===field?null:current);}
const selectMethodMessage=staff?"Please select at least one contact method.":"Please select a contact method.";
function selectContactMethod(method:string){
  setChosen([method]);
  setFormError(current=>{
    if(current?.field==="contact-method")return null;
    if(current?.field==="google-meet-contact"&&method!=="Google Meet")return null;
    if(current?.field==="zoom-contact"&&method!=="Zoom")return null;
    if(current?.field.startsWith("contact_")&&current.field!=="contact_"+method)return null;
    return current;
  });
  setStatus(current=>current===selectMethodMessage?"":current);
}

const repeatAttemptDayRef=useRef("");
const dailyMessage="You have already submitted an enquiry from this browser today. Please try again tomorrow, or contact us directly.";
const indianDay=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const storageKey="jess-counselling:contact:last-successful-day";
function lockRepeatAttempt(){repeatAttemptDayRef.current=indianDay();try{localStorage.setItem(storageKey+":repeat-attempt-day",repeatAttemptDayRef.current)}catch{}setDailyBlocked(true);setRepeatAttempted(true)}
function recordContactSuccess(submittedAt=Date.now()){if(staff)return;successfulDayRef.current=indianSubmissionDay(submittedAt);repeatAttemptDayRef.current="";try{localStorage.setItem(storageKey,successfulDayRef.current);}catch{}try{localStorage.removeItem(storageKey+":repeat-attempt-day");}catch{}setDailyBlocked(successfulDayRef.current===indianDay());setRepeatAttempted(false);}
function submittedToday(){if(staff)return false;let saved="";try{saved=localStorage.getItem(storageKey)||""}catch{}return saved===indianDay()||successfulDayRef.current===indianDay()}
useEffect(()=>{if(staff)return;const refresh=()=>{const blocked=submittedToday();setDailyBlocked(blocked);if(!sendingRef.current&&acknowledgementExpiryRef.current&&Date.now()>=acknowledgementExpiryRef.current){acknowledgementExpiryRef.current=0;setAcknowledgement(null);setStatus("");readAcknowledgement(staff?"free":"contact");}let repeatDay=repeatAttemptDayRef.current;try{repeatDay=localStorage.getItem(storageKey+":repeat-attempt-day")||repeatDay}catch{}setRepeatAttempted(blocked&&repeatDay===indianDay());if(!blocked)setStatus(current=>current===dailyMessage?"":current)};const visible=()=>{if(document.visibilityState==="visible")refresh()};refresh();document.addEventListener("visibilitychange",visible);window.addEventListener("storage",refresh);window.addEventListener("focus",refresh);const timer=window.setInterval(refresh,30000);return()=>{document.removeEventListener("visibilitychange",visible);window.removeEventListener("storage",refresh);window.removeEventListener("focus",refresh);window.clearInterval(timer)}},[]);
function finishContact(f:FormData,j:BookingReply,submittedAt:number,form?:HTMLFormElement){recordContactSuccess(submittedAt);setStatus(j.warning||(staff||acknowledgementExpiry(submittedAt)>Date.now()?"":`Your original booking was saved. Please contact Jess Counselling if you need confirmation.`));const receipt=createContactAcknowledgementData(f);acknowledgementExpiryRef.current=staff?Infinity:acknowledgementExpiry(submittedAt);setAcknowledgement(staff||acknowledgementExpiryRef.current>Date.now()?receipt:null);saveAcknowledgement(staff?"free":"contact",receipt,j.warning||"",undefined,submittedAt);if(staff)requestRef.current={slot:"",key:""};setVoiceReset(value=>value+1);setVoiceFile(null);setSelectedSupport([]);setInfo("");(form||(typeof document!=="undefined"?document.getElementById("consultation-form") as HTMLFormElement:null))?.reset();setChosen([]);setCallbackDate("");setCallbackTime("")}
const recovery=useBookingRecovery(staff?"free":"contact",finishContact,setStatus,busy=>{sendingRef.current=busy;setIsSending(busy);});
const formattedDate=useMemo(()=>callbackDate?new Intl.DateTimeFormat("en-GB",{day:"numeric",month:"short",year:"numeric"}).format(new Date(callbackDate+"T00:00:00")):"",[callbackDate]);const words=useMemo(()=>info.trim()?info.trim().split(/\s+/).length:0,[info]);async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();const form=e.currentTarget;if(sendingRef.current)return;if(recovery.hasPending()){await recovery.recover();return;}if(voiceBusy){setFormError({field:"recording",message:"Please stop the voice recording before submitting the form."});return;}if(submittedToday()){lockRepeatAttempt();return}const f=new FormData(form);if(!String(f.get("name")||"").trim()){setFormError({field:"name",message:"Please enter your name, nick name or alias."});return;}if(!staff&&!/^(1[89]|[2-6][0-9]|7[0-5])$/.test(String(f.get("age")||""))){setFormError({field:"age",message:"Please select your age (18 to 75)."});return;}if(!staff&&!chosen.length){setFormError({field:"contact-method",message:selectMethodMessage});return;}for(const method of staff?[]:chosen){
  if(!staff&&isPhoneContactMethod(method)){
    const numberField="contact_"+method;
    const region=String(f.get("country_"+method)||"");
    if(!region){
      setFormError({field:numberField,message:`Please select the country code for your ${method} number.`});
      return;
    }
    const number=String(f.get(numberField)||"").trim();
    if(!number){
      setFormError({field:numberField,message:`Please enter your ${method} phone number.`});
      return;
    }
    const phone=formatContactPhone(region,number);
    if(!phone){
      setFormError({field:numberField,message:PHONE_VALIDATION_ERROR});
      return;
    }
    f.set(numberField,phone);
    continue;
  }
  if(method==="Zoom"){
    const contact=String(f.get("Zoom WhatsApp or email")||"").trim();
    if(!validGoogleMeetContact(contact)){
      setFormError({field:"zoom-contact",message:"Please provide your WhatsApp number with country code or email for Zoom."});
      return;
    }
    f.set("Zoom WhatsApp or email",contact);
    continue;
  }
  if(method==="Google Meet"){const contact=String(f.get("Google Meet WhatsApp or email")||"").trim();if(!contact){setFormError({field:"google-meet-contact",message:"Please provide your WhatsApp number or email for Google Meet."});return;}if(!staff&&!validGoogleMeetContact(contact)){setFormError({field:"google-meet-contact",message:"Please enter a WhatsApp number or an email address with an @ sign for Google Meet."});return;}}else if(!String(f.get("contact_"+method)||"").trim()){setFormError({field:"contact_"+method,message:"Please enter your "+method+" contact details."});return;}}if(!staff){
  for(const method of methods.filter(isPhoneContactMethod)){
    f.delete("country_"+method);
    if(!chosen.includes(method))f.delete("contact_"+method);
  }
}
if(staff){
  for(const method of publicContactMethods.filter(isPhoneContactMethod)){
    const key="contact_"+method;
    const region=String(f.get("country_"+method)||"");
    const number=String(f.get(key)||"").trim();
    if(chosen.includes(method)&&number){
      const phone=formatContactPhone(region,number);
      if(!phone){setFormError({field:key,message:region?PHONE_VALIDATION_ERROR:`Please select the country code for your ${method} number.`});return;}
      f.set(key,phone);
    }
    f.delete("country_"+method);
    if(!chosen.includes(method))f.delete(key);
  }
}
if(!callbackDate){setFormError({field:"date",message:"Please select an available callback date."});return;}if(!callbackTime){setFormError({field:"time",message:"Please select an available time slot."});return;}if(!scheduleAvailable("contact",callbackDate,callbackTime,Date.now(),true)){setSlotNow(Date.now());setCallbackTime("");setFormError({field:"time",message:CONSULTATION_NOTICE_MESSAGE});return;}if(!slots.available(callbackTime)){if(slots.error)setStatus(slots.error);else setFormError({field:"time",message:"Please choose an available time slot."});void slots.refresh();return;}setFormError(null);const slotKey=callbackDate+callbackTime;if(requestRef.current.slot!==slotKey)requestRef.current={slot:slotKey,key:crypto.randomUUID()};sendingRef.current=true;setIsSending(true);setStatus("Submitting…");f.set("contact methods",chosen.join(", "));f.set("support requested",selectedSupport.join(", "));if(voiceFile)f.set("voice recording",voiceFile);f.set("submission mode","full");f.set("callback time format","range");if(staff)f.set("staff booking passcode",STAFF_BOOKING_PASSCODE);async function send(){if(submittedToday()){lockRepeatAttempt();return}if(!scheduleAvailable("contact",callbackDate,callbackTime,Date.now(),true))throw new Error(CONSULTATION_NOTICE_MESSAGE);const {response:r,data:j,submittedAt}=await recovery.submit("/api/consultation",f,requestRef.current.key);if(!r.ok){if(r.status===409){setCallbackTime("");requestRef.current={slot:"",key:""};}throw new Error(j.error||SUBMISSION_ERROR);}finishContact(f,j,submittedAt,form);recovery.complete()}try{if(!staff&&navigator.locks){await navigator.locks.request("jess-counselling:contact:submit",{ifAvailable:true},async lock=>{if(!lock){setStatus("A Contact form submission is already being processed in another tab. Please wait.");return}await send()})}else{await send()}}catch(x){const message=x instanceof Error?x.message:SUBMISSION_ERROR;if(message===CONSULTATION_NOTICE_MESSAGE)setFormError({field:"time",message});else setStatus(message);}finally{sendingRef.current=false;setIsSending(false);void slots.refresh()}}
return <Shell page="contact"><section className="contact-layout"><div className="contact-main"><p className="eyebrow">BOOK A FREE<span className="contact-heading-break"> </span>INITIAL CONSULTATION</p><h1>Let’s Take the First Step</h1><aside className="initial-consultation-notice" role="note">Book a free 15-minute conversation to share your concerns, explore your needs and discover how we can support you.</aside><form id="consultation-form" data-form-page={staff?"free":"contact"} noValidate onSubmit={submit}><fieldset className="contact-mandatory-fields" disabled={isSending||dailyBlocked||!!recovery.pending}><label><b>Your name / nick name / alias <em>*</em></b><input name="name" required onChange={e=>{if(e.currentTarget.value.trim())clearFormError("name");}} placeholder="Enter your name, nick name or alias"/></label><label className="contact-age"><b>Your age: {!staff&&<em>*</em>}</b><select name="age" required={!staff} defaultValue="" onChange={e=>{if(e.currentTarget.value)clearFormError("age");}}><option value="" disabled>Select your age</option>{Array.from({length:58},(_,i)=>i+18).map(age=><option key={age} value={age}>{age}</option>)}</select></label><fieldset><legend><b>Choose a contact method to reach you:</b> {!staff&&<em>*</em>}</legend>{publicContactMethods.map(m=>{
  const selected=chosen.includes(m);
  const phoneError=isPhoneContactMethod(m)?(formError?.field==="contact_"+m?formError.message:null):null;
  const phoneErrorId=(staff?"staff-":"")+"phone-error-"+m.toLowerCase();
  const showGoogleMeetContact=m==="Google Meet"&&selected;
  const showZoomEmail=m==="Zoom"&&selected;
  const expandedRow=showZoomEmail?"zoom-contact-row":!staff&&showGoogleMeetContact?"google-meet-contact-row":undefined;
  return <div className={"contact-method-group"+(expandedRow?" contact-method-expanded":"")} key={m}><div className="method-row"><label><input type="radio" name="contact methods" value={m} checked={selected} aria-controls={expandedRow} onChange={()=>selectContactMethod(m)}/><span className="method-icon"><BrandIcon name={m}/></span><span className="contact-method-label">{m}:</span></label>{m==="Zoom"?<textarea className="google-meet-locked" disabled rows={1} value="Meeting Link will be provided by us" aria-label="Zoom meeting link"/>:m==="Google Meet"?<textarea className="google-meet-locked" disabled rows={1} value="Meeting link will be provided by us" aria-label="Google Meet meeting link"/>:isPhoneContactMethod(m)?(
    <div className="contact-phone-fields">
      <CountryCodePicker><select name={"country_"+m} aria-label={m+" country code"} required={!staff&&selected} defaultValue=""
        onChange={event=>{
          selectContactMethod(m);
          const number=(event.currentTarget.form?.elements.namedItem("contact_"+m) as HTMLInputElement|null)?.value||"";
          if(number.trim()&&!formatContactPhone(event.currentTarget.value,number))setFormError({field:"contact_"+m,message:PHONE_VALIDATION_ERROR});
          else clearFormError("contact_"+m);
        }}>
        <option value="" disabled>Country code</option>
        {["IN","SA","BH","AE","OM","QA","KW"].flatMap(region=>phoneCountries.filter(country=>country.region===region)).map(({region,code,name})=>(
          <option key={"preferred-"+region} value={region} style={{color:"#0057ff",backgroundColor:"#eaf3ff"}}>{region==="AE"?"UAE":name} (+{code})</option>
        ))}
        {phoneCountries.map(({region,code,name})=>(
          <option key={region} value={region}>{name} (+{code})</option>
        ))}
      </select></CountryCodePicker>
      <input type="tel" name={"contact_"+m} aria-label={m+" number"} aria-invalid={phoneError?true:undefined} aria-describedby={phoneError?phoneErrorId:undefined} required={!staff&&selected}
        autoComplete={"section-"+m.toLowerCase()+" tel-national"} placeholder="Phone number"
        onBlur={event=>{
          const number=event.currentTarget.value.trim();
          if(!number)return;
          const country=event.currentTarget.form?.elements.namedItem("country_"+m) as HTMLSelectElement|null;
          if(!country?.value)setFormError({field:"contact_"+m,message:`Please select the country code for your ${m} number.`});
          else if(!formatContactPhone(country.value,number))setFormError({field:"contact_"+m,message:PHONE_VALIDATION_ERROR});
        }}
        onChange={event=>{
          const number=event.currentTarget.value;
          const region=(event.currentTarget.form?.elements.namedItem("country_"+m) as HTMLSelectElement|null)?.value||"";
          if(number.trim())selectContactMethod(m);
          if(number.trim()&&!region)setFormError({field:"contact_"+m,message:`Please select the country code for your ${m} number.`});
          else if(!phoneError||formatContactPhone(region,number)||!number.trim())clearFormError("contact_"+m);
        }}/>
    </div>
  ):<input name={"contact_"+m} required={!staff&&selected} onChange={e=>{const hasText=e.currentTarget.value.trim().length>0;if(!staff){if(hasText){clearFormError("contact_"+m);selectContactMethod(m);}return;}if(hasText){clearFormError("contact_"+m);clearFormError("contact-method");}if(hasText)setStatus(current=>current===selectMethodMessage?"":current);setChosen(current=>hasText?(current.includes(m)?current:[...current,m]):current.filter(x=>x!==m))}} placeholder={m==="Other (please specify)"?"Please specify":`Enter your ${m} ${staff?"details":m==="Skype"?"id":"number"}`}/>}</div>{phoneError&&<p ref={phoneError===PHONE_VALIDATION_ERROR?revealPhoneError:undefined} id={phoneErrorId} className="contact-validation-message contact-phone-error" role="alert">{phoneError}</p>}{showZoomEmail&&<>
    <input type="hidden" name="contact_Zoom" value="Meeting Link will be provided by us"/>
    <div className="google-meet-contact-row" id="zoom-contact-row">
      <label htmlFor="zoom-contact" style={{color:"#0057ff"}}>Provide your WhatsApp (with country code) or email to share the link {!staff&&<em>*</em>}</label>
      <input id="zoom-contact" name="Zoom WhatsApp or email" required={!staff} placeholder="Enter your WhatsApp number or email"
        onChange={e=>{if(validGoogleMeetContact(e.currentTarget.value.trim()))clearFormError("zoom-contact");}}/>
    </div>
  </>}{showGoogleMeetContact&&<><input type="hidden" name="contact_Google Meet" value="Meeting link will be provided by us"/><div className="google-meet-contact-row" id={!staff?"google-meet-contact-row":undefined}><label htmlFor="google-meet-contact" style={{color:"#0057ff"}}>Provide your WhatsApp (with country code) or email to share the link {!staff&&<em>*</em>}</label><input id="google-meet-contact" name="Google Meet WhatsApp or email" required={!staff} onChange={e=>{const value=e.currentTarget.value.trim();if(staff?value:validGoogleMeetContact(value))clearFormError("google-meet-contact");}} placeholder="Enter your WhatsApp number or email"/></div></>}</div>;
})}</fieldset><div className="callback"><label className="callback-date" onClick={preventPickerLabelActivation}><b>Select a date: <em>*</em></b><small>If you need an appointment today itself, but no slots are available, please contact us on WhatsApp or Instagram</small><CallbackDatePicker value={callbackDate} onChange={value=>{if(value)clearFormError("date");setCallbackDate(value);setSlotNow(Date.now());setCallbackTime("");setStatus("")}}/><input type="hidden" name="callback date" value={formattedDate}/></label><label className="callback-time" onClick={preventPickerLabelActivation}><b>Select a time slot: <em>*</em></b><small className="callback-time-note">Time slots are in <span className="callback-indian-time">Indian time</span>.</small><TimeSlotPicker name="callback time (Indian Time)" value={callbackTime} formatLabel={contactSlotLabel} disabled={!callbackDate||slots.loading||!!slots.error} placeholder={callbackDate?"Select a time (Indian Time)":"Select a date first before selecting a time slot"} times={slots.times} available={slots.available} onFocus={()=>setSlotNow(Date.now())} onChange={time=>{if(time)clearFormError("time");setCallbackTime(time);setSlotNow(Date.now());setStatus("")}}/>{callbackDate&&<small className={"booking-inline-status"+(slots.error?" booking-message-error":"")} role="status">{slots.error||(slots.loading?"Checking available times…":"")}</small>}</label></div>{callbackDate&&<small className={"booking-availability-status"+(slots.error?" booking-message-error":"")} role="status">{slots.error||(slots.loading?"Checking available times…":"")}</small>}</fieldset>{staff&&!dailyBlocked&&<p className="contact-optional-intro"><strong>Feel free to share any optional details below that may be relevant to your situation. You can also skip this section and submit the form.</strong></p>}{formError&&!publicContactMethods.some(method=>isPhoneContactMethod(method)&&formError.field==="contact_"+method)&&<p className="contact-validation-message" role="alert">{formError.message}</p>}{reservedEmailWarning(status)&&<p className="form-status slot-unavailable-error reserved-email-warning" role="status">{formatBookingStatus(status)}</p>}<button className={"button submit mandatory-submit"+(dailyBlocked&&!isSending?" contact-submit-complete":"")} type="submit" disabled={isSending||!!recovery.pending||(dailyBlocked&&repeatAttempted)||voiceBusy} aria-busy={isSending} onClick={event=>{if(sendingRef.current){event.preventDefault();return;}if(submittedToday()){event.preventDefault();lockRepeatAttempt();}}}>{isSending?"Submitting…":dailyBlocked?(repeatAttempted?"Already Submitted Today":"Submitted"):"Submit Form"}{!dailyBlocked&&<ArrowRight/>}</button>{acknowledgement&&<ContactAcknowledgement details={acknowledgement} showContactName/>}{staff&&acknowledgement&&<button type="button" className="pdf-button free-clear-booking" disabled={isSending||!!recovery.pending} onClick={()=>{clearAcknowledgement("free");setAcknowledgement(null);setStatus("");setFormError(null);acknowledgementExpiryRef.current=0;}}>Clear acknowledgement</button>}{!acknowledgement&&<p className="privacy"><LockKeyhole/> Your information is confidential and will only be used to contact you.</p>}{status&&!reservedEmailWarning(status)&&status!==dailyMessage&&status!=="Please select an available callback date."&&status!==selectMethodMessage&&<p className={"form-status"+(isSending?" submission-pending":"")+(isBookingIssue(status)?" slot-unavailable-error":"")+(reservedEmailWarning(status)?" reserved-email-warning":"")} role="status">{formatBookingStatus(status)}</p>}{staff&&!dailyBlocked&&<section className="contact-optional-fields" aria-labelledby="contact-optional-heading"><h2 id="contact-optional-heading" className="contact-section-heading">OPTIONAL DETAILS</h2><label className="support-dropdown"><b>Please select your counselling topic:</b><select disabled={isSending||dailyBlocked} name="support requested" value={selectedSupport[0]||""} onChange={e=>{e.currentTarget.setCustomValidity("");if(e.currentTarget.value)clearFormError("optional");setSelectedSupport(e.currentTarget.value?[e.currentTarget.value]:[])}}><option value="" disabled>Select your topic</option>{support.map(topic=>{const label=topic==="Other (please specify)"?"Other (Please specify in the Additional Information section below)":topic;return <option key={topic} value={label}>{label}</option>})}</select></label><label className="additional"><b>Additional Information:</b><textarea disabled={isSending||dailyBlocked} name="additional information" value={info} onChange={e=>{const n=e.target.value;if((n.trim()?n.trim().split(/\s+/).length:0)<=1000){setInfo(n);if(n.trim())clearFormError("optional");}}} placeholder="Please share any additional information that you feel would be helpful..."/><output>{words} / 1000 words</output></label><VoiceRecorder disabled={isSending||dailyBlocked} onChange={file=>{setVoiceFile(file);if(file)clearFormError("optional");}} onBusyChange={busy=>{setVoiceBusy(busy);if(!busy)clearFormError("recording");}} resetKey={voiceReset}/><p className="privacy"><LockKeyhole/> Your information is confidential and will only be used to support {staff?"you":"your case"}.</p></section>}</form></div><aside className="contact-aside"><div className="story-panel"><img className="story-small" src="/assets/contact-your-story-matters.png" alt="Your Story Matters"/></div><h2>Other Ways to Reach Jasseela</h2><a href="tel:+919895296274"><BrandIcon name="WhatsApp"/><span><b>+91 989 529 6274</b><small>Text or recorded voice only</small></span></a>{<a href="https://www.instagram.com/jesscounselling/" aria-label="Instagram @jesscounselling">
  <img className="instagram-icon" src="/assets/instagram.svg" alt=""/>
  @jesscounselling
</a>}<a href="mailto:jess@jesscounselling.online"><Mail/>jess@jesscounselling.online</a><div><LockKeyhole/><span><b>Confidential</b>Your privacy is always respected</span></div><div><Heart/><span><b>Non-Judgmental</b>A safe and supportive space</span></div><div><Leaf/><span><b>Compassionate Support</b>Here to listen and help you move forward</span></div><blockquote><mark>“People start to heal</mark><br/><mark>the moment they feel heard.”</mark></blockquote></aside></section></Shell>}
function AppointmentDatePicker({value,onChange,appointmentType="",disabled=false}:{value:string;onChange:(value:string)=>void;appointmentType?:string;disabled?:boolean}){
  const calendar=useBookingCalendarPicker("appointment",appointmentType);
  const {open,view,close,toggle,moveMonth}=calendar;
  const wrapRef=useRef<HTMLDivElement>(null);
  usePickerDismissal(wrapRef,open,close);
  const display=value?new Intl.DateTimeFormat("en-GB",{day:"numeric",month:"short",year:"numeric"}).format(new Date(value+"T00:00:00")):"Select Date";
  const year=view.getFullYear(),month=view.getMonth(),firstOffset=(new Date(year,month,1).getDay()+6)%7,count=new Date(year,month+1,0).getDate();
  const cells=[...Array(firstOffset).fill(null),...Array.from({length:count},(_,i)=>i+1)];
  const iso=(day:number)=>year+"-"+String(month+1).padStart(2,"0")+"-"+String(day).padStart(2,"0");
  return <div className="date-wrap" ref={wrapRef}><button className="date-field" type="button" aria-expanded={open&&!disabled} disabled={disabled} onClick={toggle}><CalendarDays/><span className="date-display">{display}</span></button>{open&&!disabled&&<div className="calendar-popover"><div className="calendar-head"><button type="button" aria-label="Previous month" onClick={()=>moveMonth(-1)}>‹</button><b>{new Intl.DateTimeFormat("en-GB",{month:"long",year:"numeric"}).format(view)}</b><button type="button" aria-label="Next month" onClick={()=>moveMonth(1)}>›</button></div><div className="calendar-grid">{["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(d=><span className="weekday" key={d}>{d}</span>)}{cells.map((day,i)=>day===null?<span className="calendar-empty" key={"e"+i}/>:<button type="button" key={day} className={iso(day)===value?"selected":""} disabled={!calendar.available(iso(day))} onClick={event=>{if(window.matchMedia("(max-width: 600px)").matches){event.preventDefault();event.stopPropagation()}onChange(iso(day));close()}}>{day}</button>)}</div>{calendar.message&&<small role="status" className={isBookingIssue(calendar.message)?"booking-message-error":calendar.message==="Checking available dates…"?"calendar-availability-pending":undefined}>{calendar.message}</small>}</div>}</div>
}



export function AppointmentPage(){return <AppointmentForm/>}
export function AptPage(){return <AppointmentForm staff/>}
function AppointmentForm({staff=false}:{staff?:boolean}){
  const acknowledgementBox=useRef<HTMLDivElement|null>(null);
  const acknowledgementExpiryRef=useRef(0);
  const[chosen,setChosen]=useState<string[]>([]),[appointmentDate,setAppointmentDate]=useState(""),[status,setStatus]=useState(""),[confirmation,setConfirmation]=useState<Record<string,string>|null>(null),[pdfUrl,setPdfUrl]=useState("");
  useEffect(()=>{const saved=readAcknowledgement(staff?"apt":"appointment");if(!saved)return;acknowledgementExpiryRef.current=saved.expiresAt;setConfirmation(saved.data);setStatus(saved.message);(document.getElementById("appointment-form") as HTMLFormElement|null)?.reset();let url="";try{url=URL.createObjectURL(createAppointmentPdfBlob(saved.data));setPdfUrl(url)}catch{setStatus(saved.message+" Your appointment is reserved, but the PDF could not be generated. Please contact us directly for confirmation.")}return()=>{if(url)URL.revokeObjectURL(url)}},[]);
  const[appointmentType,setAppointmentType]=useState("New Appointment (1 hour session)");
  const[appointmentTime,setAppointmentTime]=useState(''),[isSending,setIsSending]=useState(false);const sendingRef=useRef(false),requestRef=useRef({slot:'',key:''});const slots=useBookingSlots('appointment',appointmentDate,appointmentType);
  const[dailyBlocked,setDailyBlocked]=useState(false),[repeatAttempted,setRepeatAttempted]=useState(false);const repeatAttemptDayRef=useRef("");const repeatStorageKey="jess-counselling:appointment:repeat-attempt-day";const dailyGuardRef=useRef<ReturnType<typeof createDailySubmissionGuard>|null>(null);
  const[optionalTopic,setOptionalTopic]=useState(""),[optionalInfo,setOptionalInfo]=useState("");
  const[voiceFile,setVoiceFile]=useState<File|null>(null),[voiceBusy,setVoiceBusy]=useState(false),[voiceReset,setVoiceReset]=useState(0);
  const[contactError,setContactError]=useState("");
  const selectMethodMessage=staff?"Please select at least one contact method.":"Please select a contact method.";
  const zoomRequiredMessage="Please provide your WhatsApp number with country code or email for Zoom.";
  const googleMeetRequiredMessage="Please provide your WhatsApp number or email for Google Meet.";
  const missingDetailsMessage=(method:string)=>"Please enter your "+method+" contact details.";
  const missingCountryCode=(method:string)=>`Please select the country code for your ${method} number.`;
  const missingPhoneNumber=(method:string)=>`Please enter your ${method} phone number.`;
  const inlinePhoneError=contactError===PHONE_VALIDATION_ERROR||chosen.some(method=>isPhoneContactMethod(method)&&contactError===missingCountryCode(method));
  const appointmentFormRef=useRef<HTMLFormElement>(null);
  const [optionsShown,setOptionsShown]=useState(false);
  const incompleteAttempt=useRef<FormData|null>(null);
  const caseIdInput=useRef<HTMLInputElement>(null);
  const caseCheckVersion=useRef(0);
  const [caseIdMessage,setCaseIdMessage]=useState("");
  const [checkingCaseId,setCheckingCaseId]=useState(false);
  const [verifiedCaseId,setVerifiedCaseId]=useState("");
  const needsCaseId=!staff&&requiresFollowUpCase(appointmentType);
  const caseIdBlocked=needsCaseId&&(!verifiedCaseId||checkingCaseId);

  function resetCaseCheck(){
    caseCheckVersion.current++;
    setCheckingCaseId(false);
    setVerifiedCaseId("");
    setCaseIdMessage("");
  }

  function chooseAppointmentType(type:string){
    if(!requiresFollowUpCase(type))resetCaseCheck();
    setAppointmentType(type);
    setAppointmentTime("");
    setStatus("");
  }

  async function verifyCaseId(){
    const caseId=caseIdInput.current?.value.trim()||"";
    if(caseId&&caseId===verifiedCaseId)return;
    const version=++caseCheckVersion.current;
    setVerifiedCaseId("");
    if(!caseId){
      setCaseIdMessage(FOLLOW_UP_CASE_REQUIRED);
      return;
    }
    setCaseIdMessage("");
    setCheckingCaseId(true);
    try{
      const response=await fetch("/api/appointment/case-id",{
        method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({caseId})
      });
      if(!response.ok)throw new Error("Case ID check failed");
      const result=await response.json();
      if(version!==caseCheckVersion.current)return;
      if(result.valid===true)setVerifiedCaseId(caseId);
      else setCaseIdMessage(FOLLOW_UP_CASE_INVALID);
    }catch{
      if(version===caseCheckVersion.current)setCaseIdMessage("We could not verify your Case ID right now. Please try again or contact us directly.");
    }finally{
      if(version===caseCheckVersion.current)setCheckingCaseId(false);
    }
  }

  function validateAppointmentContact(f:FormData,method:string){
      if(isPhoneContactMethod(method)){
        const numberField="contact_"+method;
        const region=String(f.get("country_"+method)||"");
        if(!region){return missingCountryCode(method);}
        const number=String(f.get(numberField)||"").trim();
        if(!number){return missingPhoneNumber(method);}
        const phone=formatContactPhone(region,number);
        if(!phone){return PHONE_VALIDATION_ERROR;}
        f.set(numberField,phone);
      }
      for(const phoneMethod of methods.filter(isPhoneContactMethod)){
        f.delete("country_"+phoneMethod);
        if(phoneMethod!==method)f.delete("contact_"+phoneMethod);
      }
      if(method==="Zoom"){
        const contact=String(f.get("Zoom WhatsApp or email")||"").trim();
        if(!validGoogleMeetContact(contact))return zoomRequiredMessage;
        f.set("Zoom WhatsApp or email",contact);
        return "";
      }
      const googleMeet=method==="Google Meet";
      const details=String(f.get(googleMeet?"Google Meet WhatsApp or email":"contact_"+method)||"").trim();
      if(!details){return googleMeet?googleMeetRequiredMessage:missingDetailsMessage(method);}
      if(googleMeet&&!validGoogleMeetContact(details)){
        return "Please enter a WhatsApp number or an email address with an @ sign for Google Meet.";
      }
    return "";
  }
  function validateAppointmentDetails(details:FormData){
    if(!String(details.get("name")||"").trim())return "Please enter your name.";
    const age=Number(details.get("age"));
    if(!Number.isInteger(age)||age<18||age>75)return "Please select your age.";
    if(!chosen.length)return selectMethodMessage;
    return validateAppointmentContact(details,chosen[0]);
  }

  function viewAppointmentOptions(){
    const form=appointmentFormRef.current;
    if(!form||(!staff&&dailyGuard().blocked())||incompleteAttempt.current)return;
    const details=new FormData(form);
    const error=validateAppointmentDetails(details);
    setContactError(error);
    if(error)return;
    const method=chosen[0];
    const snapshot=new FormData();
    snapshot.set("attempt id",crypto.randomUUID());
    snapshot.set("name",String(details.get("name")||"").trim());
    snapshot.set("age",String(details.get("age")||""));
    snapshot.set("booking id",String(details.get("booking id")||"").trim());
    snapshot.set("contact method",method);
    const field=method==="Zoom"?"Zoom WhatsApp or email":method==="Google Meet"?"Google Meet WhatsApp or email":"contact_"+method;
    snapshot.set("contact details",String(details.get(field)||"").trim());
    incompleteAttempt.current=snapshot;
    setOptionsShown(true);
  }
  useEffect(()=>{
    if(staff||!optionsShown)return;
    const form=appointmentFormRef.current;
    if(!form)return;
    const inactivityLimit=30*60*1000;
    const endpoint="/api/appointment/incomplete";
    const activityEvents=["pointerdown","keydown","input","change"];
    let deadline=Date.now()+inactivityLimit;
    let timer=0;
    let reporting=false;

    function schedule(delay:number){
      window.clearTimeout(timer);
      timer=window.setTimeout(checkInactivity,delay);
    }
    function recordActivity(){
      if(!incompleteAttempt.current)return;
      deadline=Date.now()+inactivityLimit;
      schedule(inactivityLimit);
    }
    function checkInactivity(){
      const snapshot=incompleteAttempt.current;
      if(!snapshot||reporting)return;
      const remaining=deadline-Date.now();
      if(remaining>0){schedule(remaining);return;}
      if(sendingRef.current||recovery.hasPending()){schedule(1000);return;}
      reporting=true;
      void fetch(endpoint,{method:"POST",body:snapshot,keepalive:true})
        .then(response=>{
          if(response.ok&&incompleteAttempt.current===snapshot)incompleteAttempt.current=null;
        })
        .catch(()=>{})
        .finally(()=>{
          reporting=false;
          if(incompleteAttempt.current===snapshot)schedule(Math.max(60000,deadline-Date.now()));
        });
    }
    function reportAbandonedAttempt(event:PageTransitionEvent){
      const snapshot=incompleteAttempt.current;
      if(event.persisted||!snapshot||sendingRef.current||recovery.hasPending())return;
      if(navigator.sendBeacon?.(endpoint,snapshot))return;
      void fetch(endpoint,{method:"POST",body:snapshot,keepalive:true}).catch(()=>{});
    }
    recordActivity();
    for(const event of activityEvents)form.addEventListener(event,recordActivity);
    document.addEventListener("visibilitychange",checkInactivity);
    window.addEventListener("pageshow",checkInactivity);
    window.addEventListener("pagehide",reportAbandonedAttempt);
    return ()=>{
      window.clearTimeout(timer);
      for(const event of activityEvents)form.removeEventListener(event,recordActivity);
      document.removeEventListener("visibilitychange",checkInactivity);
      window.removeEventListener("pageshow",checkInactivity);
      window.removeEventListener("pagehide",reportAbandonedAttempt);
    };
  },[staff,optionsShown]);

  function selectContactMethod(method:string){
    if(!chosen.includes(method))setContactError("");
    setChosen([method]);
    setStatus(current=>current===selectMethodMessage?"":current);
  }
  const optionalWords=optionalInfo.trim()?optionalInfo.trim().split(/\s+/).length:0;
  const dailyMessage='You have already submitted an appointment from this browser today. Please try again tomorrow, or contact us directly.';
  function dailyGuard(){if(!dailyGuardRef.current){let storage:Storage|null=null;try{storage=window.localStorage;}catch{}dailyGuardRef.current=createDailySubmissionGuard('appointment',storage);}return dailyGuardRef.current;}
  function lockAppointmentRepeat(){repeatAttemptDayRef.current=indianSubmissionDay();try{localStorage.setItem(repeatStorageKey,repeatAttemptDayRef.current)}catch{}setDailyBlocked(true);setRepeatAttempted(true)}
  useEffect(()=>{if(staff)return;const refresh=()=>{const blocked=dailyGuard().blocked();setDailyBlocked(blocked);let repeatDay=repeatAttemptDayRef.current;try{repeatDay=localStorage.getItem(repeatStorageKey)||repeatDay}catch{}setRepeatAttempted(blocked&&repeatDay===indianSubmissionDay());};refresh();window.addEventListener('storage',refresh);window.addEventListener('focus',refresh);const timer=window.setInterval(refresh,30000);return()=>{window.removeEventListener('storage',refresh);window.removeEventListener('focus',refresh);window.clearInterval(timer);};},[]);

  useEffect(()=>{if(!sendingRef.current&&!recovery.hasPending()&&appointmentTime&&!slots.loading&&!slots.available(appointmentTime)){setAppointmentTime('');setStatus(current=>current||slots.error||'That time has just become unavailable. Please select another slot.');}},[appointmentTime,slots]);
  useEffect(()=>{if(staff)return;const refresh=()=>{if(!sendingRef.current&&acknowledgementExpiryRef.current&&Date.now()>=acknowledgementExpiryRef.current){acknowledgementExpiryRef.current=0;setConfirmation(null);setStatus('');setPdfUrl(current=>{if(current)URL.revokeObjectURL(current);return '';});readAcknowledgement('appointment');}};const visible=()=>{if(document.visibilityState==='visible')refresh();};const timer=window.setInterval(refresh,1000);window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',visible);return()=>{window.clearInterval(timer);window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',visible);};},[]);
  const formattedDate=useMemo(()=>appointmentDate?new Intl.DateTimeFormat("en-GB",{day:"numeric",month:"short",year:"numeric"}).format(new Date(appointmentDate+"T00:00:00")):"",[appointmentDate]);
  function finishAppointment(f:FormData,j:BookingReply,submittedAt:number,form?:HTMLFormElement){
      incompleteAttempt.current=null;
      resetCaseCheck();
      setOptionsShown(false);
      if(staff)requestRef.current={slot:"",key:""};
      if(!staff){dailyGuard().markSuccessful(submittedAt);setDailyBlocked(dailyGuard().blocked());}
      const saved:Record<string,string>={};f.forEach((value,key)=>{if(typeof value==="string"&&!["support requested","additional information","staff booking passcode"].includes(key))saved[key]=value;});if(!String(saved["booking id"]||"").trim()&&j.bookingReference)saved["booking id"]=j.bookingReference;setConfirmation(staff||acknowledgementExpiry(submittedAt)>Date.now()?saved:null);setStatus(j.warning||(staff||acknowledgementExpiry(submittedAt)>Date.now()?'':`Your original booking was saved${j.bookingReference?'. Case ID: '+j.bookingReference:''}. Please contact Jess Counselling if you need confirmation.`));acknowledgementExpiryRef.current=saveAcknowledgement(staff?"apt":"appointment",saved,j.warning||"",undefined,submittedAt);
      (form||(typeof document!=="undefined"?document.getElementById("appointment-form") as HTMLFormElement:null))?.reset();setOptionalTopic("");setOptionalInfo("");setVoiceFile(null);setVoiceReset(value=>value+1);setContactError("");setChosen([]);setAppointmentDate('');setAppointmentTime('');setAppointmentType("New Appointment (1 hour session)");
      try{if(pdfUrl)URL.revokeObjectURL(pdfUrl);setPdfUrl(URL.createObjectURL(createAppointmentPdfBlob(saved)));}catch{setStatus((j.warning?j.warning+' ':'')+'Your appointment is reserved, but the PDF could not be generated. Please contact us directly for confirmation.');}
  }
  const recovery=useBookingRecovery(staff?"apt":"appointment",finishAppointment,setStatus,busy=>{sendingRef.current=busy;setIsSending(busy);});
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();const form=e.currentTarget;if(sendingRef.current)return;if(recovery.hasPending()){await recovery.recover();return;}if(!staff&&dailyGuard().blocked()){lockAppointmentRepeat();return;}
    if(!staff&&!optionsShown)return;
    if(voiceBusy){setStatus("Please stop the voice recording before submitting the form.");return;}
    const f=new FormData(form);
    if(needsCaseId&&(caseIdBlocked||String(f.get("booking id")||"").trim()!==verifiedCaseId)){
      if(!checkingCaseId&&!caseIdMessage)void verifyCaseId();
      caseIdInput.current?.focus();
      return;
    }
    if(!staff){
      const error=validateAppointmentDetails(f);
      setContactError(error);
      if(error){setStatus("");return;}
    }
    if(staff){
  for(const method of publicContactMethods.filter(isPhoneContactMethod)){
    const key="contact_"+method;
    const region=String(f.get("country_"+method)||"");
    const number=String(f.get(key)||"").trim();
    if(chosen.includes(method)&&number){
      const phone=formatContactPhone(region,number);
      if(!phone){setContactError(region?PHONE_VALIDATION_ERROR:missingCountryCode(method));setStatus("");return;}
      f.set(key,phone);
    }
    f.delete("country_"+method);
    if(!chosen.includes(method))f.delete(key);
  }
}
    if(!appointmentDate){setStatus("Please select an appointment date.");return;}
    if(staff&&!String(f.get("name")||"").trim()){setStatus("Please enter your name.");return;}
    if(!appointmentTime){setStatus("Please select an appointment time.");return;}
    if(!slots.available(appointmentTime)){setStatus(slots.error||"Please choose an available time at least two hours from now (Indian time).");void slots.refresh();return;}const slotKey=appointmentDate+appointmentTime+appointmentType;if(requestRef.current.slot!==slotKey)requestRef.current={slot:slotKey,key:crypto.randomUUID()};sendingRef.current=true;setIsSending(true);setStatus("Submitting…");
    f.set("contact methods",chosen.join(", "));f.set("booking source",staff?"apt":"appointment");f.set("appointment type",appointmentType);if(staff)f.set("staff booking passcode",STAFF_BOOKING_PASSCODE);if(voiceFile)f.set("voice recording",voiceFile);
    async function send(){
      if(!staff&&dailyGuard().blocked()){lockAppointmentRepeat();return;}
      const {response:r,data:j,submittedAt}=await recovery.submit("/api/appointment",f,requestRef.current.key);
      if(!r.ok){
        if(r.status===422&&requiresFollowUpCase(appointmentType)){
          resetCaseCheck();
          setAppointmentTime("");
          setStatus("");
          setCaseIdMessage(j.error||FOLLOW_UP_CASE_INVALID);
          caseIdInput.current?.focus();
          return;
        }
        if(r.status===409){setAppointmentTime('');requestRef.current={slot:'',key:''};}
        throw new Error(j.error||SUBMISSION_ERROR);
      }
      finishAppointment(f,j,submittedAt,form);recovery.complete();
    }
    try{if(!staff&&navigator.locks){await navigator.locks.request('jess-counselling:appointment:submit',{ifAvailable:true},async lock=>{if(!lock){setStatus('An Appointment form submission is already being processed in another tab. Please wait.');return;}await send();});}else{await send();}}
    catch(x){setStatus(x instanceof Error?x.message:SUBMISSION_ERROR)}
    finally{sendingRef.current=false;setIsSending(false);void slots.refresh();}
  }
  function clearStaffBooking(){resetCaseCheck();setAppointmentType("New Appointment (1 hour session)");(document.getElementById("appointment-form") as HTMLFormElement|null)?.reset();setChosen([]);setAppointmentDate("");setAppointmentTime("");setConfirmation(null);setStatus("");if(pdfUrl)URL.revokeObjectURL(pdfUrl);setPdfUrl("");requestRef.current={slot:"",key:""};try{localStorage.removeItem("jess-counselling:apt:acknowledgement")}catch{}}
  const showBookingFieldError=!staff&&(
    status==="Please select an appointment date."||
    status==="Please select an appointment time."||
    status===selectMethodMessage
  );
  return <Shell page="appointment"><section className="contact-layout appointment-layout"><div className="contact-main appointment-main"><p className="eyebrow">APPOINTMENT BOOKING</p><h1 className="appointment-session-heading">Book a Counselling <span className="appointment-session-ending">Session <span className="appointment-session-label">Online Session</span></span></h1>{<p className="appointment-consult-offer"><Clock3 aria-hidden="true"/><span>Not sure about booking a paid session and want to talk first? <strong>Click <a href="/free-consult" style={staff?undefined:{fontSize:"calc(1em + 1pt)"}}>here</a> to book a free 15-minute consultation.</strong> Otherwise, proceed with booking a paid session below.</span></p>}<form id="appointment-form" data-form-page={staff?"apt":"appointment"} ref={appointmentFormRef} noValidate onBlur={staff?undefined:event=>{
    if(contactError&&!inlinePhoneError&&validateAppointmentDetails(new FormData(event.currentTarget))!==contactError){
      setContactError("");
    }
  }} onSubmit={submit}><label><b>Your Name: <em>*</em></b><input name="name" required placeholder="Enter your name"/></label><label className="appointment-age"><b>Your age: {!staff&&<em>*</em>}</b><select name="age" required={!staff} defaultValue=""><option value="" disabled>Select your age</option>{Array.from({length:58},(_,i)=>i+18).map(age=><option key={age} value={age}>{age}</option>)}</select></label><fieldset><legend><b>Contact method for counselling:</b> {!staff&&<em>*</em>}</legend>{publicContactMethods.map(m=>{
    const selected=chosen.includes(m);
  const phoneError=isPhoneContactMethod(m)?(selected&&inlinePhoneError?contactError:null):null;
  const phoneErrorId=(staff?"staff-":"")+"phone-error-"+m.toLowerCase();
    const showGoogleMeetContact=m==="Google Meet"&&selected;
    const showZoomContact=m==="Zoom"&&selected;
    const expandedRow=showZoomContact?"appointment-zoom-contact-row":!staff&&showGoogleMeetContact?"appointment-google-meet-contact-row":undefined;
    return <div className={"contact-method-group"+(expandedRow?" contact-method-expanded":"")} key={m}><div className="method-row"><label><input type="radio" name="contact methods" value={m} checked={selected} aria-controls={expandedRow} onChange={()=>selectContactMethod(m)}/><span className="method-icon"><BrandIcon name={m}/></span><span className="contact-method-label">{m}:</span></label>{m==="Zoom"?<textarea className="google-meet-locked" disabled rows={1} value="Meeting Link will be provided by us" aria-label="Zoom meeting link"/>:m==="Google Meet"?<textarea className="google-meet-locked" disabled rows={1} value="Meeting link will be provided by us" aria-label="Google Meet meeting link"/>:isPhoneContactMethod(m)?(
      <div className="contact-phone-fields">
        <CountryCodePicker><select name={"country_"+m} aria-label={m+" country code"} required={!staff&&selected} defaultValue=""
          onInvalid={event=>{event.preventDefault();setContactError(missingCountryCode(m));}}
          onChange={event=>{
            selectContactMethod(m);
            const number=(event.currentTarget.form?.elements.namedItem("contact_"+m) as HTMLInputElement|null)?.value||"";
            setContactError(number.trim()&&!formatContactPhone(event.currentTarget.value,number)?PHONE_VALIDATION_ERROR:"");
          }}>
          <option value="" disabled>Country code</option>
          {["IN","SA","BH","AE","OM","QA","KW"].flatMap(region=>phoneCountries.filter(country=>country.region===region)).map(({region,code,name})=>(
            <option key={"preferred-"+region} value={region} style={{color:"#0057ff",backgroundColor:"#eaf3ff"}}>{region==="AE"?"UAE":name} (+{code})</option>
          ))}
          {phoneCountries.map(({region,code,name})=>(
            <option key={region} value={region}>{name} (+{code})</option>
          ))}
        </select></CountryCodePicker>
        <input type="tel" name={"contact_"+m} aria-label={m+" number"} aria-invalid={phoneError?true:undefined} aria-describedby={phoneError?phoneErrorId:undefined} required={!staff&&selected}
          autoComplete={"section-"+m.toLowerCase()+" tel-national"} placeholder="Phone number"
          onBlur={event=>{
            const number=event.currentTarget.value.trim();
            if(!number)return;
            const country=event.currentTarget.form?.elements.namedItem("country_"+m) as HTMLSelectElement|null;
            if(!country?.value)setContactError(missingCountryCode(m));
            else if(!formatContactPhone(country.value,number))setContactError(PHONE_VALIDATION_ERROR);
          }}
          onInvalid={event=>{
            event.preventDefault();
            const country=event.currentTarget.form?.elements.namedItem("country_"+m) as HTMLSelectElement|null;
            setContactError(country?.value?missingPhoneNumber(m):missingCountryCode(m));
          }}
          onChange={event=>{
            const number=event.currentTarget.value;
            const region=(event.currentTarget.form?.elements.namedItem("country_"+m) as HTMLSelectElement|null)?.value||"";
            if(number.trim())selectContactMethod(m);
            if(number.trim()&&!region)setContactError(missingCountryCode(m));
            else if(!phoneError||formatContactPhone(region,number)||!number.trim())setContactError("");
          }}/>
      </div>
    ):<input name={"contact_"+m} required={!staff&&selected} onInvalid={staff?undefined:e=>{e.preventDefault();setContactError(missingDetailsMessage(m));}} onChange={e=>{const hasText=e.currentTarget.value.trim().length>0;if(!staff){if(hasText){selectContactMethod(m);setContactError("");}return;}setChosen(current=>hasText?(current.includes(m)?current:[...current,m]):current.filter(x=>x!==m))}} placeholder={m==="Other (please specify)"?"Please specify":`Enter your ${m} ${staff?"details":m==="Skype"?"id":"number"}`}/>}</div>{phoneError&&<p ref={phoneError===PHONE_VALIDATION_ERROR?revealPhoneError:undefined} id={phoneErrorId} className="contact-validation-message contact-phone-error" role="alert">{phoneError}</p>}{showZoomContact&&<>
      <input type="hidden" name="contact_Zoom" value="Meeting Link will be provided by us"/>
      <div className="google-meet-contact-row" id="appointment-zoom-contact-row">
        <label htmlFor="appointment-zoom-contact" style={{color:"#0057ff"}}>Provide your WhatsApp (with country code) or email to share the link {!staff&&<em>*</em>}</label>
        <input id="appointment-zoom-contact" name="Zoom WhatsApp or email" required={!staff} placeholder="Enter your WhatsApp number or email"
          onChange={event=>{if(validGoogleMeetContact(event.currentTarget.value.trim()))setContactError("");}}/>
      </div>
    </>}{showGoogleMeetContact&&<><input type="hidden" name="contact_Google Meet" value="Meeting link will be provided by us"/><div className="google-meet-contact-row" id={!staff?"appointment-google-meet-contact-row":undefined}><label htmlFor="appointment-google-meet-contact" style={{color:"#0057ff"}}>Provide your WhatsApp (with country code) or email to share the link {!staff&&<em>*</em>}</label><input id="appointment-google-meet-contact" name="Google Meet WhatsApp or email" required={!staff} onInvalid={staff?undefined:e=>{e.preventDefault();setContactError(googleMeetRequiredMessage);}} onChange={staff?undefined:e=>{if(validGoogleMeetContact(e.currentTarget.value.trim()))setContactError("");}} placeholder="Enter your WhatsApp number or email"/></div></>}</div>;
  })}</fieldset>{!confirmation&&!dailyBlocked&&<>
    {recovery.pending&&<>
      {!optionsShown&&<p className="form-status" role="status">{formatBookingStatus(status)}</p>}
      {!isSending&&<button type="button" className="button submit" onClick={()=>void recovery.recover()}>Check booking status</button>}
    </>}
    {!staff&&!optionsShown&&<>
      {contactError&&!inlinePhoneError&&<p className="contact-validation-message" role="alert">{contactError}</p>}
      <button type="button" className="button submit appointment-options-button" onClick={viewAppointmentOptions}>View Appointment Options</button>
    </>}
  </>}{(staff||optionsShown||!!confirmation||dailyBlocked)&&<><fieldset className="appointment-type-field" aria-label={staff?undefined:"Appointment Type"} disabled={isSending||(!staff&&dailyBlocked)}><table className="appointment-type-table"><thead><tr><th scope="col">Appointment Type</th><th scope="col">Fee</th></tr></thead><tbody>{["New Appointment (1 hour session)","Follow-up (1 hour session)","Follow-up (30 min session)"].map((type,index)=><tr key={type}><td><label><input type="radio" name="appointment type" value={type} checked={appointmentType===type} onChange={()=>chooseAppointmentType(type)}/><span className="appointment-type-name">{type.slice(0,type.indexOf(" ("))}{" "}<span className="appointment-type-detail">{type.slice(type.indexOf(" (")+1)}</span></span></label></td><td className="appointment-type-fee">{["₹990","₹750","₹450","Free"][index]}</td></tr>)}</tbody></table></fieldset>{needsCaseId&&<div className="appointment-case-box">
      <small id="appointment-case-id-instructions">To select follow-up sessions, you need a Case ID from a previous counselling session. If you do not remember your Case ID, please contact us directly. <span style={{color:"#0055cc"}}>If this is your first session, select <strong>New Appointment</strong> above.</span></small>
      <div className="appointment-case-controls">
        <input ref={caseIdInput} name="booking id" required maxLength={100} placeholder="Enter your Case ID" aria-label="Case ID"
          aria-invalid={!!caseIdMessage} aria-describedby={caseIdMessage||checkingCaseId?"appointment-case-id-instructions appointment-case-id-status":"appointment-case-id-instructions"}
          onChange={()=>{resetCaseCheck();setAppointmentTime("");}}
          onKeyDown={event=>{
            if(event.key==="Enter"){
              event.preventDefault();
              if(!checkingCaseId)void verifyCaseId();
            }
          }}/>
        <button type="button" className="button appointment-case-proceed" disabled={checkingCaseId||!!verifiedCaseId||isSending} onClick={verifyCaseId}>
          {checkingCaseId?"Checking…":verifiedCaseId?"Case ID verified":"Proceed"}
        </button>
      </div>
      {(caseIdMessage||checkingCaseId)&&<small id="appointment-case-id-status" className={caseIdMessage?"contact-validation-message":undefined} role={caseIdMessage?"alert":"status"}>{caseIdMessage||"Checking Case ID…"}</small>}
    </div>}{staff&&<label className="appointment-booking-id"><b>Case ID</b><input name="booking id" maxLength={100} placeholder="Enter a Case ID, if available"/></label>}<div className="callback appointment-callback"><label onClick={preventPickerLabelActivation}><b>Appointment Date: <em>*</em></b><small>If you need an appointment today itself, but no slots are available, please contact us on WhatsApp or Instagram</small><AppointmentDatePicker appointmentType={appointmentType} disabled={caseIdBlocked} value={appointmentDate} onChange={value=>{setAppointmentDate(value);setAppointmentTime("");setStatus("")}}/><input type="hidden" name="appointment date" value={formattedDate}/></label><label onClick={preventPickerLabelActivation}><b>Appointment Time <span style={{fontWeight:400,fontSize:"80%"}}>(<mark className="appointment-indian-time">Indian time</mark>)</span>: <em>*</em></b><small>Select your preferred time slot</small><TimeSlotPicker name="appointment time (Indian Time)" value={appointmentTime} formatLabel={time=>appointmentSlotLabel(time,appointmentType)} disabled={caseIdBlocked||!appointmentDate||slots.loading||!!slots.error} placeholder={appointmentDate?"Select a time (Indian time)":"Select a date first before selecting a time slot"} times={slots.times} available={slots.available} onChange={value=>{
    setAppointmentTime(value);
    if(value&&slots.available(value)){
      setStatus(current=>current==="Please select an appointment time."||
        /time.*unavailable|time slot has just been booked|available time slot|available time at least/i.test(current)?"":current);
    }
  }}/>{appointmentDate&&<small className={"booking-inline-status"+(slots.error?" booking-message-error":"")} role="status">{slots.error||(slots.loading?"Checking available times…":"")}</small>}</label></div>{appointmentDate&&<small className={"booking-availability-status"+(slots.error?" booking-message-error":"")} role="status">{slots.error||(slots.loading?"Checking available times…":"")}</small>}<p className="appointment-change-note">You can contact us by email or WhatsApp to change or cancel a booked appointment.</p>{(staff||!confirmation)&&!dailyBlocked&&<p className="contact-optional-intro"><strong>Feel free to share any optional details below that may be relevant to your situation. You can also skip this section and submit the appointment form.</strong></p>}{showBookingFieldError&&<p className="contact-validation-message" role="alert">{status}</p>}{contactError&&!inlinePhoneError&&<p className="contact-validation-message" role="alert">{contactError}</p>}{reservedEmailWarning(status)&&<p className="form-status slot-unavailable-error reserved-email-warning" role="status">{formatBookingStatus(status)}</p>}<button className={"button submit"+(!isSending&&!staff&&dailyBlocked?" appointment-submit-complete":"")} type="submit" disabled={isSending||caseIdBlocked||!!recovery.pending||voiceBusy||(!staff&&dailyBlocked&&repeatAttempted)} aria-busy={isSending} onClick={event=>{if(sendingRef.current){event.preventDefault();return}if(!staff&&dailyGuard().blocked()){event.preventDefault();lockAppointmentRepeat()}}}>{staff?"Submit Appointment":isSending?"Submitting…":dailyBlocked?(repeatAttempted?"Already submitted today":"Appointment Submitted"):"Submit Appointment"} {(staff||!dailyBlocked)&&<ArrowRight/>}</button><p className="privacy"><LockKeyhole/> Your information is confidential and will only be used for your appointment.</p>{!reservedEmailWarning(status)&&<p className={(isBookingIssue(status)||/time.*unavailable|time slot has just been booked|available time slot|available time at least/i.test(status)?"form-status slot-unavailable-error"+(reservedEmailWarning(status)?" reserved-email-warning":""):"form-status")+(isSending&&/^(Submitting|Sending|Checking booking status)…$/.test(status)?" submission-pending":"")} role="status">{showBookingFieldError?"":formatBookingStatus(status)}</p>}{confirmation&&<div ref={acknowledgementBox} className="appointment-confirmation"><strong>Appointment request is submitted successfully.</strong>{confirmation["booking id"]&&<p className="appointment-confirmation-case-id">Case ID: <strong>{confirmation["booking id"]}</strong></p>}<p>You will receive confirmation of the appointment and payment instructions soon.</p><div className="pdf-actions" data-ack-export-ignore="true">{pdfUrl&&<a className="pdf-button" href={pdfUrl} target="_blank" rel="noreferrer">Open Appointment PDF</a>}<AcknowledgementSnapshot target={acknowledgementBox} caseId={confirmation["booking id"]||""}/></div>{staff&&<button type="button" className="pdf-button apt-clear-booking" data-ack-export-ignore="true" disabled={isSending||!!recovery.pending} onClick={clearStaffBooking}>Clear acknowledgement / New booking</button>}</div>}{(staff||!confirmation)&&!dailyBlocked&&<section className="contact-optional-fields" aria-labelledby="appointment-optional-heading">
<h2 id="appointment-optional-heading" className="contact-section-heading">OPTIONAL DETAILS</h2>

<label className="support-dropdown"><b>Please select your counselling topic:</b><select disabled={isSending||dailyBlocked} name="support requested" value={optionalTopic} onChange={e=>setOptionalTopic(e.currentTarget.value)}><option value="" disabled>Select your topic</option>{support.map(topic=>{const label=topic==="Other (please specify)"?"Other (Please specify in the Additional Information section below)":topic;return <option key={topic} value={label}>{label}</option>})}</select></label>
<label className="additional"><b>Additional Information:</b><textarea disabled={isSending||dailyBlocked} name="additional information" value={optionalInfo} onChange={e=>{const n=e.target.value;if((n.trim()?n.trim().split(/\s+/).length:0)<=1000)setOptionalInfo(n);}} placeholder="Please share any additional information that you feel would be helpful..."/><output>{optionalWords} / 1000 words</output></label>
<VoiceRecorder disabled={isSending||dailyBlocked} onChange={setVoiceFile} onBusyChange={busy=>{setVoiceBusy(busy);if(!busy)setStatus(current=>current==="Please stop the voice recording before submitting the form."?"":current);}} resetKey={voiceReset}/>
<p className="privacy"><LockKeyhole/> Your information is confidential and will only be used to support your case.</p></section>}</>}</form></div><aside className="contact-aside appointment-aside"><div className="story-panel"><img className="story-small" src="/assets/contact-your-story-matters.png" alt="Your Story Matters"/></div><h2>Your Appointment</h2><div><CalendarDays/><span><b>Choose Your Date</b>Select the day that suits you</span></div><div><Clock3/><span><b>Choose Your Time</b>Select from available time slots.</span></div><div><LockKeyhole/><span><b>Confidential</b>Your privacy is always respected</span></div><div><Heart/><span><b>Compassionate Support</b>Here to listen and help</span></div></aside></section></Shell>
}

export default HomePage;

export function DisclaimerPage(){return <Shell page="disclaimer"><article className="disclaimer-content"><h1>Counselling Disclaimer</h1><p>Jess Counselling LLP offers counselling to support emotional wellbeing, personal growth, and the exploration of personal or relationship concerns, including support for parents in relation to childcare, parenting challenges, and the emotional and developmental needs of children and adolescents. Our counsellors provide a caring, supportive space to help you reflect on your circumstances and consider possible options. Because every person and situation is different, counselling cannot guarantee a particular result or outcome.</p><section><h2>Personal Decisions and Responsibility</h2><p>The suggestions and guidance shared in counselling are intended to support thoughtful, informed decision-making. You remain responsible for your personal decisions and actions, including whether and how you choose to apply any counselling suggestions. Outcomes can vary depending on your individual circumstances and factors outside the counsellor’s control.</p><p>Counselling guidance and recommendations are based on the information shared by the client. Clients are therefore encouraged to provide information that is complete and accurate to the best of their knowledge. Where relevant information is incomplete, inaccurate, or withheld, the counsellor’s understanding, guidance, or recommendations may be affected accordingly.</p><p>Jess Counselling LLP, including its counsellors, partners, board members, employees, representatives, and other personnel, shall not be liable for any loss, harm, damage, or adverse consequences arising from or related to a client’s independent decisions, actions, or omissions following counselling.</p></section><section><h2>Health and Mental Health Matters</h2><p>Counselling and the information provided on this website are intended to complement—not replace—medical advice, psychiatric care, or specialist assessment and treatment when these are needed. If you have a physical or mental health concern, please speak with a suitably qualified and appropriately registered healthcare professional, such as a doctor, psychiatrist, or clinical psychologist, based on your individual needs.</p></section></article></Shell>}
