import type {APIRoute} from 'astro';
export const prerender=false;
const retiredChildPosts=new Set(["/api/admin/members/children/create", "/api/admin/members/children/delete", "/api/admin/members/children/update", "/api/children/create", "/api/children/update", "/api/staff/members/children/create", "/api/staff/members/children/delete", "/api/staff/members/children/update"]);
export const POST:APIRoute=({url})=>retiredChildPosts.has(url.pathname.replace(/\/$/,''))?new Response('会員本人のアカウントを登録してください。',{status:410}):new Response('Not Found',{status:404});
