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

  // profiles を先に削除する。Auth側のFKが on delete set null のため、Authだけ削除すると
  // profilesが残ってしまうので、会員情報・子ども・応募も確実に削除する。
  const { error: profileError } = await svc.from('profiles').delete().eq('id', id);
  if (profileError) return new Response(profileError.message, { status: 400 });
  if (p.family_group_id) await svc.from('family_groups').delete().eq('id', p.family_group_id);
  if (p.auth_user_id) {
    const { error } = await svc.auth.admin.deleteUser(p.auth_user_id);
    if (error) return new Response(error.message, { status: 400 });
  }
  await logAction({actorProfileId:a.profile.id,actorMemberCode:a.profile.member_code,actorRole:a.profile.role,action:'admin_member_delete',targetType:'profile',targetId:id,summary:'member deleted'});
  return redirect('/admin/members');
};
