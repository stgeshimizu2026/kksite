import {jstDateString} from './settings';
export type ChildLike = { birth_date: string };
export type EligibilityEvent = {
  target_text?: string;
  target_min_grade?: number | string | null;
  target_max_grade?: number | string | null;
  target_min_age?: number | string | null;
  target_max_age?: number | string | null;
};
function num(v:any){ if(v===null||v===undefined||String(v).trim()==='') return null; const n=Number(v); return Number.isFinite(n)?n:null; }
function ageOn(dateText: string, eventDate: Date) {
  const [ey,em,ed] = jstDateString(eventDate).split('-').map(Number); const [by,bm,bd] = dateText.slice(0,10).split('-').map(Number);
  let age = ey - by;
  if (em < bm || (em === bm && ed < bd)) age--;
  return age;
}
function gradeAt(eventDate: Date, birthDate: string) {
  const [year,month] = jstDateString(eventDate).split('-').map(Number); const ey=year-(month<4?1:0); const [by,bm,bd] = birthDate.slice(0,10).split('-').map(Number);
  let age = ey - by;
  if (bm > 4 || (bm === 4 && bd > 1)) age--;
  return age - 5;
}
export function isChildEligible(event: EligibilityEvent, child: ChildLike, eventDate = new Date()) {
  const age=ageOn(child.birth_date,eventDate), grade=gradeAt(eventDate,child.birth_date);
  const minAge=num(event.target_min_age), maxAge=num(event.target_max_age), minGrade=num(event.target_min_grade), maxGrade=num(event.target_max_grade);
  if(minAge!=null && age<minAge) return false; if(maxAge!=null && age>maxAge) return false;
  if(minGrade!=null && grade<minGrade) return false; if(maxGrade!=null && grade>maxGrade) return false;
  const text=(event.target_text||'').replace(/[\s　]/g,'');
  let m=text.match(/(?:小学|小学校)(\d+)年生(?:から|～|〜|-|~)(?:小学|小学校)?(\d+)年生/);
  if(m && (grade<Number(m[1]) || grade>Number(m[2]))) return false;
  m=text.match(/(?:小学|小学校)(\d+)年生以下/); if(m && grade>Number(m[1])) return false;
  m=text.match(/(?:小学|小学校)(\d+)年生以上/); if(m && grade<Number(m[1])) return false;
  // 「小学2年生限定」「小学2年生対象」など、文章の一部に含まれていても判定する。
  m=text.match(/(?:小学|小学校)(\d+)年生(?:限定|対象|のみ)/); if(m && grade!==Number(m[1])) return false;
  m=text.match(/(?:^|[^0-9])小(\d+)(?:年生)?(?:限定|対象|のみ)/); if(m && grade!==Number(m[1])) return false;
  m=text.match(/(?:^|[^0-9])小(\d+)(?:年生)?まで/); if(m && grade>Number(m[1])) return false;
  m=text.match(/(?:^|[^0-9])小(\d+)(?:年生)?以上/); if(m && grade<Number(m[1])) return false;
  m=text.match(/(\d+)歳以下/); if(m && age>Number(m[1])) return false;
  m=text.match(/(\d+)歳以上/); if(m && age<Number(m[1])) return false;
  return true;
}
