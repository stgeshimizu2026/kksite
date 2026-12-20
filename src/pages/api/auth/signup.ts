export const prerender = false;
import type { APIRoute } from 'astro';
import { serviceClient, supabaseServer } from '../../../lib/supabase';
import {logAction} from '../../../lib/audit';
import { getSystemSettings, expirationFromRegistration, newRandomMemberCode } from '../../../lib/settings';
import { validateGuardianFields, memberFields, validateMemberFields, fullName } from '../../../lib/guardian';

function errorRedirect(message: string) {
  return `/auth/signup?error=${encodeURIComponent(message)}`;
}

export const POST: APIRoute = async ({ request, cookies, redirect }) => {
  const sb = supabaseServer(cookies, request);
  const service = serviceClient();
  const f = await request.formData();
  const email = String(f.get('email') || '').trim().toLowerCase();
  const password = String(f.get('password') || '');
  const displayName = fullName(f);
  const phone = String(f.get('phone') || '').trim();
  const birthDate = String(f.get('birth_date') || '').trim();
  const guardianName = String(f.get('guardian_name') || '').trim();
  const guardianPhone = String(f.get('guardian_phone') || '').trim();
  const region = String(f.get('region') || '').trim();

  const settings = await getSystemSettings();
  if (!email || !password || !displayName) return redirect(errorRedirect('氏名、メールアドレス、パスワードは必須です。'));
  const fieldsError=validateMemberFields(f); if(fieldsError)return redirect(errorRedirect(fieldsError));
  const guardianError = validateGuardianFields(birthDate, guardianName, guardianPhone);
  if (guardianError) return redirect(errorRedirect(guardianError));
  if (password.length < settings.password_min_length) return redirect(errorRedirect(`パスワードは${settings.password_min_length}文字以上で入力してください。`));

  // 画面上の事前チェック。Authだけでなくprofilesも確認する。
  const { data: duplicate } = await service.from('profiles').select('id').ilike('email', email).maybeSingle();
  if (duplicate) return redirect(errorRedirect('このメールアドレスは既に登録されています。別のメールアドレスを入力してください。'));

  const { data, error } = await sb.auth.signUp({
    email,
    password,
    options: { data: { display_name: displayName, phone, region, birth_date: birthDate, guardian_name: guardianName, guardian_phone: guardianPhone } }
  });
  if (error) {
    const message = /already|registered|exists/i.test(error.message)
      ? 'このメールアドレスは既に登録されています。ログイン画面からログインしてください。'
      : `会員登録に失敗しました: ${error.message}`;
    return redirect(errorRedirect(message));
  }
  if (!data.user) return redirect(errorRedirect('会員登録に失敗しました。'));
  // Supabaseのメール列挙保護が有効な場合、重複メールでもエラーを返さず
  // identitiesが空のユーザーを返すことがあるため、ここでも明示的に拒否する。
  if (data.user.identities && data.user.identities.length === 0) {
    return redirect(errorRedirect('このメールアドレスは既に登録されています。ログイン画面からログインしてください。'));
  }

  // 通常はDBトリガーでprofiles/family_groupsが作成される。
  // テスト環境などでトリガーが無い場合にも会員登録を完了できるよう、存在確認後に補完する。
  let { data: profile } = await service.from('profiles').select('id,family_group_id,member_code').eq('auth_user_id', data.user.id).maybeSingle();
  if (!profile) return redirect(errorRedirect('会員情報を作成できませんでした。管理者にお問い合わせください。'));
  else {
    const { error: profileUpdateError } = await service.from('profiles').update({ ...memberFields(f), birth_date: birthDate, guardian_name: guardianName || null, guardian_phone: guardianPhone || null, phone, region, display_name: displayName, updated_at: new Date().toISOString() }).eq('id', profile.id);
    if (profileUpdateError) return redirect(errorRedirect(`会員情報の保存に失敗しました: ${profileUpdateError.message}`));
    if (!profile.member_code) {
    const memberCode = newRandomMemberCode();
    const { data: updated } = await service.from('profiles').update({ member_code: memberCode }).eq('id', profile.id).select('id,family_group_id,member_code').single();
      if (updated) profile = updated;
    }
  }


  if(profile) await logAction({actorProfileId:profile.id,action:'member_signup',targetType:'profile',targetId:profile.id,targetMemberCode:profile.member_code});
  return data.session
    ? redirect('/mypage')
    : redirect('/auth/signin?message=' + encodeURIComponent('会員登録が完了しました。確認メールが届く設定の場合は、メールアドレスを認証してからログインしてください。'));
};
