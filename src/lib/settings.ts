import { serviceClient } from './supabase';

export const DEFAULT_SETTINGS = {
  membership_renewal_notice_days: 60,
  membership_post_expiry_months: 1,
  event_view_after_expiry_months: 1,
  monthly_event_limit: 3,
  monthly_planetarium_limit: 31,
  password_min_length: 8,
  login_grace_days: 0,
};

export async function getStaffRegistrationCode() {
  const svc = serviceClient();
  const { data } = await svc.from('system_settings').select('value_text').eq('key','staff_registration_code').maybeSingle();
  return data?.value_text || '';
}

export async function getSystemSettings() {
  const svc = serviceClient();
  const { data } = await svc.from('system_settings').select('key,value_int');
  const out = { ...DEFAULT_SETTINGS };
  for (const row of data || []) {
    if (row.key in out) (out as any)[row.key] = Number(row.value_int);
  }
  return out;
}

export function toJstIsoFromLocalInput(value: string | null | undefined) {
  const v = String(value || '').trim();
  if (!v) return '';
  if (/[zZ]|[+-]\d\d:\d\d$/.test(v)) return new Date(v).toISOString();
  const normalized = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v) ? `${v}:00` : v;
  return new Date(`${normalized}+09:00`).toISOString();
}

export function formatJstDateTimeInput(value: string | Date) {
  const d = typeof value === 'string' ? new Date(value) : value;
  const parts = new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(d);
  const g=(t:string)=>parts.find(x=>x.type===t)?.value||'';
  return `${g('year')}-${g('month')}-${g('day')}T${g('hour')}:${g('minute')}`;
}

export function jstYearMonth(value: Date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit'}).formatToParts(value);
  return {year:Number(parts.find(x=>x.type==='year')?.value), month:Number(parts.find(x=>x.type==='month')?.value)};
}

export function jstDateString(value: string | Date) {
  const d = typeof value === 'string' ? new Date(value) : value;
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tokyo', year:'numeric', month:'2-digit', day:'2-digit' }).format(d);
}

export function expirationFromRegistration(value: string | Date) {
  const s = jstDateString(value);
  const [y,m] = s.split('-').map(Number);
  const last = new Date(Date.UTC(y + 1, m, 0));
  return `${last.getUTCFullYear()}-${String(last.getUTCMonth()+1).padStart(2,'0')}-${String(last.getUTCDate()).padStart(2,'0')}`;
}

export function daysUntilDate(dateText: string | null | undefined) {
  if (!dateText) return null;
  const today = jstDateString(new Date());
  const a = Date.parse(`${today}T00:00:00Z`);
  const b = Date.parse(`${dateText.slice(0,10)}T00:00:00Z`);
  return Math.round((b-a)/86400000);
}

export function canRenew(expiresAt: string | null | undefined, noticeDays = 30) {
  if (!expiresAt) return false;
  const days = daysUntilDate(expiresAt);
  if (days === null) return false;
  const [y,m,d] = expiresAt.slice(0,10).split('-').map(Number);
  const start = new Date(Date.UTC(y,m-2,1)).toISOString().slice(0,10);
  const today = jstDateString(new Date());
  return today >= start && today <= expiresAt.slice(0,10);
}

export function renewedExpiration(today = new Date()) {
  return expirationFromRegistration(today);
}

export function formatJstDateTime(value: string | Date) {
  const d = typeof value === 'string' ? new Date(value) : value;
  return new Intl.DateTimeFormat('ja-JP', {timeZone:'Asia/Tokyo', year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit'}).format(d);
}

export function expiredBeyondGrace(expiresAt: string | null | undefined, graceDays = 0) {
  if (!expiresAt) return true;
  const days = daysUntilDate(expiresAt);
  return days !== null && days < -graceDays;
}

export function renewalPreviewExpiration(today = new Date()) {
  return expirationFromRegistration(today);
}

export function newRandomMemberCode() {
  const letter = String.fromCharCode(65 + Math.floor(Math.random() * 26));
  const number = Math.floor(Math.random() * 99999) + 1;
  return `${letter}-${String(number).padStart(5, '0')}`;
}

export function eventViewEnd(expiry:string, months:number){const [y,m,d]=expiry.slice(0,10).split('-').map(Number);const last=new Date(Date.UTC(y,m+months,0)).getUTCDate();return new Date(Date.UTC(y,m-1+months,Math.min(d,last))).toISOString().slice(0,10);}
