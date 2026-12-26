import { createServerClient } from '@supabase/ssr';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import type { AstroCookies } from 'astro';

function readRequestCookies(request: Request) {
  const header = request.headers.get('cookie') || '';
  return header.split(';').map(part => part.trim()).filter(Boolean).map(part => {
    const i = part.indexOf('=');
    if (i < 0) return { name: part, value: '' };
    return { name: part.slice(0, i), value: decodeURIComponent(part.slice(i + 1)) };
  });
}

export function supabaseServer(cookies: AstroCookies, request: Request) {
  return createServerClient(import.meta.env.PUBLIC_SUPABASE_URL, import.meta.env.PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      // AstroCookies does not expose getAll(); Supabase SSR expects the getAll/setAll interface.
      getAll() { return readRequestCookies(request); },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => cookies.set(name, value, options));
      }
    },
    global: { headers: { 'x-astro-url': request.url } }
  });
}

export function serviceClient() {
  return createSupabaseClient(import.meta.env.PUBLIC_SUPABASE_URL, import.meta.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
}

export async function requireStaff(cookies: AstroCookies, request: Request) {
  const sb = supabaseServer(cookies, request);
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return { ok: false as const, status: 401, user: null, sb };
  // profiles は RLS の影響を受けるため、認証済みユーザーの権限確認は
  // サーバー専用の service_role クライアントで行う。
  const service = serviceClient();
  const { data: profile } = await service.from('profiles').select('id,role,display_name,email,member_code,deleted_at,suspended_at').eq('auth_user_id', user.id).single();
  if (!profile || profile.deleted_at || profile.suspended_at || !['founder', 'admin', 'staff'].includes(profile.role)) return { ok: false as const, status: 403, user, sb };
  return { ok: true as const, status: 200, user, profile, sb };
}

export async function requireAdmin(cookies: AstroCookies, request: Request) {
  const a = await requireStaff(cookies, request);
  if (!a.ok) return a;
  if (!['founder','admin'].includes(a.profile.role)) return { ok: false as const, status: 403, user: a.user, sb: a.sb };
  return a;
}
