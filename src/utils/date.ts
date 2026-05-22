// src/utils/date.ts

export function localDateKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function formatDateKey(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

// Returns 0=Monday, 6=Sunday (ISO weekday)
export function getFirstWeekday(year: number, month: number): number {
  return (new Date(year, month, 1).getDay() + 6) % 7;
}

export function getMonthInfo(): {
  year: number;
  month: number;
  daysInMonth: number;
  firstWeekday: number;
  todayDate: number;
} {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  return {
    year,
    month,
    daysInMonth: getDaysInMonth(year, month),
    firstWeekday: getFirstWeekday(year, month),
    todayDate: now.getDate(),
  };
}
