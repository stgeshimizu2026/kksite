export const prerender=false;
import type {APIRoute} from 'astro';
import {requireAdmin,serviceClient} from '../../../lib/supabase';
export const POST:APIRoute=async({request,cookies,redirect})=>{
 const a=await requireAdmin(cookies,request);if(!a.ok||request.headers.get('origin')!==new URL(request.url).origin)return new Response('Forbidden',{status:403});
 const f=await request.formData();const amount=Number(f.get('amount'));const reason=String(f.get('reason')||'').trim();
 if(!f.get('amount')||!Number.isInteger(amount)||amount<0||amount>2147483647||!reason||reason.length>500)return new Response('入力内容を確認してください',{status:400});
 const {error}=await serviceClient().rpc('adjust_membership_payment',{p_id:f.get('payment_id'),p_actor:a.profile.id,p_reason:reason,p_amount:amount,p_adjustment:f.get('adjustment_id')});
 if(error)console.error('payment adjustment failed',error.code);
 return redirect('/admin/payments?code='+encodeURIComponent(String(f.get('code')||''))+(error?'&error=1':'&cancelled=1'),303);
};
