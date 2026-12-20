import type { APIRoute } from 'astro';
import { supabaseServer, serviceClient } from '../../../lib/supabase';
import {logAction} from '../../../lib/audit';

export const POST:APIRoute=async({request,cookies,redirect})=>{
  const sb=supabaseServer(cookies,request);
  const {data:{user}}=await sb.auth.getUser();
  if(!user)return redirect('/auth/signin');

  const f=await request.formData();
  const service=serviceClient();
  const {error}=await service.from('profiles').update({
    display_name:String(f.get('display_name')||''),
    phone:String(f.get('phone')||''),
    region:String(f.get('region')||''),
    updated_at:new Date().toISOString()
  }).eq('auth_user_id',user.id);

  if(error)return new Response(error.message,{status:400});
  const {data:prof}=await service.from('profiles').select('id').eq('auth_user_id',user.id).maybeSingle();
  await logAction({actorProfileId:prof?.id,action:'profile_update',targetType:'profile',targetId:prof?.id});
  return redirect('/mypage/profile');
};
