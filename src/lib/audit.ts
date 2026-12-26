import { serviceClient } from './supabase';

export async function logAction(args:{actorProfileId?:string|null; actorMemberCode?:string|null; actorRole?:string|null; action:string; targetType?:string|null; targetId?:string|null; targetMemberCode?:string|null; summary?:string|null}) {
  try {
    const svc=serviceClient();
    await svc.from('operation_logs').insert({
      actor_profile_id: args.actorProfileId || null,
      actor_member_code: args.actorMemberCode || null,
      actor_role: args.actorRole || null,
      action: args.action,
      target_type: args.targetType || null,
      target_id: args.targetId || null,
      target_member_code: args.targetMemberCode || null,
      summary: args.summary || null
    });
  } catch { /* ログ記録失敗で本来の操作を失敗させない */ }
}

export async function logByUserId(userId:string,args:Omit<Parameters<typeof logAction>[0],'actorProfileId'|'actorMemberCode'|'actorRole'>) {
  const svc=serviceClient();
  const {data:p}=await svc.from('profiles').select('id,member_code,role').eq('auth_user_id',userId).maybeSingle();
  await logAction({...args,actorProfileId:p?.id,actorMemberCode:p?.member_code,actorRole:p?.role});
}
