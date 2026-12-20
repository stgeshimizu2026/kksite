/** 中学生以下（日本の学年区分）かどうかを判定します。
 * 判定基準日は毎年度4月1日。4月2日生まれ以降の同学年を考慮します。
 */
export function isJuniorHighOrYounger(birthDate: string, now = new Date()): boolean {
  if (!birthDate) return false;
  const [y, m, d] = birthDate.split('-').map(Number);
  if (!y || !m || !d) return false;
  const schoolYearStart = new Date(now.getFullYear(), 3, 1); // 4/1
  const schoolYear = now < schoolYearStart ? now.getFullYear() - 1 : now.getFullYear();
  const cutoff = new Date(schoolYear, 3, 1);
  let age = cutoff.getFullYear() - y;
  const birthdayPassed = m < 4 || (m === 4 && d === 1);
  if (!birthdayPassed) age -= 1;
  return age <= 15;
}

export function validateGuardianFields(birthDate: string, guardianName: string, guardianPhone: string): string | null {
  if (!birthDate) return '生年月日は必須です。';
  if (isJuniorHighOrYounger(birthDate)) {
    if (!guardianName.trim()) return '中学生以下の会員は保護者名が必須です。';
    if (!guardianPhone.trim()) return '中学生以下の会員は保護者の連絡先が必須です。';
  }
  return null;
}
