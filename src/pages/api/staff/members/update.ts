export const prerender=false;
import type {APIRoute} from 'astro';
export const POST:APIRoute=()=>new Response('会員情報の編集は管理者へ依頼してください。',{status:403});
