export const prerender = false;
import type { APIRoute } from 'astro';
import { requireStaff, serviceClient } from '../../../../lib/supabase';
import {logAction} from '../../../../lib/audit';
import { validateGuardianFields } from '../../../../lib/guardian';
export const POST:APIRoute=async({request,cookies,redirect})=>{
 const a=await requireStaff(cookies,request); if(!a.ok)return new Response('Forbidden',{status:a.status});
 const f=await request.formData(); const id=String(f.get('id')||''); const display_name=String(f.get('display_name')||'').trim(); const email=String(f.get('email')||'').trim(); const phone=String(f.get('phone')||''); const birth_date=String(f.get('birth_date')||'').trim(); const guardian_name=String(f.get('guardian_name')||'').trim(); const guardian_phone=String(f.get('guardian_phone')||'').trim(); const region=String(f.get('region')||'');
 if(!id||!display_name||!email)return new Response('入力不足',{status:400}); const svc=serviceClient(); const {data:p,error:e}=await svc.from('profiles').select('auth_user_id,role').eq('id',id).single(); if(p?.role==='member'){const guardianError=validateGuardianFields(birth_date,guardian_name,guardian_phone); if(guardianError)return new Response(guardianError,{status:400});} if(e||!p)return new Response(e?.message||'member not found',{status:404});
 const {error}=await svc.from('profiles').update({display_name,email,phone,birth_date:birth_date||null,guardian_name:guardian_name||null,guardian_phone:guardian_phone||null,region,updated_at:new Date().toISOString()}).eq('id',id); if(error)return new Response(error.message,{status:400});
 const {error:ae}=await svc.auth.admin.updateUserById(p.auth_user_id,{email,user_metadata:{display_name,phone,region,birth_date,guardian_name,guardian_phone}}); if(ae)return new Response(ae.message,{status:400}); await logAction({actorProfileId:a.profile.id,actorMemberCode:a.profile.member_code,actorRole:a.profile.role,action:'staff_member_update',targetType:'profile',targetId:id}); return redirect('/staff/members');
};
