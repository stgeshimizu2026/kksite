export const prerender = false;
import type { APIRoute } from 'astro';
import { requireAdmin, serviceClient } from '../../../../lib/supabase';
import {logAction} from '../../../../lib/audit';
import {toJstIsoFromLocalInput} from '../../../../lib/settings';
function isoDate(v:string){return v.trim();}
function toJstIso(v:string){return toJstIsoFromLocalInput(v);}
function payload(f:FormData){
  return {program_date:isoDate(String(f.get('program_date')||'')),start_time:String(f.get('start_time')||''),end_time:String(f.get('end_time')||''),duration_minutes:Number(f.get('duration_minutes')||0),title:String(f.get('title')||'').trim(),introduction:String(f.get('introduction')||''),capacity:Number(f.get('capacity')||0),price:Number(f.get('price')||0),application_start:toJstIso(String(f.get('application_start')||'')),application_end:toJstIso(String(f.get('application_end')||'')),spare1:String(f.get('spare1')||''),spare2:String(f.get('spare2')||''),updated_at:new Date().toISOString()};
}
export const POST:APIRoute=async({request,cookies,redirect})=>{
 const a=await requireAdmin(cookies,request);if(!a.ok)return new Response('Forbidden',{status:a.status});
 const f=await request.formData();const id=String(f.get('id')||'');const p=payload(f);if(!p.program_date||!p.start_time||!p.end_time||!p.title)return new Response('日付、開始時間、終了時間、番組名は必須です。',{status:400});if(p.capacity<0||p.price<0||p.duration_minutes<0)return new Response('数値が不正です。',{status:400});
 const svc=serviceClient();
 let q=svc.from('planetarium_programs').select('id').eq('program_date',p.program_date); if(id)q=q.neq('id',id); const {data:dayPrograms}=await q; if((dayPrograms||[]).length>=9)return new Response('1日のプラネタリウム番組は最大9番組です。',{status:400});
 const result=id?await svc.from('planetarium_programs').update(p).eq('id',id):await svc.from('planetarium_programs').insert({...p,created_at:new Date().toISOString()});
 if(result.error)return new Response(result.error.message,{status:400});await logAction({actorProfileId:a.profile.id,actorMemberCode:a.profile.member_code,actorRole:a.profile.role,action:id?'planetarium_program_update':'planetarium_program_create',targetType:'planetarium_program',targetId:id||result.data?.[0]?.id,summary:`title=${p.title}`});return redirect('/admin/planetarium');
};
