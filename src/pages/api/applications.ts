export const prerender = false;
import type { APIRoute } from 'astro';
import { supabaseServer, serviceClient } from '../../lib/supabase';
import { getPublicEvent, applicationRequired, hasTargetRestriction } from '../../lib/events';
import { isChildEligible } from '../../lib/eligibility';
import { getSystemSettings } from '../../lib/settings';
import { getMonthlyFamilyEventCount, familyProfileIds } from '../../lib/eventLimits';
import {logAction} from '../../lib/audit';

export const POST: APIRoute = async ({ request, cookies }) => {
  const sb = supabaseServer(cookies, request);
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return new Response('ログインが必要です。', { status: 401 });

  const service = serviceClient();
  const { data: p } = await service.from('profiles').select('id,family_group_id,expires_at,role').eq('auth_user_id', user.id).single();
  if (!p) return new Response('会員情報が見つかりません。', { status: 400 });
  if (p.role !== 'member') return new Response('会員本人のみイベントに申し込めます。', { status: 403 });

  const f = await request.formData();
  const eventId = String(f.get('event_id') || '').trim();
  const rawChildId = String(f.get('child_id') || '').trim();
  const childId = rawChildId === 'self' ? '' : rawChildId;
  if (childId) return new Response('本人のアカウントで申し込んでください。',{status:403});
  if (!eventId) return new Response('イベントを指定してください。', { status: 400 });

  let event: any;
  try {
    event = await getPublicEvent(eventId);
  } catch {
    return new Response('このイベントは現在公開されていないため、参加申請できません。', { status: 400 });
  }
  if (!event) return new Response('公開イベントがありません。',{status:404});
  if (event.price > 0 && event.payment_method === 'online') return new Response('オンライン決済は接続試験中です。申込はまだ確定できません。',{status:503});
  if (!applicationRequired(event)) return new Response('このイベントは申込不要です。', { status: 400 });
  const eventDateText = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit'}).format(event.event_date ? new Date(event.event_date) : new Date());
  const settings = await getSystemSettings();
  const monthlyEventCount = await getMonthlyFamilyEventCount(p.id, p.family_group_id);
  // 同じイベントを家族内で複数人が申し込んでも、月間イベント数は1件として数える。
  const familyIds = await familyProfileIds(p.id, p.family_group_id);
  const currentEventAlreadyApplied = (await service.from('applications').select('id').eq('event_id',eventId).neq('status','cancelled').in('profile_id',familyIds).limit(1)).data?.length;
  if (!currentEventAlreadyApplied && monthlyEventCount >= settings.monthly_event_limit) {
    return new Response(`1か月に申し込みできるイベントは${settings.monthly_event_limit}件までです。現在${monthlyEventCount}件申し込み済みのため、これ以上申し込みできません。`, { status: 400 });
  }

  const restricted = hasTargetRestriction(event);
  let child: any = null;

  // 対象制限あり：対象条件を満たす子どものみ申請可能。
  // 対象制限なし：会員本人、または登録済みの子どものどちらでも申請可能。
  if (childId) {
    const r = await service
      .from('children')
      .select('id,name,birth_date,expires_at')
      .eq('id', childId)
      .eq('profile_id', p.id)
      .single();
    child = r.data;
    if (!child) return new Response('選択したお子さまが会員情報に存在しません。', { status: 400 });
    if (child.expires_at && eventDateText > String(child.expires_at)) return new Response(`選択したお子さまの有効期限（${child.expires_at}）より後のイベントには申し込めません。子ども会員を更新してください。`, { status: 403 });

    if (restricted) {
      const eventDate = event.event_date ? new Date(event.event_date) : new Date();
      if (!isChildEligible(event, child, eventDate)) {
        return new Response(
          `このイベントの対象外です。登録情報: ${child.name} / 生年月日:${child.birth_date} / 対象:${event.target_text || '設定なし'} / 学年条件:${event.target_min_grade ?? '-'}～${event.target_max_grade ?? '-'}`,
          { status: 400 }
        );
      }
    }
  } else if (restricted) {
    return new Response('参加するお子さまを指定してください。', { status: 400 });
  } else {
    // child_id がない場合は「会員本人」として扱い、本人の有効期限だけを確認する。
    if (p.expires_at && eventDateText > String(p.expires_at).slice(0,10)) {
      return new Response(`会員有効期限（${p.expires_at}）より後のイベントには申し込めません。会員更新後にお申し込みください。`, { status: 403 });
    }
  }

  const now = Date.now();
  if (event.application_start && now < new Date(event.application_start).getTime()) {
    return new Response('申込受付開始前です。', { status: 400 });
  }
  if (event.application_end && now > new Date(event.application_end).getTime()) {
    return new Response('申込受付期間が終了しています。', { status: 400 });
  }

  const isFirstCome = ['first_come', '先着', '先着順'].includes(String(event.application_type || '').trim().toLowerCase());

  if (isFirstCome) {
    const capacity = Number(event.capacity || 0);
    if (capacity > 0) {
      const { error } = await service.rpc('reserve_first_come_application', { p_event_id:eventId, p_profile_id:p.id, p_child_id:childId||null, p_capacity:capacity });
      if (!error) { await logAction({actorProfileId:p.id,action:'event_reservation_create',targetType:'event',targetId:eventId,summary:`child_id=${childId||'self'}`}); return new Response('参加申請を受け付けました。', { status: 200 });}
      if (error.message.includes('CAPACITY_FULL')) return new Response('このイベントは定員に達したため、申し込みできません。', { status: 400 });
      if (error.message.includes('ALREADY_APPLIED') || error.code === '23505') return new Response('この参加者は、このイベントにすでに申込済みです。', { status: 400 });
      // SQL migration未適用時も申込を止めない。migration適用後は上の原子的RPCが使用されます。
      if (error.message.includes('Could not find the function public.reserve_first_come_application') || error.code === 'PGRST202') {
        let q=service.from('applications').select('id,status').eq('event_id',eventId).eq('profile_id',p.id).neq('status','cancelled');
        q=childId?q.eq('child_id',childId):q.is('child_id',null);
        const {data:dup}=await q.limit(1).maybeSingle();
        if(dup)return new Response('この参加者は、このイベントにすでに申込済みです。',{status:400});
        const {count}=await service.from('applications').select('id',{count:'exact',head:true}).eq('event_id',eventId).neq('status','cancelled');
        if((count||0)>=capacity)return new Response('このイベントは定員に達したため、申し込みできません。',{status:400});
        let cq=service.from('applications').select('id').eq('event_id',eventId).eq('profile_id',p.id).eq('status','cancelled');
        cq=childId?cq.eq('child_id',childId):cq.is('child_id',null);
        const {data:cancelled}=await cq.order('applied_at',{ascending:false}).limit(1).maybeSingle();
        const saved=cancelled?await service.from('applications').update({status:'applied',applied_at:new Date().toISOString()}).eq('id',cancelled.id):await service.from('applications').insert({event_id:eventId,profile_id:p.id,child_id:childId||null,status:'applied'});
        if(saved.error)return new Response(`参加申請の保存に失敗しました: ${saved.error.message}`,{status:400});
        await logAction({actorProfileId:p.id,action:'event_reservation_create',targetType:'event',targetId:eventId,summary:`child_id=${childId||'self'}`}); return new Response('参加申請を受け付けました。',{status:200});
      }
      return new Response(`参加申請の保存に失敗しました: ${error.message}`, { status: 400 });
    }
  }

  // 定員未設定の先着イベント、または抽選イベントは従来の重複防止処理を使用。
  // 同じイベント・同じ参加者の「有効な申込」を二重登録できないようにする。
  // child_id=null は本人、child_idありはその子どもとして扱う。
  let duplicateQuery = service
    .from('applications')
    .select('id,status,applied_at')
    .eq('event_id', eventId)
    .eq('profile_id', p.id)
    .neq('status', 'cancelled');

  duplicateQuery = childId ? duplicateQuery.eq('child_id', childId) : duplicateQuery.is('child_id', null);
  const { data: duplicate } = await duplicateQuery.limit(1).maybeSingle();
  if (duplicate) {
    return new Response('この参加者は、このイベントにすでに申込済みです。', { status: 400 });
  }

  // 一度キャンセルした同じ参加者が再申込した場合は、新しい行を作らず、
  // 既存の取消済レコードを再利用して「申込済」に戻す。
  let cancelledQuery = service
    .from('applications')
    .select('id,status')
    .eq('event_id', eventId)
    .eq('profile_id', p.id)
    .eq('status', 'cancelled');
  cancelledQuery = childId ? cancelledQuery.eq('child_id', childId) : cancelledQuery.is('child_id', null);
  const { data: cancelled } = await cancelledQuery.order('applied_at', { ascending: false }).limit(1).maybeSingle();

  if (cancelled) {
    const { error } = await service
      .from('applications')
      .update({ status: 'applied', applied_at: new Date().toISOString() })
      .eq('id', cancelled.id)
      .eq('profile_id', p.id);
    if (error) return new Response(`参加申請の更新に失敗しました: ${error.message}`, { status: 400 });
    await logAction({actorProfileId:p.id,action:'event_reservation_reactivate',targetType:'application',targetId:cancelled.id,targetMemberCode:undefined,summary:`event_id=${eventId}`}); return new Response('参加申請を受け付けました。', { status: 200 });
  }

  const { error } = await service.from('applications').insert({
    event_id: eventId,
    profile_id: p.id,
    child_id: childId || null,
    status: 'applied'
  });

  if (error) {
    return new Response(
      error.code === '23505'
        ? 'この参加者は、このイベントにすでに申込済みです。'
        : `参加申請の保存に失敗しました: ${error.message}`,
      { status: 400 }
    );
  }
  await logAction({actorProfileId:p.id,action:'event_reservation_create',targetType:'event',targetId:eventId,summary:`child_id=${childId||'self'}`});
  return new Response('参加申請を受け付けました。', { status: 200 });
};
