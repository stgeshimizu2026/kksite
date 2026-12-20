export const prerender = false;
import type { APIRoute } from 'astro'; import {supabaseServer} from '../../../lib/supabase'; import {logByUserId} from '../../../lib/audit';
export const POST: APIRoute = async ({request,cookies,redirect}) => { const sb=supabaseServer(cookies,request); const {data:{user}}=await sb.auth.getUser(); if(user) await logByUserId(user.id,{action:'logout',targetType:'profile'}); await sb.auth.signOut(); return redirect('/'); };
