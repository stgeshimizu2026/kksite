export const prerender = false;
import type { APIRoute } from 'astro'; import { supabaseServer } from '../../../lib/supabase';
export const POST:APIRoute=async({request,cookies,redirect})=>{const sb=supabaseServer(cookies,request);const {data:{user}}=await sb.auth.getUser();if(!user?.email)return redirect('/mypage/settings');const {error}=await sb.auth.resend({type:'signup',email:user.email});if(error)return new Response(error.message,{status:400});return new Response('<h1>確認メールを送信しました</h1><p><a href="/mypage/settings">設定へ戻る</a></p>',{headers:{'content-type':'text/html; charset=utf-8'}});};
