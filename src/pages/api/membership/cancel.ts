export const prerender=false;
import type {APIRoute} from 'astro';
import {requireAdmin,serviceClient} from '../../../lib/supabase';
export const POST:APIRoute=async({request,cookies,redirect})=>{
 const a=await requireAdmin(cookies,request);if(!a.ok||request.headers.get('origin')!==new URL(request.url).origin)return new Response('Forbidden',{status:403});
 const f=await request.formData();const reason=String(f.get('reason')||'').trim();const id=String(f.get('payment_id')||'');const code=String(f.get('code')||'');
 if(!reason||reason.length>500||!/^[0-9a-f-]{36}$/i.test(id))return new Response('入力内容を確認してください',{status:400});
 const {error}=await serviceClient().rpc(f.get('operation')==='refund'?'refund_membership_payment':'cancel_membership_payment',{p_id:id,p_actor:a.profile.id,p_reason:reason});
 if(error)console.error('payment cancellation failed',error.code);
 return redirect('/admin/payments?code='+encodeURIComponent(code)+(error?'&error=1':'&cancelled=1'),303);
};
