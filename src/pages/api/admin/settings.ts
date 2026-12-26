export const prerender = false;
import type { APIRoute } from 'astro';
import { requireAdmin, serviceClient } from '../../../lib/supabase';
import {logAction} from '../../../lib/audit';
const keys=['membership_renewal_notice_days','monthly_event_limit','monthly_planetarium_limit','password_min_length','login_grace_days','event_view_after_expiry_months','membership_post_expiry_months'] as const;
export const POST:APIRoute=async({request,cookies,redirect})=>{
  const a=await requireAdmin(cookies,request); if(!a.ok)return new Response('Forbidden',{status:a.status});
  const f=await request.formData();
  const founderPassword=String(f.get('founder_permission_password')||'');
  const staffCode=f.get('staff_registration_code');
  const svc=serviceClient();

  // 創設者権限パスワードのフォームは、このパスワードだけを送信するため、
  // 通常の各種設定フォームの必須項目を再検証しない。
  if(founderPassword){
    if(a.profile.role!=='founder') return new Response('創設者権限パスワードを変更できるのは創設者だけです。',{status:403});
    if(founderPassword.length<8) return new Response('創設者権限パスワードは8文字以上にしてください。',{status:400});
    const bytes=new TextEncoder().encode(founderPassword); const digest=await crypto.subtle.digest('SHA-256',bytes); const hash=Array.from(new Uint8Array(digest)).map(b=>b.toString(16).padStart(2,'0')).join('');
    const {error}=await svc.from('system_settings').upsert({key:'founder_permission_password',value_int:0,value_text:hash,updated_at:new Date().toISOString()},{onConflict:'key'});
    if(error)return new Response(error.message,{status:400});
    await logAction({actorProfileId:a.profile.id,actorMemberCode:a.profile.member_code,actorRole:a.profile.role,action:'founder_permission_password_update',targetType:'system_settings',summary:'創設者権限パスワードを変更'});
    return redirect('/admin/settings?saved=1');
  }

  if(staffCode!==null){
    if(a.profile.role!=='founder' && a.profile.role!=='admin') return new Response('スタッフ登録コードを変更できる権限がありません。',{status:403});
    const code=String(staffCode||'').trim();
    if(!code) return new Response('スタッフ登録コードを入力してください。',{status:400});
    const {error}=await svc.from('system_settings').upsert({key:'staff_registration_code',value_int:0,value_text:code,updated_at:new Date().toISOString()},{onConflict:'key'});
    if(error)return new Response(error.message,{status:400});
    await logAction({actorProfileId:a.profile.id,actorMemberCode:a.profile.member_code,actorRole:a.profile.role,action:'staff_registration_code_update',targetType:'system_settings',summary:'スタッフ登録コードを変更'});
    return redirect('/admin/settings?saved=1');
  }

  const values:any={};
  for(const key of keys){const n=Number(f.get(key)); if(!Number.isInteger(n)||n<0)return new Response(`${key} の値が不正です。`,{status:400}); values[key]=n;}
  if(!f.has("membership_post_expiry_months")||values.membership_post_expiry_months>12)return new Response("更新待ち期間は0～12か月です。",{status:400});
  if(values.event_view_after_expiry_months>12||!f.has('event_view_after_expiry_months'))return new Response('閲覧期間は0～12か月です。',{status:400});
  if(values.monthly_event_limit<1)return new Response('月間イベント予約上限は1以上にしてください。',{status:400});
  if(values.monthly_planetarium_limit<1)return new Response('月間プラネタリウム予約上限は1以上にしてください。',{status:400});
  if(values.password_min_length<6)return new Response('パスワード必要文字数は6以上にしてください。',{status:400});
  for(const key of keys){const {error}=await svc.from('system_settings').upsert({key,value_int:values[key],updated_at:new Date().toISOString()},{onConflict:'key'}); if(error)return new Response(error.message,{status:400});}
  await logAction({actorProfileId:a.profile.id,actorMemberCode:a.profile.member_code,actorRole:a.profile.role,action:'settings_update',targetType:'system_settings',summary:JSON.stringify(values)});
  return redirect('/admin/settings?saved=1');
};
