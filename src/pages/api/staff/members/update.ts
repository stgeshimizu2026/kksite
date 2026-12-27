export const prerender=false;
import type {APIRoute} from 'astro';
import {requireStaff,serviceClient} from '../../../../lib/supabase';
import {validateMemberFields,validateGuardianFields,memberFields,fullName} from '../../../../lib/guardian';
import {logAction} from '../../../../lib/audit';
export const POST:APIRoute=async({request,cookies})=>{
 const a=await requireStaff(cookies,request);if(!a.ok)return new Response('権限がありません。',{status:403});
 const f=await request.formData();const code=String(f.get('code')||'');
 const birth=String(f.get('birth_date')||''),gn=String(f.get('guardian_name')||'').trim(),gp=String(f.get('guardian_phone')||'').trim();
 const e=validateMemberFields(f)||validateGuardianFields(birth,gn,gp);if(e)return new Response(e,{status:400});
 const svc=serviceClient();const {data,error}=await svc.from('profiles').update({...memberFields(f),display_name:fullName(f),birth_date:birth,guardian_name:gn||null,guardian_phone:gp||null,phone:String(f.get('phone')||''),region:String(f.get('region')||'').trim(),updated_at:new Date().toISOString()}).eq('member_code',code).eq('role','member').is('deleted_at',null).select('id').single();
 if(error||!data)return new Response('会員情報を更新できませんでした。',{status:400});
 await logAction({actorProfileId:a.profile.id,actorMemberCode:a.profile.member_code,actorRole:a.profile.role,action:'staff_member_update',targetType:'profile',targetId:data.id,targetMemberCode:code});
 return new Response('会員情報を更新しました。');
};
