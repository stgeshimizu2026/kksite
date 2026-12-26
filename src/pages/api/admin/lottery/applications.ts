export const prerender = false;
import type { APIRoute } from 'astro';
import { requireAdmin, serviceClient } from '../../../../lib/supabase';
import { getEvent } from '../../../../lib/events';
export const POST: APIRoute = async ({ request, cookies }) => {
 const auth=await requireAdmin(cookies,request); if(!auth.ok)return new Response('Forbidden',{status:auth.status});
 const f=await request.formData(); const eventId=String(f.get('event_id')||''); if(!eventId)return new Response('イベントIDがありません。',{status:400});
 const service=serviceClient(); const {data:apps,error}=await service.from('applications').select('id,profile_id,child_id,status,applied_at').eq('event_id',eventId).in('status',['applied','waitlist']).order('applied_at',{ascending:true}); if(error)return new Response(error.message,{status:400});
 const rows=apps||[], pids=[...new Set(rows.map(x=>x.profile_id))], cids=[...new Set(rows.map(x=>x.child_id).filter(Boolean))];
 const [{data:profiles},{data:children},event]=await Promise.all([pids.length?service.from('profiles').select('id,display_name,email').in('id',pids):Promise.resolve({data:[]}),cids.length?service.from('children').select('id,name').in('id',cids):Promise.resolve({data:[]}),getEvent(eventId).catch(()=>null)]);
 const pmap=new Map((profiles||[]).map(x=>[x.id,x])), cmap=new Map((children||[]).map(x=>[x.id,x]));
 const result=rows.map(a=>({application_id:a.id,participant:a.child_id?(cmap.get(a.child_id)?.name||'子ども'):(pmap.get(a.profile_id)?.display_name||'本人'),email:pmap.get(a.profile_id)?.email||'',applied_at:a.applied_at,status:a.status}));
 return new Response(JSON.stringify({event:event?{id:event.id,title:event.title,event_date:event.event_date,capacity:event.capacity||0}:null,count:result.length,rows:result}),{headers:{'Content-Type':'application/json; charset=utf-8'}});
};
