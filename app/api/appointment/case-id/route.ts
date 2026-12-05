import {hasPriorCounsellingCase} from "../../../lib/booking-store";

const headers={"Cache-Control":"no-store"};
export async function POST(request:Request){
  let data:unknown;
  try{data=await request.json();}catch{return Response.json({valid:false},{status:400,headers});}
  const caseId=(data as {caseId?:unknown}|null)?.caseId;
  if(typeof caseId!=="string"||!caseId.trim()||caseId.length>100){
    return Response.json({valid:false},{headers});
  }
  try{
    return Response.json({valid:await hasPriorCounsellingCase(caseId)},{headers});
  }catch{
    return Response.json({valid:false},{status:503,headers});
  }
}
