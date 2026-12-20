import { serviceClient } from './supabase';

export async function getMonthlyFamilyEventCount(profileId: string, familyGroupId?: string | null, baseDate = new Date()) {
  const svc = serviceClient();
  const profileIds = [profileId];
  const parts = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit'}).formatToParts(baseDate);
  const y=Number(parts.find(x=>x.type==='year')?.value); const m=Number(parts.find(x=>x.type==='month')?.value);
  const start = new Date(Date.UTC(y,m-1,1,0,0,0));
  const end = new Date(Date.UTC(y,m,1,0,0,0));
  // UTC query boundaries corresponding to JST month boundaries.
  start.setUTCHours(start.getUTCHours()-9); end.setUTCHours(end.getUTCHours()-9);
  const { data } = await svc.from('applications').select('event_id').in('profile_id',profileIds).neq('status','cancelled').gte('applied_at',start.toISOString()).lt('applied_at',end.toISOString());
  return new Set((data||[]).map(x=>x.event_id)).size;
}

export async function familyProfileIds(profileId:string, familyGroupId?:string|null) {
  return [profileId];
}
