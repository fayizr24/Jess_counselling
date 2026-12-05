"use client";

import {useEffect,useState,type FormEvent,type ReactNode} from "react";

import {STAFF_BOOKING_PASSCODE} from "../lib/booking-schedule";

const storageKey="jess-counselling:staff-booking-unlocked";

export function StaffBookingGate({children}:{children:ReactNode}){
  const [ready,setReady]=useState(false);
  const [unlocked,setUnlocked]=useState(false);
  const [error,setError]=useState("");

  useEffect(()=>{
    try{setUnlocked(localStorage.getItem(storageKey)==="1");}catch{}
    setReady(true);
  },[]);

  function unlock(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(new FormData(event.currentTarget).get("passcode")!==STAFF_BOOKING_PASSCODE){
      setError("Incorrect passcode.");
      return;
    }
    try{localStorage.setItem(storageKey,"1");}catch{}
    setUnlocked(true);
  }

  if(!ready)return null;
  if(unlocked)return children;
  return <main className="page"><div className="paper"><section className="contact-main" style={{maxWidth:440,margin:"48px auto",padding:"0 20px"}}>
    <h1>Staff booking</h1>
    <form onSubmit={unlock}>
      <label htmlFor="staff-booking-passcode"><b>Passcode</b></label>
      <input id="staff-booking-passcode" name="passcode" type="password" inputMode="numeric" autoComplete="off" required onChange={()=>setError("")}/>
      <button className="button submit" type="submit">Unlock</button>
      {error&&<p role="alert">{error}</p>}
    </form>
  </section></div></main>;
}
