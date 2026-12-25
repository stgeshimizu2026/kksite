export const prerender = false;
import type { APIRoute } from 'astro';
import { requireStaff, serviceClient } from '../../../lib/supabase';
import { verifyMemberQrToken } from '../../../lib/member';
import { getEvents, applicationTypeLabel, applicationRequired } from '../../../lib/events';
import { isChildEligible } from '../../../lib/eligibility';
function jstDate(v:string|Date){return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit'}).format(typeof v==='string'?new Date(v):v)}
function today(){return jstDate(new Date())}
async function memberInfo(profileId:string, subject:{kind:'member'|'child',code:string,childId?:string}, scannedBy:string, record:boolean){
 const svc=serviceClient();
 const {data:profile}=await svc.from('profiles').select('id,member_code,display_name,email,phone,region').eq('id',profileId).maybeSingle(); if(!profile)return null;
 const {data:children}=await svc.from('children').select('id,name,birth_date,member_code').eq('profile_id',profile.id).order('birth_date');
 const {data:apps}=await svc.from('applications').select('id,event_id,child_id,status,applied_at').eq('profile_id',profile.id).neq('status','cancelled').order('applied_at',{ascending:false});
 const todayText=today(); const childMap=new Map((children||[]).map(c=>[c.id,c]));
 if(record){const payload={profile_id:profile.id,child_id:subject.kind==='child'?(subject.childId||null):null,member_code:subject.code,visit_date:todayText,scanned_by:scannedBy,scan_type:subject.kind==='child'?'child_qr':'member_qr'};const {data,error}=await svc.from('visit_logs').insert(payload).select('id,scanned_at,child_id,member_code').single();if(error)throw new Error(error.message);return {profile,children:children||[],todayReservations:[],eligibleEvents:[],log:data,subjectName:subject.kind==='child'?childMap.get(subject.childId||'')?.name:profile.display_name};}
 const events=await getEvents(); const now=Date.now(); const eventMap=new Map(events.map(e=>[e.id,e]));
 const todayReservations=(apps||[]).map(a=>({a,e:eventMap.get(a.event_id)})).filter(x=>x.e&&jstDate(x.e!.event_date||'')===todayText).map(x=>({id:x.e!.id,title:x.e!.title,event_date:x.e!.event_date,status:x.a.status,child_name:x.a.child_id?(childMap.get(x.a.child_id)?.name||'子ども'):profile.display_name}));
 const eligibleEvents=events.filter(e=>e.event_date&&new Date(e.event_date).getTime()>=now).filter(e=>subject.kind==='child'?!!(subject.childId&&children?.some(c=>c.id===subject.childId&&isChildEligible(e,c,new Date(e.event_date!)))):true).map(e=>({id:e.id,title:e.title,event_date:e.event_date,target_text:e.target_text,application_type:applicationTypeLabel(e),applied:(apps||[]).some(a=>a.event_id===e.id&&(subject.kind==='child'?a.child_id===subject.childId:true)&&a.status!=='cancelled')}));
 return {profile,children:children||[],todayReservations,eligibleEvents,log:null,subjectName:subject.kind==='child'?childMap.get(subject.childId||'')?.name:profile.display_name};
}
export const POST:APIRoute=async({request,cookies})=>{
 const a=await requireStaff(cookies,request);if(!a.ok)return Response.json({ok:false,message:'スタッフ権限が必要です。'},{status:a.status});
 let body:any={};try{body=await request.json()}catch{} const eventId=String(body.eventId||'').trim(); const token=String(body.token||'').trim();const memberCode=String(body.memberCode||'').trim();const email=String(body.email||'').trim();const svc=serviceClient();let profile:any=null;let subject:{kind:'member'|'child',code:string,childId?:string}|null=null;
 if(token){const v=await verifyMemberQrToken(token);if(!v.ok)return Response.json({ok:false,message:'QRコードが無効です。'},{status:400}); if(v.kind==='child'){const {data:c}=await svc.from('children').select('id,profile_id,member_code,expires_at').eq('member_code',v.memberCode).maybeSingle();if(!c)return Response.json({ok:false,message:'子どもが見つかりません。'},{status:404});if(c.expires_at&&today()>String(c.expires_at))return Response.json({ok:false,message:'このQRコードは有効期限切れです。'},{status:400});profile={id:c.profile_id};subject={kind:'child',code:c.member_code,childId:c.id};}else{const {data}=await svc.from('profiles').select('id,member_code,expires_at').eq('member_code',v.memberCode).maybeSingle();if(data?.expires_at&&today()>String(data.expires_at))return Response.json({ok:false,message:'このQRコードは有効期限切れです。'},{status:400});profile=data;subject={kind:'member',code:v.memberCode};}}
 else if(memberCode||email){const {data:c}=memberCode?await svc.from('children').select('id,profile_id,member_code').eq('member_code',memberCode).maybeSingle():{data:null};if(c){profile={id:c.profile_id};subject={kind:'child',code:c.member_code,childId:c.id};}else{let q=svc.from('profiles').select('id,member_code').limit(1);q=memberCode?q.eq('member_code',memberCode):q.ilike('email',email);const {data}=await q.maybeSingle();profile=data;if(profile)subject={kind:'member',code:profile.member_code};}}
 else return Response.json({ok:false,message:'QRコード、会員ID、メールアドレスのいずれかを指定してください。'},{status:400});
 if(!profile||!subject)return Response.json({ok:false,message:'対象者が見つかりません。'},{status:404});
 const {data:active}=await svc.from("profiles").select("membership_tier,expires_at,deleted_at,suspended_at,role").eq("id",profile.id).single(); if(subject.kind!=="member"||!active?.membership_tier||active.deleted_at||active.suspended_at||active.role!=="member"||!active.expires_at||active.expires_at<today())return Response.json({ok:false,message:"有効な会員資格がありません。"},{status:403});
 if(eventId){
   const event=await getEvents().then(xs=>xs.find(x=>x.id===eventId));
   if(!event)return Response.json({ok:false,message:'イベントが見つかりません。'},{status:404});
   const requiresApplication=applicationRequired(event);
   let app:any=null;
   if(requiresApplication){
     let aq=svc.from('applications').select('id,status,child_id').eq('event_id',eventId).eq('profile_id',profile.id).neq('status','cancelled');
     aq=subject.kind==='child'?aq.eq('child_id',subject.childId||''):aq.is('child_id',null);
     const {data}=await aq.maybeSingle();
     app=data;
     if(!app)return Response.json({ok:false,message:'このイベントに申込済みではありません。'},{status:400});
     if(['loser','cancelled'].includes(app.status))return Response.json({ok:false,message:'このイベントの参加対象ではありません。'},{status:400});
   } else if(subject.kind==='child'){
     const child=(await svc.from('children').select('id,name,birth_date').eq('id',subject.childId||'').maybeSingle()).data;
     if(!child)return Response.json({ok:false,message:'子どもが見つかりません。'},{status:404});
     if(!isChildEligible(event,child,new Date(event.event_date||Date.now())))return Response.json({ok:false,message:'このイベントの参加対象ではありません。'},{status:400});
   }
   if(body.record){
     let eq=svc.from('visit_logs').select('id').eq('event_id',eventId).eq('profile_id',profile.id); eq=subject.kind==='child'?eq.eq('child_id',subject.childId||''):eq.is('child_id',null); const {data:existing}=await eq.limit(1).maybeSingle();
     if(existing)return Response.json({ok:true,message:'すでに参加受付済みです。',log:existing,subjectName:subject.kind==='child'?((await svc.from('children').select('name').eq('id',subject.childId).single()).data?.name):((await svc.from('profiles').select('display_name').eq('id',profile.id).single()).data?.display_name)});
     const payload={profile_id:profile.id,child_id:subject.kind==='child'?(subject.childId||null):null,event_id:eventId,member_code:subject.code,visit_date:today(),scanned_by:a.user.id,scan_type:subject.kind==='child'?'child_qr':'member_qr'};
     const {data:log,error}=await svc.from('visit_logs').insert(payload).select('id,scanned_at,child_id,event_id').single();
     if(error)throw new Error(error.message);
     return Response.json({ok:true,log,subjectName:subject.kind==='child'?((await svc.from('children').select('name').eq('id',subject.childId).single()).data?.name):((await svc.from('profiles').select('display_name').eq('id',profile.id).single()).data?.display_name),event});
   }
   const pname=subject.kind==='child'?((await svc.from('children').select('name').eq('id',subject.childId).single()).data?.name):((await svc.from('profiles').select('display_name').eq('id',profile.id).single()).data?.display_name);
   return Response.json({ok:true,message:'対象者を確認しました。',event,applicationStatusLabel:requiresApplication?(app.status==='winner'?'当選':'申込済'):'申込不要',subjectName:pname,_subject:subject,_lookup:{token:body.token,memberCode:body.memberCode,email:body.email}});
 }
 try{return Response.json({ok:true,message:'対象者を確認しました。',_subject:subject,...(await memberInfo(profile.id,subject,a.user.id,Boolean(body.record)))});}catch(e){return Response.json({ok:false,message:String(e)},{status:400});}
};
