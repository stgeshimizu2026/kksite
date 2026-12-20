import { serviceClient } from './supabase';
export type EventRecord={id:string;title:string;status:'DRAFT'|'PUBLISH'|'CLOSED';event_date:string|null;event_end:string|null;venue:string|null;target_text:string|null;target_min_grade:number|null;target_max_grade:number|null;target_min_age:number|null;target_max_age:number|null;capacity:number;price:number;payment_method:string;spare1:string;spare2:string;application_required:boolean;application_type:'lottery'|'first_come'|'none';application_start:string|null;application_end:string|null;description:string|null;created_at:string;updated_at:string};
export function applicationRequired(e:any){return e?.application_required!==false&&e?.application_type!=='none'}
export function applicationTypeLabel(e:any){if(!applicationRequired(e))return '申込不要';return e?.application_type==='lottery'?'抽選':'先着'}
export function hasTargetRestriction(e:any){return e?.target_min_grade!=null||e?.target_max_grade!=null||e?.target_min_age!=null||e?.target_max_age!=null}
export function stripHtml(v:any){return String(v??'').replace(/<[^>]*>/g,'').replace(/&nbsp;/g,' ').trim()}
export async function getEvents(options:{admin?:boolean}={}){const svc=serviceClient();let q=svc.from('events').select('*').order('event_date',{ascending:true});if(!options.admin)q=q.eq('status','PUBLISH');const {data,error}=await q;if(error)throw error;return(data||[]) as EventRecord[]}
export async function getEvent(id:string,options:{admin?:boolean}={}){const svc=serviceClient();let q=svc.from('events').select('*').eq('id',id);if(!options.admin)q=q.eq('status','PUBLISH');const {data,error}=await q.maybeSingle();if(error)throw error;return data as EventRecord|null}
export const getPublicEvent=getEvent;
export async function getManagementEvents(){return getEvents({admin:true})}
