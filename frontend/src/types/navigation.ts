export type TabKey = 'students' | 'grades' | 'contracts' | 'analytics' | 'cluster';
export type GradeSubTab = 'subjects' | 'courses' | 'scores';

export const VALID_TABS: TabKey[] = ['students', 'grades', 'contracts', 'analytics', 'cluster'];

export function getInitialTab(): TabKey {
  const hash = window.location.hash.replace('#', '') as TabKey;
  if (VALID_TABS.includes(hash)) return hash;
  const saved = localStorage.getItem('ctu_active_tab') as TabKey | null;
  if (saved && VALID_TABS.includes(saved)) return saved;
  return 'students';
}

export function getCurrentAcademicYearAndSemester(): { year: string; semester: string } {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1; // 1 - 12

  // Semester 1: January to June
  // Semester 2: July to December
  // Example: November 2026 -> Academic Year 2026 - 2027, Semester 2: "2026 - 2027 HK2"
  const semesterNum = currentMonth <= 6 ? 1 : 2;
  const yearStr = `${currentYear} - ${currentYear + 1}`;
  const semesterStr = `${yearStr} HK${semesterNum}`;

  return { year: yearStr, semester: semesterStr };
}
