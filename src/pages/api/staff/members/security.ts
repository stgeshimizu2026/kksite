export const prerender=false;
import type {APIRoute} from 'astro';
import {requireStaff,serviceClient} from '../../../../lib/supabase';
import {logAction} from '../../../../lib/audit';
import {randomBytes} from 'node:crypto';
export const POST:APIRoute=async({request,cookies,redirect})=>{
 const a=await requireStaff(cookies,request);if(!a.ok)return new Response('Forbidden',{status:403});
 const f=await request.formData(),code=String(f.get('code')||''),action=String(f.get('action')||''),reason=String(f.get('reason')||'').trim();
 if(!reason||reason.length>500||!['suspend','resume','reissue'].includes(action))return new Response('操作と理由を確認してください。',{status:400});
 if(action==='resume'&&a.profile.role==='staff')return new Response('管理者に依頼してください。',{status:403});
 const svc=serviceClient();const patch=action==='reissue'?{qr_nonce:randomBytes(32).toString('hex')}: {suspended_at:action==='suspend'?new Date().toISOString():null};
 const {data,error}=await svc.from('profiles').update(patch).eq('member_code',code).eq('role','member').is('deleted_at',null).select('id').single();
 if(error||!data)return new Response('更新できませんでした。',{status:400});
 await logAction({actorProfileId:a.profile.id,actorMemberCode:a.profile.member_code,actorRole:a.profile.role,targetMemberCode:code,action:'member_'+action,targetType:'profile',targetId:data.id,summary:reason});
 return redirect(f.get('return_to')==='admin'&&a.profile.role!=='staff'?'/admin/members?q='+encodeURIComponent(code):'/staff/members?code='+encodeURIComponent(code),303);
};
