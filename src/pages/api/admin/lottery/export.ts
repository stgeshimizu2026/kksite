export const prerender = false;
import type { APIRoute } from 'astro';
import { requireAdmin, serviceClient } from '../../../../lib/supabase';
import { getEvent } from '../../../../lib/events';
const cell=(v:unknown)=>`"${String(v??'').replace(/"/g,'""')}"`;
const csv=(rows:string[][])=>'\uFEFF'+rows.map(r=>r.map(cell).join(',')).join('\r\n');
const jst=(v:unknown)=>v?new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}).format(new Date(String(v))):'';
export const GET:APIRoute=async({request,cookies,url})=>{
 const auth=await requireAdmin(cookies,request);if(!auth.ok)return new Response('Forbidden',{status:auth.status});
 const eventId=url.searchParams.get('event_id')||'',kind=url.searchParams.get('kind')||'applications';if(!eventId)return new Response('イベントIDがありません。',{status:400});
 const svc=serviceClient(),event=await getEvent(eventId).catch(()=>null);if(!event)return new Response('イベント情報を取得できません。',{status:404});
 const {data:apps,error}=await svc.from('applications').select('id,profile_id,child_id,status,applied_at').eq('event_id',eventId).order('applied_at',{ascending:true});if(error)return new Response(error.message,{status:400});
 const rows=apps||[],pids=[...new Set(rows.map(x=>x.profile_id))],cids=[...new Set(rows.map(x=>x.child_id).filter(Boolean))];
 const [{data:profiles},{data:children}]=await Promise.all([pids.length?svc.from('profiles').select('id,display_name,email').in('id',pids):Promise.resolve({data:[]}),cids.length?svc.from('children').select('id,name').in('id',cids):Promise.resolve({data:[]})]);
 const pmap=new Map((profiles||[]).map(x=>[x.id,x])),cmap=new Map((children||[]).map(x=>[x.id,x]));let data:string[][];let filename:string;
 const participant=(a:any)=>a.child_id?(cmap.get(a.child_id)?.name||'子ども'):(pmap.get(a.profile_id)?.display_name||'本人');
 if(kind==='results'){
  const {data:results,error:re}=await svc.from('lottery_results').select('application_id,result,ticket_count,premium_at_lottery,executed_at').eq('event_id',eventId).order('executed_at',{ascending:true});if(re)return new Response(re.message,{status:400});
  const rmap=new Map((results||[]).map(x=>[x.application_id,x])),label=(r:string)=>r==='winner'?'当選':r==='loser'?'落選':r==='waitlist'?'抽選待ち':'未抽選';
  data=[['イベントID','イベント名','開催日','参加者','メール','申請日時','申込状態','抽選結果','票数','プレミアム会員','抽選実行日時']];
  for(const a of rows){const r=rmap.get(a.id);data.push([event.id,event.title,jst(event.event_date),participant(a),pmap.get(a.profile_id)?.email||'',jst(a.applied_at),a.status==='cancelled'?'取消済':'申込済',r?label(r.result):'未抽選',String(r?.ticket_count??''),r?.premium_at_lottery?'はい':'いいえ',jst(r?.executed_at)]);}filename=`${event.id}_当落結果.csv`;
 }else{
  data=[['イベントID','イベント名','開催日','参加者','メール','申請日時','申込状態']];
  for(const a of rows.filter(x=>['applied','waitlist'].includes(x.status)))data.push([event.id,event.title,jst(event.event_date),participant(a),pmap.get(a.profile_id)?.email||'',jst(a.applied_at),'申込済']);filename=`${event.id}_抽選前申請情報.csv`;
 }
 return new Response(csv(data),{headers:{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':`attachment; filename="${encodeURIComponent(filename)}"`}});
};
