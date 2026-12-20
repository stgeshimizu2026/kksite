export const prerender = false;
import {logAction} from '../../../lib/audit';
import type {APIRoute} from 'astro';
import {requireAdmin,serviceClient} from '../../../lib/supabase';

export const POST:APIRoute=async({request,cookies,redirect})=>{
 const a=await requireAdmin(cookies,request);if(!a.ok)return new Response('Forbidden',{status:a.status});
 const f=await request.formData();const eventId=String(f.get('event_id')||'');const capacity=Math.max(1,Number(f.get('capacity')||1));if(!eventId)return new Response('イベントを指定してください。',{status:400});
 const svc=serviceClient();
 const {data:apps,error}=await svc.from('applications').select('id,profile_id,child_id').eq('event_id',eventId).eq('status','applied');if(error)return new Response(error.message,{status:400});if(!apps?.length)return new Response('応募者がいません',{status:400});
 // 本人と子どもが同じ会員から申請している場合は「1グループ」として抽選する。
 // 同一profile_idの申請は当落を必ず同じにし、当選した場合はグループ内全員を当選にする。
 const groups=[...new Map(apps.map(x=>[x.profile_id,{profile_id:x.profile_id,apps:apps.filter(y=>y.profile_id===x.profile_id)}])).values()];
 const pids=groups.map(g=>g.profile_id);const {data:premium}=await svc.from('premium_members').select('profile_id').in('profile_id',pids).eq('status','active');const premiumSet=new Set((premium||[]).map(x=>x.profile_id));
 const weighted=groups.flatMap(g=>Array.from({length:premiumSet.has(g.profile_id)?2:1},()=>g));
 for(let i=weighted.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[weighted[i],weighted[j]]=[weighted[j],weighted[i]];}
 const winners=new Set<string>();let used=0;const seen=new Set<string>();
 for(const g of weighted){if(seen.has(g.profile_id))continue;seen.add(g.profile_id);const size=g.apps.length;if(used+size>capacity)continue;winners.add(g.profile_id);used+=size;if(used>=capacity)break;}
 await svc.from('lottery_results').delete().eq('event_id',eventId);
 for(const g of groups){const win=winners.has(g.profile_id);for(const app of g.apps){await svc.from('lottery_results').insert({event_id:eventId,application_id:app.id,result:win?'winner':'loser',ticket_count:premiumSet.has(g.profile_id)?2:1,premium_at_lottery:premiumSet.has(g.profile_id)});await svc.from('applications').update({status:win?'winner':'loser'}).eq('id',app.id);}}
 await logAction({actorProfileId:a.profile.id,actorMemberCode:a.profile.member_code,actorRole:a.profile.role,action:'lottery_execute',targetType:'event',targetId:eventId,summary:`applicants=${apps.length},winners=${[...winners].length}`}); const wantsJson=request.headers.get('accept')?.includes('application/json');if(wantsJson)return new Response(JSON.stringify({ok:true,winners:[...winners].length,winnerApplications:used,applicants:apps.length,groups:groups.length}),{headers:{'Content-Type':'application/json'}});return redirect('/admin/lottery');
};
