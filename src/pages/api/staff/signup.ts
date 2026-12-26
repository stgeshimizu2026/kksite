export const prerender = false;
import type { APIRoute } from 'astro';
import { serviceClient, supabaseServer } from '../../../lib/supabase';
import { getSystemSettings, getStaffRegistrationCode } from '../../../lib/settings';
import {logAction} from '../../../lib/audit';
export const POST: APIRoute = async ({request,cookies,redirect}) => {
  const f=await request.formData(); const display_name=String(f.get('display_name')||'').trim(); const email=String(f.get('email')||'').trim().toLowerCase(); const phone=String(f.get('phone')||'').trim(); const password=String(f.get('password')||''); const staffCode=String(f.get('staff_code')||'');
  const settings=await getSystemSettings();
  if(password.length<settings.password_min_length)return redirect('/staff/signup?error='+encodeURIComponent(`パスワードは${settings.password_min_length}文字以上で入力してください。`));
  if(!display_name||!email||!password||!staffCode)return redirect('/staff/signup?error='+encodeURIComponent('必須項目を入力してください。'));
  const expected=await getStaffRegistrationCode(); if(!expected||staffCode!==expected)return redirect('/staff/signup?error='+encodeURIComponent('スタッフ登録コードが正しくありません。'));
  const svc=serviceClient(); const {data:dup}=await svc.from('profiles').select('id').ilike('email',email).maybeSingle(); if(dup)return redirect('/staff/signup?error='+encodeURIComponent('このメールアドレスは既に登録されています。'));
  const {data,error}=await svc.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{display_name,phone,region:''}}); if(error||!data.user)return redirect('/staff/signup?error='+encodeURIComponent(error?.message||'登録に失敗しました。'));
  const {error:pe}=await svc.from('profiles').update({display_name,phone,role:'staff'}).eq('auth_user_id',data.user.id); if(pe)return redirect('/staff/signup?error='+encodeURIComponent(pe.message));
  const sb=supabaseServer(cookies,request); await sb.auth.signInWithPassword({email,password});
  const {data:created}=await svc.from('profiles').select('id,member_code').eq('auth_user_id',data.user.id).maybeSingle();
  await logAction({actorProfileId:created?.id,targetType:'profile',targetId:created?.id,targetMemberCode:created?.member_code,action:'staff_signup',summary:'staff registered'});
  return redirect('/staff');
};
