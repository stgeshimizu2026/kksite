export const prerender=false;
import type {APIRoute} from 'astro';
import {requireAdmin,serviceClient} from '../../../../lib/supabase';
import {logAction} from '../../../../lib/audit';
import {convert} from '../../../../lib/import-csv';
export const POST:APIRoute=async({request,cookies})=>{
 const a=await requireAdmin(cookies,request);if(!a.ok)return Response.json({error:'権限がありません。'},{status:a.status});
 try{const f=await request.formData(),file=f.get('file');if(!(file instanceof File)||file.size>2000000)throw Error('2MB以下のCSVを指定してください。');
 const rows=convert(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()),'events');const svc=serviceClient();
 const {error}=await svc.from('events').insert(rows);if(error){console.error('CSV insert failed',error.code);throw Error('DB登録に失敗しました。追加SQLと入力内容を確認してください。');}
 await logAction({actorProfileId:a.profile.id,actorMemberCode:a.profile.member_code,actorRole:a.profile.role,action:'events_bulk_create',targetType:'events',summary:'count='+rows.length});return Response.json({message:rows.length+'件登録しました。'});
 }catch(e){return Response.json({error:e instanceof Error?e.message:'CSV登録に失敗しました。'},{status:400});}
};
