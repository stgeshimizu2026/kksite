export function membershipStatus(p: {role?:string; membership_tier?:string|null; expires_at?:string|null; deleted_at?:string|null; suspended_at?:string|null}, months=1, today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tokyo'}).format(new Date())) {
 if(p.deleted_at)return '削除';
 if(p.role && p.role!=='member')return ({staff:'スタッフ',admin:'管理者',founder:'創設者'} as Record<string,string>)[p.role]||'不明';
 if(!['annual','friends'].includes(p.membership_tier||'') || !p.expires_at)return '仮会員';
 const expiry=p.expires_at.slice(0,10);
 if(today<=expiry)return p.membership_tier==='friends'?'科学館フレンズ':'年パス';
 const [y,m,d]=expiry.split('-').map(Number);
 const last=new Date(Date.UTC(y,m+months,0)).getUTCDate();
 const originalLast=new Date(Date.UTC(y,m,0)).getUTCDate();
 const end=new Date(Date.UTC(y,m-1+months,d===originalLast?last:Math.min(d,last))).toISOString().slice(0,10);
 return today<=end?'更新待ち会員':'休眠会員';
}
