export const prerender = false;
import type { APIRoute } from 'astro';
import { supabaseServer, serviceClient } from '../../../lib/supabase';
import {logAction} from '../../../lib/audit';
import { validateGuardianFields, memberFields, validateMemberFields, fullName } from '../../../lib/guardian';

export const POST:APIRoute=async({request,cookies,redirect})=>{
  const sb=supabaseServer(cookies,request);
  const {data:{user}}=await sb.auth.getUser();
  if(!user)return redirect('/auth/signin');

  const f=await request.formData();
  const service=serviceClient();
  let birthDate='';
  const guardianName=String(f.get('guardian_name')||'').trim();
  const guardianPhone=String(f.get('guardian_phone')||'').trim();
  const {data:current}=await service.from('profiles').select('role,birth_date,last_name,first_name,display_name').eq('auth_user_id',user.id).maybeSingle();
  if(!current)return new Response('会員情報がありません。',{status:404});
  birthDate=current.birth_date||'';f.set('last_name',current.last_name||'');f.set('first_name',current.first_name||'');
  if(current?.role==='member'){const e=validateMemberFields(f);if(e)return new Response(e,{status:400});}
  const validationError=current?.role==='member' ? validateGuardianFields(birthDate,guardianName,guardianPhone) : null;
  if(validationError)return new Response(validationError,{status:400});
  const {error}=await service.from('profiles').update({
    ...(current?.role==='member'?memberFields(f):{}),
    display_name:current.display_name,
    phone:String(f.get('phone')||''),
    birth_date:birthDate||null,
    guardian_name:guardianName||null,
    guardian_phone:guardianPhone||null,
    region:String(f.get('region')||''),
    updated_at:new Date().toISOString()
  }).eq('auth_user_id',user.id);

  if(error)return new Response(error.message,{status:400});
  const {data:prof}=await service.from('profiles').select('id').eq('auth_user_id',user.id).maybeSingle();
  await logAction({actorProfileId:prof?.id,action:'profile_update',targetType:'profile',targetId:prof?.id});
  return redirect('/mypage/profile');
};
