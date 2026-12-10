export type TabKey = 'students' | 'grades' | 'contracts' | 'analytics' | 'users';
export type GradeSubTab = 'subjects' | 'courses' | 'scores';

export const VALID_TABS: TabKey[] = ['students', 'grades', 'contracts', 'analytics', 'users'];
export const VALID_GRADE_SUB_TABS: GradeSubTab[] = ['subjects', 'courses', 'scores'];

export interface RouteState {
  tab: TabKey;
  gradeSubTab: GradeSubTab;
}

/** Parse `#students` or `#grades/subjects` (also accepts legacy `#grades`). */
export function parseLocationHash(): RouteState {
  const raw = window.location.hash.replace(/^#/, '').trim();
  const [tabPart, subPart] = raw.split('/');
  const tab = (VALID_TABS.includes(tabPart as TabKey) ? tabPart : null) as TabKey | null;

  if (tab === 'grades') {
    const fromHash = VALID_GRADE_SUB_TABS.includes(subPart as GradeSubTab)
      ? (subPart as GradeSubTab)
      : null;
    const saved = localStorage.getItem('ctu_grade_sub_tab') as GradeSubTab | null;
    const gradeSubTab =
      fromHash ||
      (saved && VALID_GRADE_SUB_TABS.includes(saved) ? saved : 'courses');
    return { tab: 'grades', gradeSubTab };
  }

  if (tab) {
    return { tab, gradeSubTab: 'courses' };
  }

  const savedTab = localStorage.getItem('ctu_active_tab') as TabKey | null;
  if (savedTab && VALID_TABS.includes(savedTab)) {
    const savedSub = localStorage.getItem('ctu_grade_sub_tab') as GradeSubTab | null;
    return {
      tab: savedTab,
      gradeSubTab:
        savedTab === 'grades' && savedSub && VALID_GRADE_SUB_TABS.includes(savedSub)
          ? savedSub
          : 'courses',
    };
  }

  return { tab: 'students', gradeSubTab: 'courses' };
}

export function getInitialTab(): TabKey {
  return parseLocationHash().tab;
}

export function getInitialGradeSubTab(): GradeSubTab {
  return parseLocationHash().gradeSubTab;
}

export function buildTabHash(tab: TabKey, gradeSubTab: GradeSubTab = 'courses'): string {
  return tab === 'grades' ? `grades/${gradeSubTab}` : tab;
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
