export const prerender = false;
import type { APIRoute } from 'astro';
import { requireAdmin, serviceClient } from '../../../../lib/supabase';
import {logAction} from '../../../../lib/audit';
import {toJstIsoFromLocalInput} from '../../../../lib/settings';
function toJstIso(v:string){if(!v)return null;if(/[zZ]|[+-]\d\d:\d\d$/.test(v))return new Date(v).toISOString();return new Date(`${v}:00+09:00`).toISOString();}
export const POST:APIRoute=async({request,cookies})=>{
 const a=await requireAdmin(cookies,request);if(!a.ok)return new Response(JSON.stringify({error:'権限がありません'}),{status:a.status,headers:{'content-type':'application/json'}});
 const {rows}=await request.json();if(!Array.isArray(rows)||!rows.length)return new Response(JSON.stringify({error:'CSVが空です'}),{status:400,headers:{'content-type':'application/json'}});
 const svc=serviceClient();let ok=0;try{
  const clean=rows.filter((r:any)=>Object.values(r||{}).some(v=>String(v??'').trim()!==''));
  const dateCounts=new Map<string,number>();
  for(const r of clean){const date=String(r.program_date||'').trim(),title=String(r.title||'').trim();if(!date||!title)throw new Error('日付または番組名が空の行があります。');dateCounts.set(date,(dateCounts.get(date)||0)+1);}
  for(const [date,n] of dateCounts){const current=(await svc.from('planetarium_programs').select('id',{count:'exact',head:true}).eq('program_date',date)).count||0;if(current+n>9)throw new Error(`${date} は既存${current}番組＋今回${n}番組で9番組を超えます。`);}
  for(const r of clean){const date=String(r.program_date).trim();const row={program_date:date,start_time:String(r.start_time||''),end_time:String(r.end_time||''),duration_minutes:Number(r.duration_minutes||0),title:String(r.title||'').trim(),introduction:String(r.introduction||''),capacity:Number(r.capacity||0),price:Number(r.price||0),application_start:toJstIso(String(r.application_start||''))};if(!row.start_time||!row.end_time)throw new Error(`${date} ${row.title}: 開始時間・終了時間が必要です。`);if(row.duration_minutes<0||row.capacity<0||row.price<0)throw new Error(`${date} ${row.title}: 数値が不正です。`);const {error}=await svc.from('planetarium_programs').insert(row);if(error)throw error;ok++;}
 }catch(e){return new Response(JSON.stringify({error:`${ok}件登録後にエラー: ${String(e)}`}),{status:400,headers:{'content-type':'application/json'}})}
 await logAction({actorProfileId:a.profile.id,actorMemberCode:a.profile.member_code,actorRole:a.profile.role,action:'planetarium_program_bulk_create',targetType:'planetarium_program',summary:`count=${ok}`});
 return new Response(JSON.stringify({message:`プラネタリウム番組を${ok}件登録しました。`}),{headers:{'content-type':'application/json'}});
};
