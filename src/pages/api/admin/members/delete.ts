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

  return new Response('履歴保持のため会員削除を停止しています。退会処理の実装完了後に利用できます。',{status:409});
};
