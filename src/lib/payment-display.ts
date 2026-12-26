export function paymentDate(value: string|null|undefined): string {
  if (!value) return '不明';
  const date=new Date(value);
  if (!Number.isFinite(date.getTime())) return '不明';
  const parts=new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(date);
  const p=(type:string)=>parts.find(x=>x.type===type)?.value??'';
  return `${p('year')}年${p('month')}月${p('day')}日 ${p('hour')}:${p('minute')}`;
}
export function paymentAmount(value:number):string {return `${new Intl.NumberFormat('ja-JP').format(value)}円`;}
export function paymentMethod(value:string):string {return ({cash:'現金',credit:'クレジットカード',qr:'QR決済',online:'オンライン決済'} as Record<string,string>)[value]??value;}
