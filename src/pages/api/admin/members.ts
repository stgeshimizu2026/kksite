export const prerender = false;
import type { APIRoute } from 'astro';
import { requireAdmin, serviceClient } from '../../../lib/supabase';
import { getSystemSettings } from '../../../lib/settings';
import {logAction} from '../../../lib/audit';
import { validateGuardianFields, memberFields, validateMemberFields, fullName } from '../../../lib/guardian';

export const POST: APIRoute = async ({request,cookies,redirect}) => {
  const a=await requireAdmin(cookies,request); if(!a.ok)return new Response('Forbidden',{status:a.status});
  const f=await request.formData();
  const email=String(f.get('email')||'').trim().toLowerCase();
  const password=String(f.get('password')||'');
  const display_name=fullName(f).trim();
  const phone=String(f.get('phone')||'').trim();
  const birth_date=String(f.get('birth_date')||'').trim();
  const guardian_name=String(f.get('guardian_name')||'').trim();
  const guardian_phone=String(f.get('guardian_phone')||'').trim();
  const region=String(f.get('region')||'').trim();
  const role=String(f.get('role')||'member');
  const settings=await getSystemSettings();
  if(role==='member'){const e=validateMemberFields(f);if(e)return new Response(e,{status:400});}
  const guardianError=role==='member' ? validateGuardianFields(birth_date,guardian_name,guardian_phone) : null;
  if(guardianError)return new Response(guardianError,{status:400});
  if(password.length<settings.password_min_length)return new Response(`パスワードは${settings.password_min_length}文字以上で入力してください。`,{status:400});
  if(!['member','staff','admin','founder'].includes(role))return new Response('権限が不正です。',{status:400});
  if(role==='founder') {
    if(a.profile.role!=='founder') return new Response('創設者を登録できるのは創設者だけです。',{status:403});
    const founderPassword=String(f.get('founder_permission_password')||'');
    const {data:st}=await serviceClient().from('system_settings').select('value_text').eq('key','founder_permission_password').maybeSingle();
    const bytes=new TextEncoder().encode(founderPassword); const digest=await crypto.subtle.digest('SHA-256',bytes); const hash=Array.from(new Uint8Array(digest)).map(b=>b.toString(16).padStart(2,'0')).join('');
    if(!founderPassword || hash!==st?.value_text) return new Response('創設者権限パスワードが正しくありません。',{status:403});
  }
  const svc=serviceClient();
  const {data:dup}=await svc.from('profiles').select('id').ilike('email',email).maybeSingle();
  if(dup)return new Response('このメールアドレスは既に登録されています。',{status:400});
  const {data,error}=await svc.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{display_name,phone,region,birth_date,guardian_name,guardian_phone}});
  if(error||!data.user)return new Response(error?.message||'create failed',{status:400});
  const {error:pe}=await svc.from('profiles').update({...memberFields(f),display_name,phone,region,birth_date,guardian_name:guardian_name||null,guardian_phone:guardian_phone||null,role}).eq('auth_user_id',data.user.id);
  if(pe)return new Response(pe.message,{status:400});
  const {data:created}=await svc.from('profiles').select('id,member_code').eq('auth_user_id',data.user.id).maybeSingle();
  await logAction({actorProfileId:a.profile.id,actorMemberCode:a.profile.member_code,actorRole:a.profile.role,action:'admin_member_create',targetType:'profile',targetId:created?.id,targetMemberCode:created?.member_code,summary:`role=${role}`});
  return redirect('/admin/members');
};
