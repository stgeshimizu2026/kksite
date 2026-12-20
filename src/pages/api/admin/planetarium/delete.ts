export const prerender = false;
import type {APIRoute} from 'astro';
import {requireAdmin,serviceClient} from '../../../../lib/supabase';
import {logAction} from '../../../../lib/audit';
export const POST:APIRoute=async({request,cookies,redirect})=>{const a=await requireAdmin(cookies,request);if(!a.ok)return new Response('Forbidden',{status:a.status});const f=await request.formData();const id=String(f.get('id')||'');if(!id)return new Response('IDがありません。',{status:400});const {error}=await serviceClient().from('planetarium_programs').delete().eq('id',id);if(error)return new Response(error.message,{status:400});await logAction({actorProfileId:a.profile.id,actorMemberCode:a.profile.member_code,actorRole:a.profile.role,action:'planetarium_program_delete',targetType:'planetarium_program',targetId:id});return redirect('/admin/planetarium');};
