export const prerender = false;
import type { APIRoute } from 'astro';
import { requireAdmin, serviceClient } from '../../../../../lib/supabase';
import {logAction} from '../../../../../lib/audit';
export const POST: APIRoute = async ({request,cookies,redirect}) => {
  const a=await requireAdmin(cookies,request); if(!a.ok)return new Response('Forbidden',{status:a.status});
  const id=String((await request.formData()).get('id')||''); if(!id)return new Response('id required',{status:400});
  const {error}=await serviceClient().from('children').delete().eq('id',id); if(error)return new Response(error.message,{status:400}); await logAction({actorProfileId:a.profile.id,actorMemberCode:a.profile.member_code,actorRole:a.profile.role,action:'admin_child_delete',targetType:'child',targetId:id}); return redirect('/admin/members');
};
