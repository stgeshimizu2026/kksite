export const prerender = false;
import type {APIRoute} from 'astro';
import {requireAdmin,serviceClient} from '../../../lib/supabase';
export const POST:APIRoute=async({request,cookies,redirect})=>{
 const a=await requireAdmin(cookies,request);if(!a.ok)return new Response('Forbidden',{status:a.status});
 if(request.headers.get('origin')!==new URL(request.url).origin)return new Response('Forbidden',{status:403});
 const f=await request.formData();const amount=Number(f.get('amount')),purpose=String(f.get('purpose')),status=String(f.get('result'));
 if(!Number.isSafeInteger(amount)||amount<1||amount>1000000||!['join','renew','upgrade','event'].includes(purpose)||!['succeeded','failed','cancelled','pending'].includes(status))return new Response('入力が不正です',{status:400});
 const {error}=await serviceClient().from('payment_test_orders').insert({amount,purpose,status,actor_id:a.profile.id});if(error)return new Response('試験履歴の保存に失敗しました。DB設定を確認してください。',{status:500});return redirect('/admin/payment-test',303);
};
