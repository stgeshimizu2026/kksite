export type Tier='annual'|'friends';
export function paymentOptions(p:{membership_tier?:string|null;expires_at?:string|null;suspended_at?:string|null},today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tokyo'}).format(new Date())):Tier[]{
 if(p.suspended_at)return [];
 if(!p.membership_tier||!p.expires_at||p.expires_at<today)return ['annual','friends'];
 const [y,m]=p.expires_at.split('-').map(Number);
 const start=new Date(Date.UTC(y,m-2,1)).toISOString().slice(0,10);
 if(p.membership_tier==='annual')return today>=start?['annual','friends']:['friends'];
 if(p.membership_tier==='friends')return today>=start?['friends']:[];
 return [];
}
