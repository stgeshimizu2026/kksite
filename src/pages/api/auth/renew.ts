export const prerender=false;
import type {APIRoute} from 'astro';
export const POST:APIRoute=({redirect})=>redirect('/mypage/membership',303);
