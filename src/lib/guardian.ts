export function validBirthDate(value:string, now=new Date()):boolean {
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const d=new Date(value+'T00:00:00Z');
 return !isNaN(d.getTime()) && d.toISOString().slice(0,10)===value && value<=japanDate(now) && value>='1900-01-01';
}
function japanDate(now:Date){return new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);}
export function isJuniorHighOrYounger(birthDate:string,now=new Date()):boolean {
 if(!validBirthDate(birthDate,now))return false;
 const today=japanDate(now); const y=Number(today.slice(0,4))-(today.slice(5)<'04-01'?1:0);
 return birthDate>`${y-15}-04-01`;
}
export function validateGuardianFields(birthDate:string,guardianName:string,guardianPhone:string):string|null {
 if(!validBirthDate(birthDate))return '正しい生年月日を入力してください。';
 if(isJuniorHighOrYounger(birthDate)&&(!guardianName.trim()||!guardianPhone.trim()))return '中学生以下の会員は保護者名と保護者の連絡先が必須です。';
 return null;
}
export function memberFields(f:FormData){return {last_name:String(f.get('last_name')||'').trim(),first_name:String(f.get('first_name')||'').trim(),gender:String(f.get('gender')||'undisclosed'),last_name_kana:String(f.get('last_name_kana')||'').trim(),first_name_kana:String(f.get('first_name_kana')||'').trim()};}
export function validateMemberFields(f:FormData){const x=memberFields(f);if(!['male','female','undisclosed'].includes(x.gender)||!x.last_name_kana||!x.first_name_kana||!x.last_name||!x.first_name||!String(f.get('region')||'').trim()||!/^\d{10,11}$/.test(String(f.get('phone')||'')))return '氏名・ふりがな・性別・地域・電話番号（数字10～11桁）を確認してください。';return null;}

export function fullName(f:FormData){return [f.get("last_name"),f.get("first_name")].map(x=>String(x||"").trim()).filter(Boolean).join(" ")||String(f.get("display_name")||"").trim();}
