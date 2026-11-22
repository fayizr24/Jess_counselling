'use client';
import {indianSubmissionDay} from './daily-submission';
import {bookingRequest,AVAILABILITY_ERROR} from './booking-messages';
import {useCallback,useEffect,useRef,useState} from 'react';
import {type BookingKind,defaultSlot,scheduleAvailable,timesFor} from './booking-schedule';
type Data={appointmentType?:string;date:string;serverNow:number;slots:{time:string;available:boolean;blocked:boolean}[]};
export function useBookingSlots(kind:BookingKind,date:string,appointmentType=""){const[state,setState]=useState<Data|null>(null),[error,setError]=useState(''),[now,setNow]=useState(Date.now());const generation=useRef(0),offset=useRef(0);
const refresh=useCallback(async()=>{if(!date){setState(null);setError('');return;}const g=++generation.current;try{const {response:r,data:j}=await bookingRequest<Data & {error?:string}>(`/api/slots?kind=${kind}&date=${date}&appointmentType=${encodeURIComponent(appointmentType)}`,{cache:'no-store'},AVAILABILITY_ERROR);if(g!==generation.current)return;if(!r.ok)throw Error(j.error||AVAILABILITY_ERROR);offset.current=j.serverNow-Date.now();setNow(j.serverNow);setState({...j,appointmentType});setError('');}catch(e){if(g!==generation.current)return;setState(null);setError(e instanceof Error?e.message:AVAILABILITY_ERROR);}},[date,kind,appointmentType]);
useEffect(()=>{generation.current++;setState(null);setError('');void refresh();const timer=setInterval(()=>void refresh(),10000);const focus=()=>{if(document.visibilityState==='visible')void refresh();};window.addEventListener('focus',focus);document.addEventListener('visibilitychange',focus);return()=>{generation.current++;clearInterval(timer);window.removeEventListener('focus',focus);document.removeEventListener('visibilitychange',focus);};},[refresh]);
useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()+offset.current),1000);return()=>clearInterval(timer);},[]);
return {times:(state?.date===date&&state.appointmentType===appointmentType)?state.slots.map(s=>s.time):timesFor(kind,date).filter(time=>defaultSlot(kind,date,time)),available:(time:string)=>state?.date===date&&state.appointmentType===appointmentType&&state.slots.some(s=>s.time===time&&s.available)&&scheduleAvailable(kind,date,time,now,true),error,loading:!!date&&(!state||state.date!==date||state.appointmentType!==appointmentType)&&!error,refresh};}

type CalendarData = {month:string; dates:Record<string,boolean>; error?:string};

function currentBookingMonth() {
  return new Date(indianSubmissionDay().slice(0,7) + '-01T00:00:00');
}

export function useBookingCalendarPicker(kind:BookingKind, appointmentType="") {
  const [open,setOpen] = useState(false);
  const [view,setView] = useState(currentBookingMonth);
  const [result,setResult] = useState<{key:string; appointmentType:string; data:CalendarData} | null>(null);
  const [error,setError] = useState('');
  const checkNextMonth = useRef(false);
  const year = view.getFullYear(), month = view.getMonth();
  const key = year + '-' + String(month + 1).padStart(2,'0');

  function close() {
    checkNextMonth.current = false;
    setOpen(false);
  }

  function toggle() {
    if (open) {
      close();
      return;
    }
    checkNextMonth.current = true;
    setResult(null);
    setError('');
    setView(currentBookingMonth());
    setOpen(true);
  }

  function moveMonth(direction:number) {
    checkNextMonth.current = false;
    setError('');
    setView(previous => new Date(previous.getFullYear(),previous.getMonth()+direction,1));
  }

  useEffect(() => {
    if (!open) return;
    let active = true;
    let request = 0;
    const refresh = async () => {
      const generation = ++request;
      try {
        const {response,data} = await bookingRequest<CalendarData>(
          `/api/slots?kind=${kind}&month=${key}&appointmentType=${encodeURIComponent(appointmentType)}`,
          {cache:'no-store'}, AVAILABILITY_ERROR
        );
        if (!active || generation!==request) return;
        if (!response.ok || data.month!==key || !data.dates) throw Error(data.error || AVAILABILITY_ERROR);
        if (checkNextMonth.current) {
          checkNextMonth.current = false;
          if (!Object.values(data.dates).includes(true)) {
            setError('');
            setView(new Date(year,month+1,1));
            return;
          }
        }
        setResult({key,appointmentType,data});
        setError('');
      } catch (e) {
        if (!active || generation!==request) return;
        setResult(null);
        setError(e instanceof Error ? e.message : AVAILABILITY_ERROR);
      }
    };
    void refresh();
    const timer = setInterval(refresh,10000);
    window.addEventListener('focus',refresh);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener('focus',refresh);
    };
  },[open,key,kind,appointmentType,year,month]);

  const dates = result?.key===key && result.appointmentType===appointmentType ? result.data.dates : null;
  return {
    open,view,close,toggle,moveMonth,
    available:(date:string)=>dates?.[date]===true,
    message:error || (open && !dates ? 'Checking available dates…' : '')
  };
}
