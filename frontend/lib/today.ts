/** Local calendar date as `YYYY-MM-DD` for date inputs. */
export function todayIsoDate(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export function isOnOrBeforeToday(value: string, today = todayIsoDate()): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && value <= today;
}

/** Completed years from a `YYYY-MM-DD` birthday. */
export function ageFromBirthday(birthday: string, today = todayIsoDate()): number | null {
  if (!isOnOrBeforeToday(birthday, today)) return null;
  const [year, month, day] = birthday.split("-").map(Number);
  const [todayYear, todayMonth, todayDay] = today.split("-").map(Number);
  let age = todayYear - year;
  if (todayMonth < month || (todayMonth === month && todayDay < day)) age -= 1;
  if (age < 0 || age > 120) return null;
  return age;
}
