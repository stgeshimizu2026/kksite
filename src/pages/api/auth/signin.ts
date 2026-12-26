export const prerender = false;
import type { APIRoute } from 'astro';
import { serviceClient, supabaseServer } from '../../../lib/supabase';
import {logByUserId} from '../../../lib/audit';
import {getSystemSettings, daysUntilDate} from '../../../lib/settings';

export const POST: APIRoute = async ({ request, cookies, redirect }) => {
  const sb = supabaseServer(cookies, request);
  const service = serviceClient();
  const f = await request.formData();
  const identifier = String(f.get('identifier') || '').trim();
  const password = String(f.get('password') || '');

  if (!identifier || !password) {
    return redirect('/auth/signin?error=' + encodeURIComponent('会員IDまたはメールアドレスとパスワードを入力してください。'));
  }

  // 会員ID(A-12345)でもログインできるように、まずprofilesからメールアドレスを取得する。
  let email = identifier.toLowerCase();
  if (!identifier.includes('@')) {
    const { data: profile } = await service
      .from('profiles')
      .select('email')
      .eq('member_code', identifier.toUpperCase())
      .maybeSingle();
    if (!profile?.email) {
      return redirect('/auth/signin?error=' + encodeURIComponent('会員IDが見つかりません。会員IDまたはメールアドレスを確認してください。'));
    }
    email = profile.email;
  }

  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) {
    return redirect('/auth/signin?error=' + encodeURIComponent('ログインできませんでした。会員ID・メールアドレスとパスワードを確認してください。'));
  }
  const signedInUser = (await sb.auth.getUser()).data.user!;
  const {data: signedProfile}=await service.from('profiles').select('id,expires_at,role,deleted_at').eq('auth_user_id',signedInUser.id).maybeSingle();
  const settings=await getSystemSettings();
  const days=daysUntilDate(signedProfile?.expires_at);
  if(!signedProfile || signedProfile.deleted_at){
    await sb.auth.signOut();
    return redirect('/auth/signin?error='+encodeURIComponent(`有効期限が切れてから${settings.login_grace_days}日を経過しているためログインできません。`)+'&renew=1');
  }
  await logByUserId(signedInUser.id,{action:'login',targetType:'profile'});
  if (signedProfile?.role === 'founder' || signedProfile?.role === 'admin') return redirect('/admin');
  if (signedProfile?.role === 'staff') return redirect('/staff');
  return redirect('/mypage');
};
