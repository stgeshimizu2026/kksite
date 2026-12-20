import { createHmac, timingSafeEqual } from 'node:crypto';
import { serviceClient } from './supabase';

export function todayJST() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}
function secret() { const value = import.meta.env.MEMBER_QR_SECRET || import.meta.env.SUPABASE_SERVICE_ROLE_KEY; if (!value) throw new Error('MEMBER_QR_SECRET is not configured'); return value; }
function base64url(value:string){return Buffer.from(value,'utf8').toString('base64url');}
function sign(value:string){return createHmac('sha256',secret()).update(value).digest('base64url');}
export function createPersonQrToken(kind:'member'|'child', memberCode:string){const payload=base64url(JSON.stringify({kind,memberCode}));return `${payload}.${sign(payload)}`;}
export function createMemberQrToken(memberCode:string){return createPersonQrToken('member',memberCode);}
export function createChildQrToken(memberCode:string){return createPersonQrToken('child',memberCode);}
export function verifyMemberQrToken(token:string){
  const [payload,signature]=token.split('.'); if(!payload||!signature)return {ok:false as const,reason:'invalid'};
  const expected=sign(payload); const a=Buffer.from(signature),b=Buffer.from(expected); if(a.length!==b.length||!timingSafeEqual(a,b))return {ok:false as const,reason:'invalid'};
  try{const data=JSON.parse(Buffer.from(payload,'base64url').toString('utf8')) as {kind?:'member'|'child';memberCode?:string}; if(!data.memberCode)return {ok:false as const,reason:'invalid'}; return {ok:true as const,kind:data.kind||'member',memberCode:data.memberCode};}catch{return {ok:false as const,reason:'invalid'};}
}
export async function getProfileByMemberCode(memberCode:string){const sb=serviceClient();const {data}=await sb.from('profiles').select('member_code,display_name,email,phone,region,expires_at,membership_tier,deleted_at').eq('member_code',memberCode).maybeSingle();return data;}
export async function getChildByMemberCode(memberCode:string){const sb=serviceClient();const {data}=await sb.from('children').select('id,member_code,name,birth_date,profile_id,expires_at').eq('member_code',memberCode).maybeSingle();return data;}
