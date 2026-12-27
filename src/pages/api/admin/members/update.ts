export const prerender = false;
import type { APIRoute } from 'astro';
import { requireAdmin, serviceClient } from '../../../../lib/supabase';
import {logAction} from '../../../../lib/audit';
import { validateGuardianFields, memberFields, validateMemberFields, fullName } from '../../../../lib/guardian';

export const POST: APIRoute = async ({ request, cookies, redirect }) => {
  const a = await requireAdmin(cookies, request);
  if (!a.ok) return new Response('Forbidden', { status: a.status });
  const f = await request.formData();
  const svc = serviceClient();
  const id = String(f.get('id'));
  const email = String(f.get('email') || '').trim();
  const display_name = fullName(f);
  const phone = String(f.get('phone') || '');
  const birth_date = String(f.get('birth_date') || '').trim();
  const guardian_name = String(f.get('guardian_name') || '').trim();
  const guardian_phone = String(f.get('guardian_phone') || '').trim();
  const region = String(f.get('region') || '');
  const role = String(f.get('role') || 'member');
  const newPassword=String(f.get('new_password')||'');
  if(role==='member'){const e=validateMemberFields(f);if(e)return new Response(e,{status:400});}
  const guardianError=role==='member' ? validateGuardianFields(birth_date,guardian_name,guardian_phone) : null;
  if(guardianError)return new Response(guardianError,{status:400});
  if(!['member','staff','admin','founder'].includes(role)) return new Response('権限が不正です。',{status:400});
  const { data: currentMember } = await svc.from('profiles').select('role').eq('id', id).maybeSingle();
  if(!currentMember || (currentMember.role==='founder' && a.profile.role!=='founder')) return new Response('権限がありません。',{status:403});
  if(newPassword && a.profile.role!=='founder') return new Response('権限がありません。',{status:403});
  if(role==='founder') {
    if(a.profile.role!=='founder') return new Response('創設者権限への変更は創設者だけが実行できます。',{status:403});
    if(currentMember?.role !== 'founder') {
      const founderPassword=String(f.get('founder_permission_password')||'');
      const {data:st}=await svc.from('system_settings').select('value_text').eq('key','founder_permission_password').maybeSingle();
      const bytes=new TextEncoder().encode(founderPassword); const digest=await crypto.subtle.digest('SHA-256',bytes); const hash=Array.from(new Uint8Array(digest)).map(b=>b.toString(16).padStart(2,'0')).join('');
      if(!founderPassword || hash!==st?.value_text) return new Response('創設者権限パスワードが正しくありません。',{status:403});
    }
  }
  const expires_at = String(f.get('expires_at') || '') || null;

  const { data: p, error: profileError } = await svc.from('profiles').select('auth_user_id,email').eq('id', id).single();
  if (profileError || !p) return new Response(profileError?.message || 'member not found', { status: 404 });
  if(email.toLowerCase()!==String(p.email||'').toLowerCase())return new Response('メール変更は安全な認証連携の実装まで停止しています。',{status:400});
  if (p.auth_user_id === a.user.id && role !== 'admin') return new Response('自分自身の管理者権限はこの画面から外せません。', { status: 400 });

  const { error } = await svc.from('profiles').update({ ...memberFields(f), display_name, email, phone, birth_date:birth_date||null, guardian_name:guardian_name||null, guardian_phone:guardian_phone||null, region, role, updated_at: new Date().toISOString() }).eq('id', id);
  if (error) return new Response(error.message, { status: 400 });

  if(newPassword){
    if(a.profile.role!=='founder') return new Response('パスワード再設定は創設者だけが実行できます。',{status:403});
    const {data:setting}=await svc.from('system_settings').select('value_int').eq('key','password_min_length').maybeSingle();
    if(newPassword.length<Number(setting?.value_int||8)) return new Response(`パスワードは${Number(setting?.value_int||8)}文字以上で入力してください。`,{status:400});
    const {error:pwError}=await svc.auth.admin.updateUserById(p.auth_user_id,{password:newPassword});
    if(pwError)return new Response(pwError.message,{status:400});
  }

  const { error: authError } = await svc.auth.admin.updateUserById(p.auth_user_id, {
    email,
    user_metadata: { display_name, phone, region, birth_date, guardian_name, guardian_phone }
  });
  if (authError) return new Response(authError.message, { status: 400 });

  await logAction({actorProfileId:a.profile.id,actorMemberCode:a.profile.member_code,actorRole:a.profile.role,action:'admin_member_update',targetType:'profile',targetId:id,summary:`role=${role}`});
  return redirect('/admin/members');
};
