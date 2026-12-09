/** Shared academic-calendar windows (must match backend SemesterCalendar). */

export interface SemesterWindow {
  start: string; // YYYY-MM-DD
  end: string;
}

const SEMESTER_RE = /^\s*(\d{4})\s*-\s*(\d{4})\s+(HK[12])\s*$/i;

export function getSemesterWindow(semester: string): SemesterWindow | null {
  const match = semester.trim().match(SEMESTER_RE);
  if (!match) return null;
  const startYear = Number(match[1]);
  const hk = match[3].toUpperCase();
  if (hk === 'HK1') {
    return {
      start: `${startYear}-12-20`,
      end: `${startYear + 1}-05-30`,
    };
  }
  return {
    start: `${startYear + 1}-07-15`,
    end: `${startYear + 1}-12-15`,
  };
}

export function formatSemesterWindowLabel(semester: string): string {
  const window = getSemesterWindow(semester);
  if (!window) return 'khoảng thời gian của học kỳ đã chọn';
  const [sy, sm, sd] = window.start.split('-');
  const [ey, em, ed] = window.end.split('-');
  return `từ ${sd}/${sm}/${sy} đến ${ed}/${em}/${ey}`;
}

export function isDateInsideSemester(semester: string, dateStr: string): boolean {
  const window = getSemesterWindow(semester);
  if (!window || !dateStr) return false;
  return dateStr >= window.start && dateStr <= window.end;
}
