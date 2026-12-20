import type { APIRoute } from 'astro';
import { serviceClient, supabaseServer } from '../../../lib/supabase';
import {logAction} from '../../../lib/audit';
import { getSystemSettings, expirationFromRegistration, newRandomMemberCode } from '../../../lib/settings';

function errorRedirect(message: string) {
  return `/auth/signup?error=${encodeURIComponent(message)}`;
}

export const POST: APIRoute = async ({ request, cookies, redirect }) => {
  const sb = supabaseServer(cookies, request);
  const service = serviceClient();
  const f = await request.formData();
  const email = String(f.get('email') || '').trim().toLowerCase();
  const password = String(f.get('password') || '');
  const displayName = String(f.get('display_name') || '').trim();
  const phone = String(f.get('phone') || '').trim();
  const region = String(f.get('region') || '').trim();
  const names = f.getAll('child_name').map(String);
  const birthDates = f.getAll('child_birth_date').map(String);
  const children = names.map((name, i) => ({ name: name.trim(), birth_date: birthDates[i] || '' })).filter(c => c.name && c.birth_date);

  const settings = await getSystemSettings();
  if (!email || !password || !displayName) return redirect(errorRedirect('氏名、メールアドレス、パスワードは必須です。'));
  if (password.length < settings.password_min_length) return redirect(errorRedirect(`パスワードは${settings.password_min_length}文字以上で入力してください。`));

  // 画面上の事前チェック。Authだけでなくprofilesも確認する。
  const { data: duplicate } = await service.from('profiles').select('id').ilike('email', email).maybeSingle();
  if (duplicate) return redirect(errorRedirect('このメールアドレスは既に登録されています。別のメールアドレスを入力してください。'));

  const { data, error } = await sb.auth.signUp({
    email,
    password,
    options: { data: { display_name: displayName, phone, region } }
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
  if (!profile) {
    const memberCode = newRandomMemberCode();
    const groupCode = `F-${crypto.randomUUID().replaceAll('-', '').slice(0, 10).toUpperCase()}`;
    const { data: group, error: groupError } = await service.from('family_groups').insert({ group_code: groupCode }).select('id').single();
    if (groupError || !group) return redirect(errorRedirect(`会員情報の作成に失敗しました: ${groupError?.message || '家族グループを作成できませんでした'}`));
    const { data: created, error: profileError } = await service.from('profiles').insert({
      auth_user_id: data.user.id, email, display_name: displayName, phone, region,
      member_code: memberCode, family_group_id: group.id, expires_at: expirationFromRegistration(new Date())
    }).select('id,family_group_id,member_code').single();
    if (profileError || !created) return redirect(errorRedirect(`会員情報の作成に失敗しました: ${profileError?.message || 'profile not found'}`));
    await service.from('family_groups').update({ owner_profile_id: created.id }).eq('id', group.id);
    profile = created;
  } else if (!profile.member_code) {
    const memberCode = newRandomMemberCode();
    const { data: updated } = await service.from('profiles').update({ member_code: memberCode }).eq('id', profile.id).select('id,family_group_id,member_code').single();
    if (updated) profile = updated;
  }

  if (children.length && profile) {
    const rows = children.map(c => ({
      profile_id: profile!.id,
      family_group_id: profile!.family_group_id,
      member_code: newRandomMemberCode(),
      name: c.name,
      birth_date: c.birth_date,
      expires_at: expirationFromRegistration(new Date())
    }));
    const { error: childError } = await service.from('children').insert(rows);
    if (childError) return redirect(errorRedirect(`子ども情報の登録に失敗しました: ${childError.message}`));
  }

  if(profile) await logAction({actorProfileId:profile.id,action:'member_signup',targetType:'profile',targetId:profile.id,targetMemberCode:profile.member_code});
  return data.session
    ? redirect('/mypage')
    : redirect('/auth/signin?message=' + encodeURIComponent('会員登録が完了しました。確認メールが届く設定の場合は、メールアドレスを認証してからログインしてください。'));
};
