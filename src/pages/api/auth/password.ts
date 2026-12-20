export const prerender = false;
import type { APIRoute } from 'astro'; import { supabaseServer } from '../../../lib/supabase';
import {serviceClient} from '../../../lib/supabase';
import {logAction} from '../../../lib/audit';
import { getSystemSettings } from '../../../lib/settings';
export const POST:APIRoute=async({request,cookies,redirect})=>{const sb=supabaseServer(cookies,request);const {data:{user}}=await sb.auth.getUser();if(!user)return redirect('/auth/signin');const f=await request.formData();const settings=await getSystemSettings();const password=String(f.get('password')||'');const confirm=String(f.get('password_confirm')||'');if(password.length<settings.password_min_length||password!==confirm)return new Response(`パスワードが一致しないか、${settings.password_min_length}文字未満です。`,{status:400});const {error}=await sb.auth.updateUser({password});if(error)return new Response(error.message,{status:400});const svc=serviceClient();const {data:p}=await svc.from('profiles').select('id').eq('auth_user_id',user.id).maybeSingle();await logAction({actorProfileId:p?.id,action:'password_change',targetType:'profile',targetId:p?.id});return redirect('/mypage/settings?password=changed');};
