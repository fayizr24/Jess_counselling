import {StaffBookingGate} from "../components/staff-booking-gate";
import type {Metadata} from "next";
export const metadata:Metadata={title:"Book an Appointment | Jess Counselling",robots:{index:false,follow:false}};
import {AptPage} from "../page";
export default function StaffAppointmentPage(){return <StaffBookingGate><AptPage/></StaffBookingGate>;}
