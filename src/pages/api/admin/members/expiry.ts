export const prerender = false;
import type { APIRoute } from 'astro';
import { requireAdmin, serviceClient } from '../../../../lib/supabase';
export const POST: APIRoute = async ({request,cookies,redirect}) => {
 const a=await requireAdmin(cookies,request);
 if(!a.ok)return new Response('Forbidden',{status:a.status});
 const f=await request.formData();
 const id=String(f.get('id')||''), expected=String(f.get('expected')||''), expiry=String(f.get('expiry')||''), reason=String(f.get('reason')||'').trim();
 const valid=(s:string)=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&s>='1900-01-01'&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)||!valid(expected)||!valid(expiry)||expected===expiry||!reason||reason.length>500)return redirect('/admin/members?expiry_result=invalid',303);
 const {error}=await serviceClient().rpc('adjust_member_expiry',{p_actor:a.profile.id,p_target:id,p_expected:expected,p_expiry:expiry,p_reason:reason});
 return redirect('/admin/members?expiry_result='+ (error?'failed':'ok'),303);
};
