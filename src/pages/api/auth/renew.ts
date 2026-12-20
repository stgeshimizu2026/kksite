export const prerender = false;
import type { APIRoute } from 'astro';
import { serviceClient, supabaseServer } from '../../../lib/supabase';
import { canRenew, renewedExpiration, getSystemSettings } from '../../../lib/settings';

export const POST: APIRoute = async ({request,cookies,redirect}) => {
  const sb=supabaseServer(cookies,request);
  const svc=serviceClient();
  const f=await request.formData();
  const identifier=String(f.get('identifier')||'').trim();
  const password=String(f.get('password')||'');
  if(!identifier||!password)return redirect('/auth/renew?error='+encodeURIComponent('会員IDまたはメールアドレスとパスワードを入力してください。'));

  let email=identifier.toLowerCase();
  if(!identifier.includes('@')){
    const {data:profile}=await svc.from('profiles').select('email').eq('member_code',identifier.toUpperCase()).maybeSingle();
    if(!profile?.email)return redirect('/auth/renew?error='+encodeURIComponent('会員IDが見つかりません。'));
    email=profile.email;
  }
  const {error}=await sb.auth.signInWithPassword({email,password});
  if(error)return redirect('/auth/renew?error='+encodeURIComponent('本人確認に失敗しました。会員ID・メールアドレスとパスワードを確認してください。'));
  const u=(await sb.auth.getUser()).data.user;
  if(!u){await sb.auth.signOut();return redirect('/auth/renew?error='+encodeURIComponent('本人確認に失敗しました。'));}
  const {data:p}=await svc.from('profiles').select('id,role,expires_at').eq('auth_user_id',u.id).maybeSingle();
  const settings=await getSystemSettings();
  if(!p||p.role!=='member'){await sb.auth.signOut();return redirect('/auth/renew?error='+encodeURIComponent('会員更新の対象ではありません。'));}
  if(!canRenew(p.expires_at,settings.membership_renewal_notice_days)){await sb.auth.signOut();return redirect('/auth/renew?error='+encodeURIComponent('現在は会員更新できる期間ではありません。管理者へお問い合わせください。'));}
  const expires=renewedExpiration(new Date());
  const {error:updateError}=await svc.from('profiles').update({expires_at:expires,updated_at:new Date().toISOString()}).eq('id',p.id);
  await sb.auth.signOut();
  if(updateError)return redirect('/auth/renew?error='+encodeURIComponent('会員更新に失敗しました。'));
  return redirect('/auth/signin?message='+encodeURIComponent(`会員更新が完了しました。新しい有効期限は${expires}です。ログインしてください。`));
};
