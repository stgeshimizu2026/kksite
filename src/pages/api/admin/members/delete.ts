export const prerender = false;
import type { APIRoute } from 'astro';
import { requireAdmin, serviceClient } from '../../../../lib/supabase';
import {logAction} from '../../../../lib/audit';

export const POST: APIRoute = async ({ request, cookies, redirect }) => {
  const a = await requireAdmin(cookies, request);
  if (!a.ok) return new Response('Forbidden', { status: a.status });
  const f = await request.formData();
  const id = String(f.get('id') || '');
  const svc = serviceClient();
  const { data: p, error: findError } = await svc.from('profiles').select('auth_user_id,family_group_id').eq('id', id).single();
  if (findError || !p) return new Response(findError?.message || 'member not found', { status: 404 });
  if (p.auth_user_id === a.user.id) return new Response('現在ログインしている管理者自身は削除できません。', { status: 400 });

  const {error}=await svc.from('profiles').update({deleted_at:new Date().toISOString()}).eq('id',id).eq('role','member'); if(error)return new Response(error.message,{status:400}); await logAction({actorProfileId:a.profile.id,action:'member_delete',targetType:'profile',targetId:id}); return redirect('/admin/members',303);
};
