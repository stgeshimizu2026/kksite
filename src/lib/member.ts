import { createHmac, timingSafeEqual } from 'node:crypto';
import { serviceClient } from './supabase';

export function todayJST() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}
function secret(){const v=process.env.MEMBER_QR_SECRET || import.meta.env.MEMBER_QR_SECRET;if(!v||v.length<32)throw new Error('MEMBER_QR_SECRET requires at least 32 characters');return v;}
function sign(value:string){return createHmac('sha256',secret()).update(value).digest('base64url');}
export function createMemberQrToken(nonce:string){if(!/^[0-9a-f]{64}$/.test(nonce))throw new Error('QR_NONCE_INVALID');return `v15.${nonce}.${sign(nonce)}`;}
export function createChildQrToken(_code:string){return '';}
export async function verifyMemberQrToken(token:string){
 const bad={ok:false as const,reason:'invalid'};const parts=token.split('.');if(parts.length!==3||parts[0]!=='v15'||! /^[0-9a-f]{64}$/.test(parts[1]))return bad;
 let expected:string;try{expected=sign(parts[1]);}catch{console.error('member QR verification: secret unavailable');return bad;}const a=Buffer.from(parts[2]),b=Buffer.from(expected);if(a.length!==b.length||!timingSafeEqual(a,b))return bad;
 const {data:p,error}=await serviceClient().from('profiles').select('member_code,role,membership_tier,expires_at,deleted_at,suspended_at').eq('qr_nonce',parts[1]).maybeSingle();
 if(error||!p||p.role!=='member'||!['annual','friends'].includes(p.membership_tier)||p.deleted_at||p.suspended_at||!p.expires_at||p.expires_at<todayJST())return bad;
 return {ok:true as const,kind:'member' as 'member'|'child',memberCode:p.member_code};
}
export async function getProfileByMemberCode(memberCode:string){const sb=serviceClient();const {data}=await sb.from('profiles').select('member_code,display_name,email,phone,region,expires_at,membership_tier,deleted_at').eq('member_code',memberCode).maybeSingle();return data;}
export async function getChildByMemberCode(memberCode:string){const sb=serviceClient();const {data}=await sb.from('children').select('id,member_code,name,birth_date,profile_id,expires_at').eq('member_code',memberCode).maybeSingle();return data;}
