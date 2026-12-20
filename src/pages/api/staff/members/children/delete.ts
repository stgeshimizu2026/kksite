export const prerender = false;
import type { APIRoute } from 'astro';
import { requireStaff, serviceClient } from '../../../../../lib/supabase';
export const POST:APIRoute=async({request,cookies,redirect})=>{const a=await requireStaff(cookies,request);if(!a.ok)return new Response('Forbidden',{status:a.status});const f=await request.formData();const id=String(f.get('id')||'');if(!id)return new Response('id required',{status:400});const {error}=await serviceClient().from('children').delete().eq('id',id);if(error)return new Response(error.message,{status:400});return redirect('/staff/members');};
