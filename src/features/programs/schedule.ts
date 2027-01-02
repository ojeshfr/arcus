import type { TrainingProgram } from "./model.ts";
import type { ActiveProgram } from "../profile/model.ts";
import { dateKey } from "../training/logic.ts";
import type { WorkoutRecord } from "../workouts/model.ts";
import { parsePrDate } from "../analytics/pr-date.ts";

const DATE_KEY_RE=/^\d{4}-\d{2}-\d{2}$/;
const parseDateKey=(v:string|null|undefined):number|null=>
 typeof v==="string"&&DATE_KEY_RE.test(v)?parsePrDate(v):null;

export function programSchedule(program:TrainingProgram,enrollment:ActiveProgram,now=new Date(),workouts:WorkoutRecord[]=[]){
 const nowMs=now.getTime();
 const today=Number.isFinite(nowMs)?dateKey(now):"";
 const todayMs=parseDateKey(today);
 const startMs=parseDateKey(enrollment.startDate);
 const hasValidDates=startMs!==null&&todayMs!==null;
 const daysSince=hasValidDates?Math.floor((todayMs-startMs)/86400000):NaN;
 const totalWeeks=program.durationWeeks??12;
 const definedWeeks=Math.max(1,...program.days.map(d=>d.weekIndex+1));
 const rotationMode=enrollment.scheduleMode==="rotation";
 const orderedDays=[...program.days].sort((a,b)=>a.weekIndex-b.weekIndex);
 let completedSessions=0;
 if(hasValidDates){
  const seenSessionIds=new Set<string>();
  for(const w of workouts){
   if(w.status!=="completed"||w.programId!==program.id||!w.completedAt)continue;
   const completedMs=parsePrDate(w.completedAt);
   if(completedMs===null||completedMs>nowMs||dateKey(new Date(completedMs))<enrollment.startDate)continue;
   const sessionId=typeof w.id==="string"&&w.id.trim()?w.id:"";
   if(sessionId){
    if(seenSessionIds.has(sessionId))continue;
    seenSessionIds.add(sessionId);
   }
   completedSessions+=1;
  }
 }
 const cycleDays=orderedDays.length;
 const perWeek=Math.max(1,program.daysPerWeek??(program.days.filter(d=>d.weekIndex===0).length||cycleDays));
 const rotationWeek=Math.floor(completedSessions/perWeek)+1;
 const week=!hasValidDates?1:rotationMode?Math.min(totalWeeks,rotationWeek):Math.floor(Math.max(0,daysSince)/7)+1;
 const days=program.days.filter(d=>d.weekIndex===(week-1)%definedWeeks);
 const count=Math.min(7,program.daysPerWeek??days.length);
 const offsets=count===3?[0,2,4]:count===4?[0,1,3,4]:Array.from({length:count},(_,i)=>i);
 const slot=offsets.indexOf(((daysSince%7)+7)%7);
 const deload=Boolean(program.deloadEveryNWeeks&&week%program.deloadEveryNWeeks===0);
 const rotationLength=totalWeeks<=0?0:Math.floor(totalWeeks/definedWeeks)*cycleDays+orderedDays.filter(d=>d.weekIndex>=0&&d.weekIndex<totalWeeks%definedWeeks).length;
 const rotationDay=enrollment.nextDayId?orderedDays.find(d=>d.id===enrollment.nextDayId)??orderedDays[completedSessions%Math.max(1,cycleDays)]:orderedDays[completedSessions%Math.max(1,cycleDays)];
 const rawNext=enrollment.nextWorkoutDate;
 const nextDate=parseDateKey(rawNext)!==null?(rawNext as string):null;
 const hasMalformedNext=rawNext!=null&&rawNext!==""&&nextDate===null;
 const effectiveRotationStart=nextDate&&nextDate>enrollment.startDate?nextDate:enrollment.startDate;
 const dateAllowsWorkout=hasValidDates&&!hasMalformedNext&&daysSince>=0&&(!nextDate||nextDate<=today);
 const rotationFinished=completedSessions>=rotationLength;
 const day=rotationMode?(dateAllowsWorkout&&!rotationFinished?rotationDay??null:null):(hasValidDates&&daysSince>=0&&week<=totalWeeks&&slot>=0?days[slot]??null:null);
 return {week,totalWeeks,day,days,deload,deloadNext:!!program.deloadEveryNWeeks&&(week+1)%program.deloadEveryNWeeks===0,block:Math.floor((week-1)/(program.blockWeeks??4))+1,started:hasValidDates&&daysSince>=0,finished:hasValidDates&&(rotationMode?rotationFinished:week>totalWeeks),mode:rotationMode?"rotation" as const:"calendar" as const,completedSessions,nextWorkoutDate:hasValidDates?(rotationMode&&daysSince<0?effectiveRotationStart:nextDate):null};
}
