export const prerender = false;
import type { APIRoute } from 'astro';
import { requireAdmin, serviceClient } from '../../../../../lib/supabase';
import {logAction} from '../../../../../lib/audit';
export const POST: APIRoute = async ({request,cookies,redirect}) => {
  const a=await requireAdmin(cookies,request); if(!a.ok)return new Response('Forbidden',{status:a.status});
  const f=await request.formData(); const id=String(f.get('id')||''); const name=String(f.get('name')||'').trim(); const birth_date=String(f.get('birth_date')||''); const expires_at=String(f.get('expires_at')||'')||null;
  if(!id||!name||!birth_date)return new Response('入力不足',{status:400});
  const {error}=await serviceClient().from('children').update({name,birth_date,expires_at,updated_at:new Date().toISOString()}).eq('id',id);
  if(error)return new Response(error.message,{status:400}); await logAction({actorProfileId:a.profile.id,actorMemberCode:a.profile.member_code,actorRole:a.profile.role,action:'admin_child_update',targetType:'child',targetId:id,summary:`name=${name}`}); return redirect('/admin/members');
};
