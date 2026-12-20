export const prerender = false;
import type { APIRoute } from 'astro';
import { requireAdmin, serviceClient } from '../../../../../lib/supabase';
import { expirationFromRegistration, newRandomMemberCode } from '../../../../../lib/settings';
import {logAction} from '../../../../../lib/audit';
export const POST: APIRoute = async ({request,cookies,redirect}) => {
  const a=await requireAdmin(cookies,request); if(!a.ok)return new Response('Forbidden',{status:a.status});
  const f=await request.formData(); const profile_id=String(f.get('profile_id')||''); const name=String(f.get('name')||'').trim(); const birth_date=String(f.get('birth_date')||'');
  if(!profile_id||!name||!birth_date)return new Response('入力不足',{status:400});
  const svc=serviceClient(); const {data:p}=await svc.from('profiles').select('id,family_group_id').eq('id',profile_id).single(); if(!p)return new Response('会員が見つかりません。',{status:404});
  const {error}=await svc.from('children').insert({profile_id:p.id,family_group_id:p.family_group_id,member_code:newRandomMemberCode(),name,birth_date,expires_at:expirationFromRegistration(new Date())});
  if(error)return new Response(error.message,{status:400}); await logAction({actorProfileId:a.profile.id,actorMemberCode:a.profile.member_code,actorRole:a.profile.role,action:'admin_child_create',targetType:'child',targetId:profile_id,summary:`name=${name}`}); return redirect('/admin/members');
};
