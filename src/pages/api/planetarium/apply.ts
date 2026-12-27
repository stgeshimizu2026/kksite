export const prerender = false;
import type { APIRoute } from 'astro';
import {supabaseServer,serviceClient} from '../../../lib/supabase';
import {getSystemSettings,jstYearMonth} from '../../../lib/settings';
import {logAction} from '../../../lib/audit';

export const POST:APIRoute=async({request,cookies})=>{
  const sb=supabaseServer(cookies,request);
  const {data:{user}}=await sb.auth.getUser();
  if(!user)return new Response('ログインが必要です。',{status:401});
  const svc=serviceClient();
  const {data:p}=await svc.from('profiles').select('id,role,expires_at,membership_tier,deleted_at,suspended_at').eq('auth_user_id',user.id).single();
  if(!p)return new Response('会員情報が見つかりません。',{status:400});
  if(p.suspended_at||p.deleted_at||p.membership_tier!=='friends'||!p.expires_at||p.expires_at<new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tokyo'}).format(new Date())||p.role!=='member')return new Response('会員本人のみプラネタリウム予約ができます。',{status:403});
  const f=await request.formData();
  const programId=String(f.get('program_id')||'');
  if(!programId)return new Response('番組を指定してください。',{status:400});
  const includeSelf=String(f.get('include_self')||'')==='1';
  const childIds=[...new Set(f.getAll('child_id').map(v=>String(v).trim()).filter(Boolean))];
  if(childIds.length) return new Response('本人のアカウントで予約してください。',{status:403});
  if(!includeSelf&&childIds.length===0)return new Response('参加者を1人以上選択してください。',{status:400});

  // 事前チェックは画面表示と同じ日本時間の月を基準にする。最終判定はDB RPCで原子的に行う。
  const settings=await getSystemSettings();
  const {year:y,month:m}=jstYearMonth(new Date());
  const startDate=`${y}-${String(m).padStart(2,'0')}-01`;
  const ny=m===12?y+1:y; const nm=m===12?1:m+1;
  const nextDate=`${ny}-${String(nm).padStart(2,'0')}-01`;
  const {data:program}=await svc.from('planetarium_programs').select('id,program_date,application_end').eq('id',programId).maybeSingle();
  if(program?.application_end && Date.now()>=Date.parse(program.application_end))return new Response('申込終了日時を過ぎています。',{status:400});
  if(!program)return new Response('番組が見つかりません。',{status:404});
  if(includeSelf && p.expires_at && String(program.program_date) > String(p.expires_at).slice(0,10)) return new Response(`会員本人の有効期限（${p.expires_at}）より後の番組には本人では予約できません。会員更新後にお申し込みください。`,{status:403});
  for(const childId of childIds){
    const {data:child}=await svc.from('children').select('id,expires_at').eq('id',childId).eq('profile_id',p.id).maybeSingle();
    if(!child)return new Response('選択したお子さまが会員情報に存在しません。',{status:400});
    if(child.expires_at && String(program.program_date)>String(child.expires_at).slice(0,10)) return new Response(`選択したお子さまの有効期限（${child.expires_at}）より後の番組には予約できません。子ども会員を更新してください。`,{status:403});
  }

  const {data:existing}=await svc.from('planetarium_applications')
    .select('program_id')
    .eq('profile_id',p.id).eq('status','reserved');
  const existingProgramIds=[...new Set((existing||[]).map((x:any)=>x.program_id).filter(Boolean))];
  let existingPrograms:any[]=[];
  if(existingProgramIds.length){
    const q=await svc.from('planetarium_programs').select('id,program_date').in('id',existingProgramIds);
    existingPrograms=q.data||[];
  }
  const sameDay=existingPrograms.some((x:any)=>x.program_date===program.program_date);
  if(sameDay)return new Response('この日はすでにプラネタリウムを予約しています。1日に1番組までです。',{status:400});

  const monthlyPrograms=new Set(existingPrograms.filter((x:any)=>x.program_date>=startDate&&x.program_date<nextDate).map((x:any)=>x.id));
  if(!monthlyPrograms.has(program.id)&&monthlyPrograms.size>=settings.monthly_planetarium_limit)
    return new Response(`月間プラネタリウム予約上限（${settings.monthly_planetarium_limit}番組）に達しています。`,{status:400});

  const {error}=await svc.rpc('reserve_planetarium_group',{
    p_program_id:programId,
    p_profile_id:p.id,
    p_include_self:includeSelf,
    p_child_ids:childIds
  });
  if(error){
    const m=error.message;
    if(m.includes('MONTHLY_LIMIT'))return new Response(`月間プラネタリウム予約上限（${settings.monthly_planetarium_limit}番組）に達しています。`,{status:400});
    if(m.includes('ONE_PER_DAY')||m.includes('RESERVED_DATE'))return new Response('この日はすでにプラネタリウムを予約しています。1日に1番組までです。',{status:400});
    if(m.includes('CAPACITY_FULL'))return new Response('この番組は選択した参加者全員分の定員がありません。',{status:400});
    if(m.includes('PRIVATE_PROGRAM'))return new Response('この番組は貸切上映のため申し込めません。',{status:400});
    if(m.includes('APPLICATION_CLOSED'))return new Response('申込終了日時を過ぎています。',{status:400});
    if(m.includes('APPLICATION_NOT_STARTED'))return new Response('申込開始日時前です。',{status:400});
    if(m.includes('PROGRAM_ENDED'))return new Response('上映終了後の番組には申し込めません。',{status:400});
    if(m.includes('PROFILE_EXPIRED'))return new Response('会員有効期限が切れているため予約できません。会員更新後にお申し込みください。',{status:403});
    if(m.includes('CHILD_INVALID_OR_EXPIRED'))return new Response('選択したお子さまの有効期限が切れているか、会員情報に存在しません。',{status:400});
    if(m.includes('DUPLICATE_PARTICIPANT'))return new Response('選択した参加者の予約がすでに登録されています。',{status:400});
    if(m.includes('NO_PARTICIPANT'))return new Response('参加者を1人以上選択してください。',{status:400});
    return new Response(`申込に失敗しました: ${m}`,{status:400});
  }

  await logAction({actorProfileId:p.id,action:'planetarium_reservation_create',targetType:'planetarium_program',targetId:programId,summary:`self=${includeSelf},children=${childIds.join(',')}`});
  const returnTo=String(f.get('return_to')||'/mypage/reservations');
  const safeReturnTo=returnTo.startsWith('/')&&!returnTo.startsWith('//')?returnTo:'/mypage/reservations';
  return new Response(null,{status:303,headers:{Location:safeReturnTo}});
};
