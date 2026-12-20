import type { APIRoute } from 'astro';
import { supabaseServer, serviceClient } from '../../../lib/supabase';
import { canRenew, renewedExpiration, getSystemSettings, daysUntilDate } from '../../../lib/settings';
import {logAction} from '../../../lib/audit';
export const POST: APIRoute = async ({request,cookies,redirect}) => {
  const sb=supabaseServer(cookies,request); const {data:{user}}=await sb.auth.getUser(); if(!user)return redirect('/auth/signin');
  const svc=serviceClient(); const {data:p}=await svc.from('profiles').select('id,role,expires_at').eq('auth_user_id',user.id).single();
  const settings=await getSystemSettings(); if(!p||p.role!=='member')return new Response('会員更新の対象ではありません。',{status:403});
  const f=await request.formData(); if(String(f.get('confirm')||'')!=='1')return new Response('更新確認が必要です。',{status:400});
  const childId=String(f.get('child_id')||'').trim();
  if(childId){
    const {data:c}=await svc.from('children').select('id,name,expires_at').eq('id',childId).eq('profile_id',p.id).maybeSingle();
    if(!c)return new Response('子ども会員が見つかりません。',{status:404});
    const days=daysUntilDate(c.expires_at);
    if(!canRenew(c.expires_at,settings.membership_renewal_notice_days)||days===null||days>settings.membership_renewal_notice_days)return new Response('現在は子ども会員を更新できる期間ではありません。',{status:400});
    const expires=renewedExpiration(new Date()); const {error}=await svc.from('children').update({expires_at:expires,updated_at:new Date().toISOString()}).eq('id',c.id).eq('profile_id',p.id);
    if(error)return new Response(error.message,{status:400});
    await logAction({actorProfileId:p.id,action:'child_membership_renew',targetType:'child',targetId:c.id,summary:`expires_at=${expires}`});
    return redirect('/mypage?renewed_child=1');
  }
  const days=daysUntilDate(p.expires_at);
  if(!canRenew(p.expires_at, settings.membership_renewal_notice_days) || days===null || days>settings.membership_renewal_notice_days)return new Response('現在は会員更新できる期間ではありません。',{status:400});
  const expires=renewedExpiration(new Date()); const {error}=await svc.from('profiles').update({expires_at:expires,updated_at:new Date().toISOString()}).eq('id',p.id);
  if(error)return new Response(error.message,{status:400});
  await logAction({actorProfileId:p.id,action:'membership_renew',targetType:'profile',targetId:p.id,summary:`expires_at=${expires}`});
  return redirect('/mypage?renewed=1');
};