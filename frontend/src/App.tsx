import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Users,
  BookOpen,
  FileText,
  BarChart3,
  ShieldCheck,
  Loader2,
  AlertTriangle,
  Lock,
} from 'lucide-react';
import {
  AGENT_PANEL_WIDTH_STORAGE_KEY,
  AgentSidePanel,
  DEFAULT_AGENT_PANEL_WIDTH,
  clampAgentPanelWidth,
} from './components/AgentSidePanel';
import { Sidebar, NavItem } from './components/layout/Sidebar';
import { Topbar } from './components/layout/Topbar';
import { ToastBanner } from './components/layout/ToastBanner';
import { LoadingOverlay } from './components/layout/LoadingOverlay';
import { StudentsPage } from './components/pages/StudentsPage';
import { GradesPage } from './components/pages/GradesPage';
import { ContractsPage } from './components/pages/ContractsPage';
import { AnalyticsPage } from './components/pages/AnalyticsPage';
import { UsersPage } from './components/pages/UsersPage';
import { StudentModal } from './components/modals/StudentModal';
import { GradeModal } from './components/modals/GradeModal';
import { CourseWeightsModal } from './components/modals/CourseWeightsModal';
import { CreateContractModal } from './components/modals/CreateContractModal';
import { EditContractModal } from './components/modals/EditContractModal';
import { ContractDetailModal } from './components/modals/ContractDetailModal';
import { AcademicYearModal } from './components/modals/AcademicYearModal';
import { AddCourseModal, AvailableCourseSemesterOption, CourseFormState } from './components/modals/AddCourseModal';
import { EditCourseModal } from './components/modals/EditCourseModal';
import { CourseRegistrationModal } from './components/modals/CourseRegistrationModal';
import { SubjectModal, SubjectFormState } from './components/modals/SubjectModal';
import { UserModal, UserFormState } from './components/modals/UserModal';
import { AgentActionConfirmModal } from './components/modals/AgentActionConfirmModal';
import {
  addMonthsLocal,
  isPastTwoWeeksFromStart,
  parseLocalDate,
  validateWeightInputs,
} from './utils/formatters';
import {
  formatSemesterWindowLabel,
  getSemesterWindow,
  isDateInsideSemester,
} from './utils/semesterCalendar';
import { StoredActionCard, useAgentChat } from './hooks/useAgentChat';
import {
  GradeSubTab,
  TabKey,
  VALID_TABS,
  buildTabHash,
  getCurrentAcademicYearAndSemester,
  getInitialGradeSubTab,
  getInitialTab,
  parseLocationHash,
} from './types/navigation';
import {
  AcademicYearDto,
  apiRequest,
  getClusterWsUrl,
  AuthUser,
  DepartmentItem,
  StudentSummary,
  StudentItem,
  PagedResponse,
  CourseItem,
  CourseGradesResponse,
  EnrolledStudentItem,
  GradeEntryItem,
  ContractSummary,
  ContractItem,
  ContractCourseItem,
  AnalyticsStats,
  LeaderboardItem,
  NextStudentIdResponse,
  WsClusterTelemetry,
  SubjectItem,
  fetchSubjects,
  createSubject,
  updateSubject,
  UserItem,
  fetchUsers,
  createUser,
  updateUser,
  deleteUser,
} from './api/client';

export default function App() {
  // =========================================================================
  // Auth State
  // =========================================================================
  const defaultAdmin: AuthUser = {
    token: 'bypass-auth-token',
    username: 'admin',
    fullName: 'Quản trị viên Hệ thống',
    role: 'ADMIN',
    servedByNode: 1,
  };

  const [authUser, setAuthUser] = useState<AuthUser | null>(() => {
    if (localStorage.getItem('ctu_logged_out') === 'true') {
      return null;
    }
    const raw = localStorage.getItem('ctu_auth_user');
    if (!raw) return defaultAdmin;
    try {
      return (JSON.parse(raw) as AuthUser) || defaultAdmin;
    } catch {
      return defaultAdmin;
    }
  });
  const [loginForm, setLoginForm] = useState({ username: '', password: '' });
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // User Management state (ADMIN role)
  const [users, setUsers] = useState<UserItem[]>([]);
  const [isLoadingUsers, setIsLoadingUsers] = useState<boolean>(false);
  const [userSearch, setUserSearch] = useState<string>('');
  const [userStatusFilter, setUserStatusFilter] = useState<string>('');
  const [showUserModal, setShowUserModal] = useState<boolean>(false);
  const [editingUser, setEditingUser] = useState<UserItem | null>(null);

  // =========================================================================
  // Navigation & Global UI State
  // =========================================================================
  const [activeTab, setActiveTabState] = useState<TabKey>(getInitialTab);
  const [gradeSubTab, setGradeSubTabState] = useState<GradeSubTab>(getInitialGradeSubTab);

  const setGradeSubTab = useCallback((subTab: GradeSubTab) => {
    setGradeSubTabState(subTab);
    localStorage.setItem('ctu_grade_sub_tab', subTab);
    localStorage.setItem('ctu_active_tab', 'grades');
    setActiveTabState('grades');
    window.location.hash = buildTabHash('grades', subTab);
  }, []);

  const setActiveTab = useCallback(
    (tab: TabKey) => {
      setActiveTabState(tab);
      localStorage.setItem('ctu_active_tab', tab);
      if (tab === 'grades') {
        const current = getCurrentAcademicYearAndSemester();
        setGradeYear(current.year);
        setGradeSemester(current.semester);
        const sub =
          (localStorage.getItem('ctu_grade_sub_tab') as GradeSubTab | null) || gradeSubTab || 'courses';
        setGradeSubTabState(sub);
        localStorage.setItem('ctu_grade_sub_tab', sub);
        window.location.hash = buildTabHash('grades', sub);
      } else {
        window.location.hash = buildTabHash(tab);
      }
    },
    [gradeSubTab]
  );

  const [loadingCount, setLoadingCount] = useState<number>(0);
  const isLoading = loadingCount > 0;
  const beginLoading = useCallback(() => setLoadingCount((c) => c + 1), []);
  const endLoading = useCallback(() => setLoadingCount((c) => Math.max(0, c - 1)), []);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isAgentOpen, setIsAgentOpen] = useState<boolean>(false);
  const [agentPanelWidth, setAgentPanelWidth] = useState<number>(() => {
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
    if (typeof window !== 'undefined') {
      const stored = Number(localStorage.getItem(AGENT_PANEL_WIDTH_STORAGE_KEY));
      if (Number.isFinite(stored) && stored > 0) {
        return clampAgentPanelWidth(stored, vw);
      }
    }
    return clampAgentPanelWidth(DEFAULT_AGENT_PANEL_WIDTH, vw);
  });

  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [agentConfirmModalTarget, setAgentConfirmModalTarget] = useState<{
    messageId: string;
    actionId: string;
  } | null>(null);
  const activeAgentInsertRef = useRef<{
    messageId: string;
    actionId: string;
    actionType: string;
  } | null>(null);
  const agentInsertQueueRef = useRef<Array<{ messageId: string; card: StoredActionCard }>>([]);
  const preservePrefilledTuitionRef = useRef<boolean>(false);
  const completeAgentPopupRef = useRef<
    (messageId: string, actionId: string, summary: string) => void
  >(() => {});
  const cancelAgentActionRef = useRef<(messageId: string, actionId: string) => void>(() => {});
  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ msg, type });
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3800);
  };

  // =========================================================================
  // WebSocket Live Telemetry State (Online Users, Daily Hits)
  // =========================================================================
  const [wsOnlineUsers, setWsOnlineUsers] = useState<number>(1);
  const [wsDailyHits, setWsDailyHits] = useState<number>(0);

  // =========================================================================
  // Shared Departments
  // =========================================================================
  const [departments, setDepartments] = useState<DepartmentItem[]>([]);

  // =========================================================================
  // Page 1: Students State
  // =========================================================================
  const [studentSummary, setStudentSummary] = useState<StudentSummary>({
    totalStudents: 0,
    activeStudents: 0,
    onLeaveStudents: 0,
    graduatedStudents: 0,
  });
  const [students, setStudents] = useState<StudentItem[]>([]);
  const [allStudentsForSelect, setAllStudentsForSelect] = useState<StudentItem[]>([]);
  const [studentDeptFilter, setStudentDeptFilter] = useState<string>('');
  const [studentStatusFilter, setStudentStatusFilter] = useState<string>('');
  const [studentQuery, setStudentQuery] = useState<string>('');
  const [showStudentModal, setShowStudentModal] = useState<boolean>(false);
  const [editingStudent, setEditingStudent] = useState<StudentItem | null>(null);
  const [studentForm, setStudentForm] = useState({
    studentId: '',
    fullName: '',
    dob: '2003-05-15',
    gender: 'FEMALE' as 'MALE' | 'FEMALE',
    deptId: 1,
    academicStatus: 'ACTIVE' as 'ACTIVE' | 'ON_LEAVE' | 'GRADUATED',
  });

  // =========================================================================
  // Page 2: Separated Courses & Grades State
  // =========================================================================
  // Modal: Add new course state
  const [allCourses, setAllCourses] = useState<CourseItem[]>([]);
  const [showAddCourseModal, setShowAddCourseModal] = useState<boolean>(false);
  const [courseForm, setCourseForm] = useState<CourseFormState>({
    courseId: '',
    courseName: '',
    deptId: 1,
    credits: 3,
    semester: '2026 - 2027 HK1',
    lecturerName: '',
    registrationStartDate: '2026-06-15',
    startDate: '2026-06-15',
    endDate: '2026-12-15',
    midtermWeight: '40',
    finalWeight: '60',
    reuseExistingCourse: false,
  });

  // Subject Catalog state (independent of academic year / semester)
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [isLoadingSubjects, setIsLoadingSubjects] = useState<boolean>(false);
  const [isLoadingCourses, setIsLoadingCourses] = useState<boolean>(false);
  const [subjectSearch, setSubjectSearch] = useState<string>('');
  const [subjectDeptFilter, setSubjectDeptFilter] = useState<string>('');
  const [showSubjectModal, setShowSubjectModal] = useState<boolean>(false);
  const [editingSubject, setEditingSubject] = useState<SubjectItem | null>(null);
  const [subjectModalInitialValues, setSubjectModalInitialValues] = useState<Partial<SubjectFormState> | null>(null);

  // Modal: Edit course state
  const [editingCourse, setEditingCourse] = useState<CourseItem | null>(null);
  const [editCourseForm, setEditCourseForm] = useState({
    courseId: '',
    courseName: '',
    credits: 3,
    lecturerName: '',
    registrationStartDate: '',
    startDate: '',
    endDate: '',
    midtermWeight: '40',
    finalWeight: '60',
  });

  // Modal: Configure course grade weights
  const [weightModalCourse, setWeightModalCourse] = useState<CourseItem | null>(null);
  const [weightForm, setWeightForm] = useState({
    midtermWeight: '40',
    finalWeight: '60',
  });

  // Modal: Course registration state
  const [registerModalCourse, setRegisterModalCourse] = useState<CourseItem | null>(null);
  const [regTab, setRegTab] = useState<'select' | 'enrolled'>('select');
  const [enrolledStudents, setEnrolledStudents] = useState<EnrolledStudentItem[]>([]);
  const [selectedStudentIds, setSelectedStudentIds] = useState<Set<string>>(new Set());
  const [isLoadingEnrolled, setIsLoadingEnrolled] = useState<boolean>(false);
  const [regStudentSearch, setRegStudentSearch] = useState<string>('');

  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string>('CS403');
  const [gradeYear, setGradeYear] = useState<string>(() => getCurrentAcademicYearAndSemester().year);
  const [gradeSemester, setGradeSemester] = useState<string>(
    () => getCurrentAcademicYearAndSemester().semester
  );
  const [courseGrades, setCourseGrades] = useState<CourseGradesResponse | null>(null);
  const [courseSearch, setCourseSearch] = useState<string>('');
  const [courseDeptFilter, setCourseDeptFilter] = useState<string>('');
  const [courseStatusFilter, setCourseStatusFilter] = useState<string>('');
  const [gradeStudentSearch, setGradeStudentSearch] = useState<string>('');
  const [editingGrade, setEditingGrade] = useState<GradeEntryItem | null>(null);
  const [gradeForm, setGradeForm] = useState({
    midtermScore: '8.0',
    finalScore: '8.5',
    gradeStatus: 'DRAFT' as 'SAVED' | 'DRAFT',
  });

  // Automatically sync academic year and semester filters according to current date upon opening the Courses & Grades tab
  useEffect(() => {
    if (activeTab === 'grades') {
      const current = getCurrentAcademicYearAndSemester();
      setGradeYear(current.year);
      setGradeSemester(current.semester);
    }
  }, [activeTab]);

  // Keep hash ↔ tab/sub-tab in sync (reload + browser back/forward).
  useEffect(() => {
    const applyHash = () => {
      const route = parseLocationHash();
      setActiveTabState(route.tab);
      setGradeSubTabState(route.gradeSubTab);
      localStorage.setItem('ctu_active_tab', route.tab);
      if (route.tab === 'grades') {
        localStorage.setItem('ctu_grade_sub_tab', route.gradeSubTab);
        const expected = buildTabHash('grades', route.gradeSubTab);
        if (window.location.hash.replace(/^#/, '') !== expected) {
          window.location.hash = expected;
        }
      }
    };
    // Normalize legacy `#grades` → `#grades/courses` (or saved sub-tab) on first paint.
    applyHash();
    window.addEventListener('hashchange', applyHash);
    return () => window.removeEventListener('hashchange', applyHash);
  }, []);

  // =========================================================================
  // Academic Years state
  // =========================================================================
  const [academicYears, setAcademicYears] = useState<AcademicYearDto[]>([]);
  const [showAddYearModal, setShowAddYearModal] = useState(false);
  const [yearForm, setYearForm] = useState({ name: '2025 - 2026', startYear: 2025, endYear: 2026 });

  // Helper: Available course semesters (ongoing or upcoming, excluding ended or <= 2 months before end)
  const availableCourseSemesters = useMemo<AvailableCourseSemesterOption[]>(() => {
    const now = new Date();
    const currentYear = now.getFullYear();
    const result: AvailableCourseSemesterOption[] = [];

    const candidateYears = new Set<number>([currentYear, currentYear + 1]);
    academicYears.forEach((y) => {
      if (Number.isInteger(y.startYear)) {
        candidateYears.add(y.startYear);
      }
    });

    const sortedYears = Array.from(candidateYears).sort((a, b) => a - b);
    for (const year of sortedYears) {
      // Academic year Y-(Y+1) runs inside calendar year Y only.
      // HK1: 15/01/Y → 30/05/Y. Cutoff: 2 months before end ≈ 30/03/Y
      const hk1Cutoff = new Date(year, 2, 30, 23, 59, 59);
      if (now <= hk1Cutoff) {
        result.push({
          value: `${year} - ${year + 1} HK1`,
          label: `Học kỳ 1 Năm học ${year} - ${year + 1}`,
          defaultRegStart: `${year}-01-15`,
          defaultStart: `${year}-01-15`,
          defaultEnd: `${year}-05-30`,
        });
      }

      // HK2: 15/06/Y → 15/12/Y. Cutoff: 2 months before end ≈ 15/10/Y
      const hk2Cutoff = new Date(year, 9, 15, 23, 59, 59);
      if (now <= hk2Cutoff) {
        result.push({
          value: `${year} - ${year + 1} HK2`,
          label: `Học kỳ 2 Năm học ${year} - ${year + 1}`,
          defaultRegStart: `${year}-06-15`,
          defaultStart: `${year}-06-15`,
          defaultEnd: `${year}-12-15`,
        });
      }
    }

    if (result.length === 0) {
      result.push({
        value: `${currentYear} - ${currentYear + 1} HK2`,
        label: `Học kỳ 2 Năm học ${currentYear} - ${currentYear + 1}`,
        defaultRegStart: `${currentYear}-06-15`,
        defaultStart: `${currentYear}-06-15`,
        defaultEnd: `${currentYear}-12-15`,
      });
    }

    return result;
  }, [academicYears]);

  // Leaderboard college filter state
  const [rankingDeptId, setRankingDeptId] = useState<string>('');

  // Contract dialog year & semester selections
  const [contractYear, setContractYear] = useState('2024 - 2025');
  const [contractHk, setContractHk] = useState('HK1');
  const [calculatedCredits, setCalculatedCredits] = useState<number | null>(null);

  // =========================================================================
  // Page 3: Tuition Contracts State
  // =========================================================================
  const [contractSummary, setContractSummary] = useState<ContractSummary>({
    totalReceivable: 0,
    totalCollected: 0,
    totalDebt: 0,
    totalScholarship: 0,
  });
  const [contracts, setContracts] = useState<ContractItem[]>([]);
  const [contractStatusFilter, setContractStatusFilter] = useState<string>('');
  const [contractYearFilter, setContractYearFilter] = useState<string>('');
  const [contractSemesterFilter, setContractSemesterFilter] = useState<string>('');
  const [contractQuery, setContractQuery] = useState<string>('');
  const [showContractModal, setShowContractModal] = useState<boolean>(false);
  const [contractStudentSearch, setContractStudentSearch] = useState<string>('');
  const [showStudentDropdown, setShowStudentDropdown] = useState<boolean>(false);
  const [contractForm, setContractForm] = useState({
    studentId: '',
    semester: '2024 - 2025 HK1',
    tuitionAmount: '15000000',
    scholarshipDeduction: '0',
    paidAmount: '0',
  });
  const [detailContract, setDetailContract] = useState<ContractItem | null>(null);
  const [contractCourses, setContractCourses] = useState<ContractCourseItem[]>([]);
  const [loadingContractDetails, setLoadingContractDetails] = useState<boolean>(false);
  const [editingContract, setEditingContract] = useState<ContractItem | null>(null);
  const [editContractForm, setEditContractForm] = useState({
    tuitionAmount: '0',
    scholarshipDeduction: '0',
    paidAmount: '0',
  });

  // =========================================================================
  // Page 4: Analytics & Leaderboard State
  // =========================================================================
  const [analyticsStats, setAnalyticsStats] = useState<AnalyticsStats | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardItem[]>([]);

  // Auto-fetch course itemization when viewing contract detail
  useEffect(() => {
    if (!detailContract) {
      setContractCourses([]);
      return;
    }
    let active = true;
    setLoadingContractDetails(true);

    apiRequest<ContractCourseItem[]>(`/api/contracts/${detailContract.contractId}/courses`)
      .then((res) => {
        if (!active) return;
        setContractCourses(res.data || []);
      })
      .catch((err) => {
        console.error('Failed to load contract courses', err);
        if (active) setContractCourses([]);
      })
      .finally(() => {
        if (active) setLoadingContractDetails(false);
      });

    return () => {
      active = false;
    };
  }, [detailContract]);

  // Sync Create Contract semester and auto-calculate tuition from student's credits
  useEffect(() => {
    const semester = `${contractYear} ${contractHk}`;
    setContractForm((prev) => (prev.semester === semester ? prev : { ...prev, semester }));

    if (!showContractModal || !contractForm.studentId) {
      setCalculatedCredits(null);
      return;
    }

    let active = true;
    apiRequest<{ credits: number; tuitionAmount: number }>(
      `/api/contracts/calculate?studentId=${encodeURIComponent(contractForm.studentId)}&semester=${encodeURIComponent(semester)}`
    )
      .then((res) => {
        if (!active) return;
        setCalculatedCredits(res.data.credits);
        if (preservePrefilledTuitionRef.current) {
          preservePrefilledTuitionRef.current = false;
          setContractForm((prev) => ({
            ...prev,
            semester,
          }));
        } else {
          setContractForm((prev) => ({
            ...prev,
            semester,
            tuitionAmount: String(res.data.tuitionAmount),
          }));
        }
      })
      .catch(() => {
        if (active) setCalculatedCredits(null);
      });

    return () => {
      active = false;
    };
  }, [showContractModal, contractForm.studentId, contractYear, contractHk]);

  // =========================================================================
  // WebSocket Connection
  // =========================================================================
  useEffect(() => {
    if (!authUser) return;
    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let unmounted = false;

    const connect = () => {
      try {
        ws = new WebSocket(getClusterWsUrl());
        ws.onmessage = (event) => {
          try {
            const payload = JSON.parse(event.data) as WsClusterTelemetry;
            if (payload.type === 'CLUSTER_TELEMETRY') {
              setWsOnlineUsers(payload.onlineUsers);
              setWsDailyHits(payload.dailyHits);
            }
          } catch {
            // ignore malformed ws message
          }
        };
        ws.onclose = () => {
          if (!unmounted) {
            reconnectTimer = window.setTimeout(connect, 3500);
          }
        };
        ws.onerror = () => {
          ws?.close();
        };
      } catch {
        if (!unmounted) {
          reconnectTimer = window.setTimeout(connect, 4000);
        }
      }
    };

    connect();
    return () => {
      unmounted = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, [authUser]);

  // =========================================================================
  // Data Loaders
  // =========================================================================
  const loadAcademicYears = useCallback(async () => {
    try {
      const res = await apiRequest<AcademicYearDto[]>('/api/academic-years');
      setAcademicYears(res.data);
    } catch (e) {
      console.error('Failed to load academic years', e);
    }
  }, []);

  const handleOpenAddYearModal = () => {
    activeAgentInsertRef.current = null;
    const maxStart = academicYears.reduce(
      (max, y) => (y.startYear > max ? y.startYear : max),
      new Date().getFullYear()
    );
    const nextStart = maxStart + 1;
    const nextEnd = nextStart + 1;
    setYearForm({
      startYear: nextStart,
      endYear: nextEnd,
      name: `${nextStart} - ${nextEnd}`,
    });
    setShowAddYearModal(true);
  };

  const handleCreateAcademicYear = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = yearForm.name.trim();
    const compactName = trimmedName.replace(/\s+/g, '').toLowerCase();
    const duplicate = academicYears.find(
      (y) =>
        y.name.replace(/\s+/g, '').toLowerCase() === compactName ||
        (y.startYear === yearForm.startYear && y.endYear === yearForm.endYear)
    );
    if (duplicate) {
      showToast(`Năm học "${duplicate.name}" đã tồn tại trong hệ thống!`, 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      await apiRequest('/api/academic-years', {
        method: 'POST',
        body: JSON.stringify({
          ...yearForm,
          name: trimmedName,
        }),
      });
      showToast(`Đã tạo năm học mới "${trimmedName}" thành công!`);
      setContractYear(trimmedName);
      setShowAddYearModal(false);
      await loadAcademicYears();
      finishActiveAgentInsert('create_academic_year', {
        saved: true,
        summary: `Đã tạo năm học ${trimmedName} cùng HK1 & HK2`,
      });
    } catch (err: unknown) {
      showToast((err as Error).message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const loadLeaderboardWithDept = useCallback(async (deptId?: string) => {
    try {
      const url = deptId
        ? `/api/analytics/leaderboard?deptId=${deptId}&top=10`
        : '/api/analytics/leaderboard?top=10';
      const lbRes = await apiRequest<{ items: LeaderboardItem[] }>(url);
      setLeaderboard(lbRes.data.items);
    } catch (e: unknown) {
      showToast((e as Error).message, 'error');
    }
  }, []);

  const loadDepartments = useCallback(async () => {
    try {
      const res = await apiRequest<{ items: DepartmentItem[] }>('/api/departments');
      setDepartments(res.data.items);
    } catch {
      // handled silently
    }
  }, []);

  const loadStudentsPage = useCallback(async () => {
    beginLoading();
    try {
      const params = new URLSearchParams({ page: '0', size: '50' });
      if (studentDeptFilter) params.set('deptId', studentDeptFilter);
      if (studentStatusFilter) params.set('status', studentStatusFilter);
      if (studentQuery.trim()) params.set('q', studentQuery.trim());

      const [sumRes, listRes] = await Promise.all([
        apiRequest<StudentSummary>('/api/students/summary'),
        apiRequest<PagedResponse<StudentItem>>(`/api/students?${params.toString()}`),
      ]);
      setStudentSummary(sumRes.data);
      setStudents(listRes.data.items);
    } catch (e: unknown) {
      showToast((e as Error).message, 'error');
    } finally {
      endLoading();
    }
  }, [beginLoading, endLoading, studentDeptFilter, studentStatusFilter, studentQuery]);

  const loadAllStudentsForSelect = useCallback(async () => {
    try {
      const res = await apiRequest<PagedResponse<StudentItem>>('/api/students?page=0&size=100');
      setAllStudentsForSelect(res.data.items);
    } catch {
      // ignore
    }
  }, []);

  const loadSubjects = useCallback(async () => {
    setIsLoadingSubjects(true);
    try {
      const res = await fetchSubjects({
        deptId: subjectDeptFilter || undefined,
        q: subjectSearch.trim() || undefined,
      });
      setSubjects(res.data.items);
    } catch (e: unknown) {
      showToast((e as Error).message, 'error');
    } finally {
      setIsLoadingSubjects(false);
    }
  }, [subjectDeptFilter, subjectSearch]);

  const loadGradesPage = useCallback(
    async (courseIdToLoad = selectedCourseId, overrideSemester?: string) => {
      setIsLoadingCourses(true);
      try {
        const params = new URLSearchParams();
        const sem =
          overrideSemester !== undefined ? overrideSemester : gradeSemester || gradeYear || '';
        if (sem.trim()) params.set('semester', sem.trim());
        if (courseSearch.trim()) params.set('q', courseSearch.trim());
        if (courseDeptFilter) params.set('deptId', courseDeptFilter);
        if (courseStatusFilter) params.set('status', courseStatusFilter);

        const coursesRes = await apiRequest<{ items: CourseItem[] }>(
          `/api/courses?${params.toString()}`
        );
        const items = coursesRes.data.items;
        setCourses(items);

        if (!params.toString()) {
          setAllCourses(items);
        } else {
          apiRequest<{ items: CourseItem[] }>('/api/courses')
            .then((allRes) => setAllCourses(allRes.data.items))
            .catch(() => {});
        }

        let targetCourseId = courseIdToLoad;
        if (items.length > 0) {
          const exists = items.some((c) => c.courseId === targetCourseId);
          if (!exists) {
            targetCourseId = items[0].courseId;
            setSelectedCourseId(targetCourseId);
          }
        }

        if (targetCourseId) {
          const gradeParams = new URLSearchParams();
          if (sem.trim()) gradeParams.set('semester', sem.trim());
          const gradeQs = gradeParams.toString();
          const gradesRes = await apiRequest<CourseGradesResponse>(
            `/api/grades/course/${targetCourseId}${gradeQs ? `?${gradeQs}` : ''}`
          );
          setCourseGrades(gradesRes.data);
        } else {
          setCourseGrades(null);
        }
      } catch (e: unknown) {
        showToast((e as Error).message, 'error');
      } finally {
        setIsLoadingCourses(false);
      }
    },
    [selectedCourseId, gradeSemester, gradeYear, courseSearch, courseDeptFilter, courseStatusFilter]
  );

  const loadContractsPage = useCallback(async () => {
    beginLoading();
    try {
      const params = new URLSearchParams({ page: '0', size: '50' });
      if (contractStatusFilter) params.set('paymentStatus', contractStatusFilter);
      const contractSem =
        contractSemesterFilter.trim() || contractYearFilter.trim() || '';
      if (contractSem) params.set('semester', contractSem);
      if (contractQuery.trim()) params.set('q', contractQuery.trim());

      const sumParams = new URLSearchParams();
      if (contractSem) sumParams.set('semester', contractSem);

      const [sumRes, listRes] = await Promise.all([
        apiRequest<ContractSummary>(`/api/contracts/summary?${sumParams.toString()}`),
        apiRequest<PagedResponse<ContractItem>>(`/api/contracts?${params.toString()}`),
      ]);
      setContractSummary(sumRes.data);
      setContracts(listRes.data.items);
    } catch (e: unknown) {
      showToast((e as Error).message, 'error');
    } finally {
      endLoading();
    }
  }, [
    beginLoading,
    endLoading,
    contractStatusFilter,
    contractYearFilter,
    contractSemesterFilter,
    contractQuery,
  ]);

  const loadAnalyticsPage = useCallback(async () => {
    beginLoading();
    try {
      const [statsRes, lbRes] = await Promise.all([
        apiRequest<AnalyticsStats>('/api/analytics/stats'),
        apiRequest<{ items: LeaderboardItem[] }>('/api/analytics/leaderboard?top=10'),
      ]);
      setAnalyticsStats(statsRes.data);
      setLeaderboard(lbRes.data.items);
    } catch (e: unknown) {
      showToast((e as Error).message, 'error');
    } finally {
      endLoading();
    }
  }, [beginLoading, endLoading]);

  const loadUsersPage = useCallback(async () => {
    setIsLoadingUsers(true);
    try {
      const res = await fetchUsers({ q: userSearch, status: userStatusFilter });
      setUsers(res.data.items);
    } catch (e: unknown) {
      showToast((e as Error).message, 'error');
    } finally {
      setIsLoadingUsers(false);
    }
  }, [userSearch, userStatusFilter]);

  useEffect(() => {
    if (!authUser) return;
    loadDepartments();
    loadAcademicYears();
  }, [authUser, loadDepartments, loadAcademicYears]);

  const handleAgentDataMutated = useCallback(
    (affectedTabs: string[], summary: string) => {
      showToast(summary || 'Đã thực thi thao tác thành công!');
      if (affectedTabs.includes('students')) {
        loadDepartments();
        if (activeTab === 'students') loadStudentsPage();
      }
      if (affectedTabs.includes('grades')) {
        loadAcademicYears();
        if (activeTab === 'grades') loadGradesPage(selectedCourseId);
      }
      if (affectedTabs.includes('contracts')) {
        loadAcademicYears();
        if (activeTab === 'contracts') {
          loadContractsPage();
          loadAllStudentsForSelect();
        }
      }
      if (affectedTabs.includes('analytics') && activeTab === 'analytics') {
        loadAnalyticsPage();
      }
    },
    [
      activeTab,
      selectedCourseId,
      loadDepartments,
      loadAcademicYears,
      loadStudentsPage,
      loadGradesPage,
      loadContractsPage,
      loadAllStudentsForSelect,
      loadAnalyticsPage,
    ]
  );

  // Debounced / reactive loading on tab or filter change
  useEffect(() => {
    if (!authUser) return;
    const timer = window.setTimeout(() => {
      if (activeTab === 'students') loadStudentsPage();
      if (activeTab === 'grades') loadGradesPage(selectedCourseId);
      if (activeTab === 'contracts') {
        loadContractsPage();
        loadAllStudentsForSelect();
      }
      if (activeTab === 'analytics') loadAnalyticsPage();
      if (activeTab === 'users') loadUsersPage();
    }, 180);
    return () => window.clearTimeout(timer);
  }, [
    authUser,
    activeTab,
    selectedCourseId,
    gradeSemester,
    gradeYear,
    contractYearFilter,
    contractSemesterFilter,
    userSearch,
    userStatusFilter,
    loadStudentsPage,
    loadGradesPage,
    loadContractsPage,
    loadAllStudentsForSelect,
    loadAnalyticsPage,
    loadUsersPage,
  ]);

  useEffect(() => {
    if (!authUser || activeTab !== 'grades') return;
    const timer = window.setTimeout(() => {
      loadSubjects();
    }, 180);
    return () => window.clearTimeout(timer);
  }, [authUser, activeTab, loadSubjects]);

  // =========================================================================
  // AI Agent Insert Popup Coordinator
  // =========================================================================
  const openSingleInsertModalFromAgent = useCallback(
    async (messageId: string, card: StoredActionCard) => {
      const action = card.action;
      const args = action.arguments || {};
      activeAgentInsertRef.current = {
        messageId,
        actionId: action.actionId,
        actionType: action.actionType,
      };

      if (action.actionType === 'create_student') {
        setEditingStudent(null);
        const previewId =
          typeof args.previewStudentId === 'string' && args.previewStudentId.trim()
            ? args.previewStudentId.trim()
            : 'Đang tạo mã...';
        const genderVal: 'MALE' | 'FEMALE' = args.gender === 'MALE' ? 'MALE' : 'FEMALE';
        const statusVal: 'ACTIVE' | 'ON_LEAVE' | 'GRADUATED' =
          args.academicStatus === 'ON_LEAVE' || args.academicStatus === 'GRADUATED'
            ? args.academicStatus
            : 'ACTIVE';
        const deptVal = Number(args.deptId);
        setStudentForm({
          studentId: previewId,
          fullName: typeof args.fullName === 'string' ? args.fullName : '',
          dob: typeof args.dob === 'string' ? args.dob : '',
          gender: genderVal,
          deptId: Number.isFinite(deptVal) && deptVal > 0 ? deptVal : departments[0]?.deptId || 1,
          academicStatus: statusVal,
        });
        setShowStudentModal(true);

        if (!args.previewStudentId) {
          try {
            const res = await apiRequest<NextStudentIdResponse>('/api/students/next-id');
            setStudentForm((prev) => ({ ...prev, studentId: res.data.nextStudentId }));
          } catch {
            setStudentForm((prev) => ({ ...prev, studentId: 'Tự động sinh khi lưu' }));
          }
        }
        return;
      }

      if (action.actionType === 'create_contract') {
        loadAllStudentsForSelect();
        const semRaw = typeof args.semester === 'string' ? args.semester.trim() : '';
        const semMatch = semRaw.match(/^(.*?)\s+(HK[12])$/i);
        const yearVal = semMatch
          ? semMatch[1].trim()
          : academicYears[0]?.name || '2024 - 2025';
        const hkVal = semMatch ? semMatch[2].toUpperCase() : 'HK1';

        const hasExplicitTuition =
          args.tuitionAmount !== undefined &&
          args.tuitionAmount !== null &&
          String(args.tuitionAmount).trim() !== '';
        preservePrefilledTuitionRef.current = hasExplicitTuition;

        const sid = typeof args.studentId === 'string' ? args.studentId.trim() : '';
        const sName =
          typeof args.studentFullName === 'string' ? args.studentFullName.trim() : '';

        setContractYear(yearVal);
        setContractHk(hkVal);
        setCalculatedCredits(null);
        setContractForm({
          studentId: sid,
          semester: `${yearVal} ${hkVal}`,
          tuitionAmount: hasExplicitTuition ? String(args.tuitionAmount) : '15000000',
          scholarshipDeduction:
            args.scholarshipDeduction !== undefined && args.scholarshipDeduction !== null
              ? String(args.scholarshipDeduction)
              : '0',
          paidAmount:
            args.paidAmount !== undefined && args.paidAmount !== null
              ? String(args.paidAmount)
              : '0',
        });
        setContractStudentSearch(sid ? (sName ? `${sid} — ${sName}` : sid) : '');
        setShowStudentDropdown(false);
        setShowContractModal(true);
        return;
      }

      if (action.actionType === 'create_academic_year') {
        const defaultStart = new Date().getFullYear();
        const parsedStart = Number(args.startYear);
        const startY = Number.isFinite(parsedStart) && parsedStart > 0 ? parsedStart : defaultStart;
        const parsedEnd = Number(args.endYear);
        const endY = Number.isFinite(parsedEnd) && parsedEnd > 0 ? parsedEnd : startY + 1;
        const nameVal =
          typeof args.name === 'string' && args.name.trim()
            ? args.name.trim()
            : `${startY} - ${endY}`;
        setYearForm({ name: nameVal, startYear: startY, endYear: endY });
        setShowAddYearModal(true);
        return;
      }

      if (action.actionType === 'create_subject') {
        const parsedDept = Number(args.deptId);
        const parsedCredits = Number(args.credits);
        setEditingSubject(null);
        setSubjectModalInitialValues({
          subjectCode: typeof args.subjectCode === 'string' ? args.subjectCode.toUpperCase() : '',
          subjectName: typeof args.subjectName === 'string' ? args.subjectName : '',
          credits:
            Number.isFinite(parsedCredits) && parsedCredits >= 1 && parsedCredits <= 10
              ? parsedCredits
              : 3,
          deptId:
            Number.isFinite(parsedDept) && parsedDept > 0
              ? parsedDept
              : departments[0]?.deptId || 1,
          description: typeof args.description === 'string' ? args.description : '',
        });
        setShowSubjectModal(true);
        return;
      }

      if (action.actionType === 'update_student') {
        const sid = typeof args.studentId === 'string' ? args.studentId.trim().toUpperCase() : '';
        const existingFromState =
          students.find((s) => s.studentId === sid) ||
          allStudentsForSelect.find((s) => s.studentId === sid);
        const genderVal: 'MALE' | 'FEMALE' =
          args.gender === 'MALE'
            ? 'MALE'
            : args.gender === 'FEMALE'
            ? 'FEMALE'
            : existingFromState?.gender || 'FEMALE';
        const statusVal: 'ACTIVE' | 'ON_LEAVE' | 'GRADUATED' =
          args.academicStatus === 'ON_LEAVE' || args.academicStatus === 'GRADUATED'
            ? args.academicStatus
            : args.academicStatus === 'ACTIVE'
            ? 'ACTIVE'
            : existingFromState?.academicStatus || 'ACTIVE';
        const deptVal = Number(args.deptId);
        const resolvedDeptId =
          Number.isFinite(deptVal) && deptVal > 0
            ? deptVal
            : existingFromState?.deptId || departments[0]?.deptId || 1;
        const resolvedGpa =
          args.gpa !== undefined && args.gpa !== null && !Number.isNaN(Number(args.gpa))
            ? Number(args.gpa)
            : existingFromState?.gpa ?? null;
        const studentObj: StudentItem = existingFromState
          ? { ...existingFromState, gpa: resolvedGpa }
          : {
              studentId: sid,
              fullName: typeof args.fullName === 'string' ? args.fullName : '',
              dob: typeof args.dob === 'string' ? args.dob : '',
              gender: genderVal,
              deptId: resolvedDeptId,
              deptName:
                typeof args.deptName === 'string'
                  ? args.deptName
                  : departments.find((d) => d.deptId === resolvedDeptId)?.deptName || '',
              gpa: resolvedGpa,
              gpaTrend: null,
              academicStatus: statusVal,
              updatedAt: new Date().toISOString(),
            };

        setEditingStudent(studentObj);
        setStudentForm({
          studentId: sid,
          fullName: typeof args.fullName === 'string' ? args.fullName : studentObj.fullName,
          dob: typeof args.dob === 'string' ? args.dob : studentObj.dob,
          gender: genderVal,
          deptId: resolvedDeptId,
          academicStatus: statusVal,
        });
        setShowStudentModal(true);
        return;
      }

      if (action.actionType === 'update_grade') {
        const enrollmentId = Number(args.enrollmentId);
        const existingGrade = courseGrades?.items.find((g) => g.enrollmentId === enrollmentId);
        const mw =
          args.midtermWeight !== undefined &&
          args.midtermWeight !== null &&
          Number.isFinite(Number(args.midtermWeight))
            ? Number(args.midtermWeight)
            : existingGrade?.midtermWeight ?? 40;
        const fw =
          args.finalWeight !== undefined &&
          args.finalWeight !== null &&
          Number.isFinite(Number(args.finalWeight))
            ? Number(args.finalWeight)
            : existingGrade?.finalWeight ?? 60;
        const mVal =
          args.midtermScore !== undefined &&
          args.midtermScore !== null &&
          !Number.isNaN(Number(args.midtermScore))
            ? Number(args.midtermScore)
            : existingGrade?.midtermScore ?? null;
        const fVal =
          args.finalScore !== undefined &&
          args.finalScore !== null &&
          !Number.isNaN(Number(args.finalScore))
            ? Number(args.finalScore)
            : existingGrade?.finalScore ?? null;
        const statusVal: 'SAVED' | 'DRAFT' =
          args.gradeStatus === 'DRAFT'
            ? 'DRAFT'
            : args.gradeStatus === 'SAVED'
            ? 'SAVED'
            : existingGrade?.gradeStatus === 'DRAFT'
            ? 'DRAFT'
            : 'SAVED';

        setEditingGrade({
          enrollmentId,
          studentId:
            typeof args.studentId === 'string' ? args.studentId : existingGrade?.studentId || '',
          fullName:
            typeof args.fullName === 'string' ? args.fullName : existingGrade?.fullName || '',
          courseId:
            typeof args.courseId === 'string'
              ? args.courseId
              : existingGrade?.courseId || selectedCourseId,
          courseName:
            typeof args.courseName === 'string' ? args.courseName : existingGrade?.courseName || '',
          credits: Number(args.credits) || existingGrade?.credits || 3,
          semester:
            typeof args.semester === 'string' ? args.semester : existingGrade?.semester || '',
          midtermScore: mVal,
          finalScore: fVal,
          totalScore: existingGrade?.totalScore ?? null,
          letterGrade: existingGrade?.letterGrade ?? null,
          academicRank: existingGrade?.academicRank ?? null,
          gradeStatus: statusVal,
          midtermWeight: mw,
          finalWeight: fw,
        });
        setGradeForm({
          midtermScore: mVal !== null ? String(mVal) : '',
          finalScore: fVal !== null ? String(fVal) : '',
          gradeStatus: statusVal,
        });
        return;
      }

      if (
        action.actionType === 'update_contract' ||
        action.actionType === 'update_contract_payment'
      ) {
        const cid = Number(args.contractId);
        const existingContract = contracts.find((c) => c.contractId === cid);
        const tuitionVal =
          args.tuitionAmount !== undefined &&
          args.tuitionAmount !== null &&
          Number.isFinite(Number(args.tuitionAmount))
            ? Number(args.tuitionAmount)
            : existingContract?.tuitionAmount ?? 0;
        const scholarshipVal =
          args.scholarshipDeduction !== undefined &&
          args.scholarshipDeduction !== null &&
          Number.isFinite(Number(args.scholarshipDeduction))
            ? Number(args.scholarshipDeduction)
            : existingContract?.scholarshipDeduction ?? 0;
        const paidVal =
          args.paidAmount !== undefined &&
          args.paidAmount !== null &&
          Number.isFinite(Number(args.paidAmount))
            ? Number(args.paidAmount)
            : existingContract?.paidAmount ?? 0;

        const contractObj: ContractItem = existingContract || {
          contractId: cid,
          contractCode: typeof args.contractCode === 'string' ? args.contractCode : `#${cid}`,
          studentId: typeof args.studentId === 'string' ? args.studentId : '',
          fullName: typeof args.fullName === 'string' ? args.fullName : '',
          deptId: Number(args.deptId) || 1,
          deptName: typeof args.deptName === 'string' ? args.deptName : '',
          semester: typeof args.semester === 'string' ? args.semester : '',
          tuitionAmount: tuitionVal,
          scholarshipDeduction: scholarshipVal,
          paidAmount: paidVal,
          amountDue: Math.max(0, tuitionVal - scholarshipVal - paidVal),
          paymentStatus: 'PENDING',
          dueDate: typeof args.dueDate === 'string' ? args.dueDate : undefined,
          contractDate: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

        setEditingContract(contractObj);
        setEditContractForm({
          tuitionAmount: String(tuitionVal),
          scholarshipDeduction: String(scholarshipVal),
          paidAmount: String(paidVal),
        });
        return;
      }

      if (action.actionType === 'create_course') {
        const reqSem = typeof args.semester === 'string' ? args.semester.trim() : '';
        const matchedSem =
          availableCourseSemesters.find(
            (s) => s.value.toLowerCase() === reqSem.toLowerCase()
          ) || availableCourseSemesters[0];
        const semVal = matchedSem ? matchedSem.value : reqSem || '2026 - 2027 HK1';
        const parsedDept = Number(args.deptId);
        const parsedCredits = Number(args.credits);

        setCourseForm({
          courseId: typeof args.courseId === 'string' ? args.courseId.toUpperCase() : '',
          courseName: typeof args.courseName === 'string' ? args.courseName : '',
          deptId:
            Number.isFinite(parsedDept) && parsedDept > 0
              ? parsedDept
              : departments[0]?.deptId || 1,
          credits:
            Number.isFinite(parsedCredits) && parsedCredits >= 1 && parsedCredits <= 10
              ? parsedCredits
              : 3,
          semester: semVal,
          lecturerName: typeof args.lecturerName === 'string' ? args.lecturerName : '',
          registrationStartDate:
            typeof args.registrationStartDate === 'string' && args.registrationStartDate
              ? args.registrationStartDate
              : matchedSem?.defaultRegStart || '2026-06-15',
            startDate:
              typeof args.startDate === 'string' && args.startDate
              ? args.startDate
              : matchedSem?.defaultStart || '2026-06-15',
            endDate:
              typeof args.endDate === 'string' && args.endDate
              ? args.endDate
              : matchedSem?.defaultEnd || '2026-12-15',
          midtermWeight:
            args.midtermWeight !== undefined &&
            args.midtermWeight !== null &&
            Number.isInteger(Number(args.midtermWeight))
              ? String(Number(args.midtermWeight))
              : '40',
          finalWeight:
            args.finalWeight !== undefined &&
            args.finalWeight !== null &&
            Number.isInteger(Number(args.finalWeight))
              ? String(Number(args.finalWeight))
              : '60',
          reuseExistingCourse: false,
        });
        setShowAddCourseModal(true);
        return;
      }

      setAgentConfirmModalTarget({ messageId, actionId: action.actionId });
    },
    [
      academicYears,
      allStudentsForSelect,
      availableCourseSemesters,
      contracts,
      courseGrades,
      departments,
      loadAllStudentsForSelect,
      selectedCourseId,
      students,
    ]
  );

  const popNextAgentInsertModal = useCallback(() => {
    const next = agentInsertQueueRef.current.shift();
    if (next) {
      void openSingleInsertModalFromAgent(next.messageId, next.card);
    }
  }, [openSingleInsertModalFromAgent]);

  const handleAgentInsertProposed = useCallback(
    (messageId: string, cards: StoredActionCard[]) => {
      if (!cards || cards.length === 0) return;
      if (activeAgentInsertRef.current) {
        agentInsertQueueRef.current.push(...cards.map((card) => ({ messageId, card })));
        return;
      }
      const [first, ...rest] = cards;
      if (rest.length > 0) {
        agentInsertQueueRef.current.push(...rest.map((card) => ({ messageId, card })));
      }
      void openSingleInsertModalFromAgent(messageId, first);
    },
    [openSingleInsertModalFromAgent]
  );

  const finishActiveAgentInsert = useCallback(
    (
      expectedType: string | string[],
      outcome: { saved: true; summary: string } | { saved: false }
    ) => {
      const current = activeAgentInsertRef.current;
      if (!current) return;
      const matches = Array.isArray(expectedType)
        ? expectedType.includes(current.actionType)
        : current.actionType === expectedType;
      if (!matches) return;
      activeAgentInsertRef.current = null;
      if (outcome.saved) {
        completeAgentPopupRef.current(current.messageId, current.actionId, outcome.summary);
      } else {
        cancelAgentActionRef.current(current.messageId, current.actionId);
      }
      popNextAgentInsertModal();
    },
    [popNextAgentInsertModal]
  );

  // =========================================================================
  // Course & Registration Handlers (PR #13)
  // =========================================================================
  const handleOpenAddSubjectModal = () => {
    activeAgentInsertRef.current = null;
    setEditingSubject(null);
    setSubjectModalInitialValues(null);
    setShowSubjectModal(true);
  };

  const handleOpenEditSubjectModal = (subject: SubjectItem) => {
    activeAgentInsertRef.current = null;
    setEditingSubject(subject);
    setSubjectModalInitialValues(null);
    setShowSubjectModal(true);
  };

  const handleSubmitSubject = async (form: SubjectFormState) => {
    try {
      if (editingSubject) {
        const res = await updateSubject(editingSubject.subjectCode, {
          subjectName: form.subjectName.trim(),
          deptId: form.deptId,
          description: form.description.trim() || undefined,
        });
        showToast(`Đã cập nhật học phần ${res.data.subjectCode}!`);
        setShowSubjectModal(false);
        setEditingSubject(null);
        setSubjectModalInitialValues(null);
      } else {
        const res = await createSubject({
          subjectCode: form.subjectCode.trim().toUpperCase(),
          subjectName: form.subjectName.trim(),
          credits: form.credits,
          deptId: form.deptId,
          description: form.description.trim() || undefined,
        });
        showToast(`Đã thêm học phần ${res.data.subjectCode}!`);
        setShowSubjectModal(false);
        setEditingSubject(null);
        setSubjectModalInitialValues(null);
        finishActiveAgentInsert('create_subject', {
          saved: true,
          summary: `Đã thêm học phần ${res.data.subjectCode} (${res.data.subjectName})`,
        });
      }
      await loadSubjects();
    } catch (err: unknown) {
      showToast((err as Error).message, 'error');
    }
  };

  const handleOpenAddCourseModal = () => {
    activeAgentInsertRef.current = null;
    if (allCourses.length === 0) {
      apiRequest<{ items: CourseItem[] }>('/api/courses')
        .then((res) => setAllCourses(res.data.items))
        .catch(() => {});
    }
    const firstSem = availableCourseSemesters[0];
    const initialDeptId = departments[0]?.deptId || 1;
    setCourseForm({
      courseId: '',
      courseName: '',
      deptId: initialDeptId,
      credits: 3,
      semester: firstSem ? firstSem.value : '2026 - 2027 HK1',
      lecturerName: '',
      registrationStartDate: firstSem ? firstSem.defaultRegStart : '2026-06-15',
      startDate: firstSem ? firstSem.defaultStart : '2026-06-15',
      endDate: firstSem ? firstSem.defaultEnd : '2026-12-15',
      midtermWeight: '40',
      finalWeight: '60',
      reuseExistingCourse: false,
    });
    setShowAddCourseModal(true);
  };

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseForm.courseId.trim() || !courseForm.courseName.trim()) {
      showToast('Vui lòng chọn học phần trước khi lưu', 'error');
      return;
    }
    const startD = parseLocalDate(courseForm.startDate);
    const endD = parseLocalDate(courseForm.endDate);
    if (!startD || !endD) {
      showToast('Vui lòng nhập đầy đủ ngày bắt đầu và ngày kết thúc', 'error');
      return;
    }
    if (!isDateInsideSemester(courseForm.semester, courseForm.startDate)) {
      showToast(
        `Ngày bắt đầu phải nằm trong khoảng học kỳ (${formatSemesterWindowLabel(courseForm.semester)}). Ngày kết thúc có thể lấn sang năm sau.`,
        'error'
      );
      return;
    }
    if (endD < startD) {
      showToast('Ngày kết thúc không được trước ngày bắt đầu', 'error');
      return;
    }
    const minEndD = addMonthsLocal(startD, 1);
    if (endD < minEndD) {
      showToast('Ngày bắt đầu phải trước ngày kết thúc ít nhất 1 tháng', 'error');
      return;
    }

    const weightCheck = validateWeightInputs(courseForm.midtermWeight, courseForm.finalWeight);
    if (!weightCheck.valid) {
      showToast(weightCheck.error || 'Tỉ lệ điểm không hợp lệ!', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await apiRequest<CourseItem>('/api/courses', {
        method: 'POST',
        body: JSON.stringify({
          courseId: courseForm.courseId.trim() || undefined,
          courseName: courseForm.courseName.trim(),
          deptId: Number(courseForm.deptId),
          credits: Number(courseForm.credits),
          semester: courseForm.semester,
          lecturerName: courseForm.lecturerName.trim() || undefined,
          registrationStartDate: courseForm.registrationStartDate,
          startDate: courseForm.startDate,
          endDate: courseForm.endDate,
          midtermWeight: weightCheck.mw,
          finalWeight: weightCheck.fw,
          reuseExistingCourse: Boolean(courseForm.reuseExistingCourse),
        }),
      });
      showToast('Thêm đăng ký học phần thành công!');
      setShowAddCourseModal(false);
      loadGradesPage();
      finishActiveAgentInsert('create_course', {
        saved: true,
        summary: `Đã thêm đăng ký học phần ${res.data.courseId} (${res.data.courseName})`,
      });
    } catch (err: unknown) {
      showToast((err as Error).message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenEditCourseModal = (course: CourseItem) => {
    setEditingCourse(course);
    const lecturerVal =
      !course.lecturerName ||
      course.lecturerName.trim() === '' ||
      course.lecturerName === 'Chưa phân công'
        ? ''
        : course.lecturerName;
    const semesterWindow = getSemesterWindow(course.semester);
    setEditCourseForm({
      courseId: course.courseId,
      courseName: course.courseName,
      credits: course.credits,
      lecturerName: lecturerVal,
      registrationStartDate:
        semesterWindow?.start || course.registrationStartDate || course.startDate || '',
      startDate: course.startDate || '',
      endDate: course.endDate || '',
      midtermWeight: String(Math.round(Number(course.midtermWeight ?? 40))),
      finalWeight: String(Math.round(Number(course.finalWeight ?? 60))),
    });
  };

  const handleOpenWeightsModal = (course?: CourseItem | null) => {
    if (!course) return;
    setWeightModalCourse(course);
    setWeightForm({
      midtermWeight: String(Math.round(Number(course.midtermWeight ?? courseGrades?.midtermWeight ?? 40))),
      finalWeight: String(Math.round(Number(course.finalWeight ?? courseGrades?.finalWeight ?? 60))),
    });
  };

  const handleSaveWeights = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!weightModalCourse) return;
    const weightCheck = validateWeightInputs(weightForm.midtermWeight, weightForm.finalWeight);
    if (!weightCheck.valid || weightCheck.mw === undefined || weightCheck.fw === undefined) {
      showToast(weightCheck.error || 'Tỉ lệ điểm không hợp lệ!', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await apiRequest<CourseGradesResponse>(`/api/courses/${weightModalCourse.courseId}/grade-weights`, {
        method: 'PUT',
        body: JSON.stringify({
          midtermWeight: weightCheck.mw,
          finalWeight: weightCheck.fw,
            semester: weightModalCourse.semester || undefined,
          }),
      });
      showToast(
        `Đã cập nhật tỉ lệ điểm học phần: Giữa kỳ ${weightCheck.mw}% - Cuối kỳ ${weightCheck.fw}% cho toàn bộ sinh viên!`
      );
      setWeightModalCourse(null);
      if (res.data) {
        setCourseGrades(res.data);
      }
      loadGradesPage(weightModalCourse.courseId);
    } catch (err: unknown) {
      showToast((err as Error).message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCourse) return;

    if (!editCourseForm.courseName.trim()) {
      showToast('Vui lòng nhập tên học phần', 'error');
      return;
    }
    const startD = parseLocalDate(editCourseForm.startDate);
    const endD = parseLocalDate(editCourseForm.endDate);
    const semester = editingCourse.semester;
    if (startD && !isDateInsideSemester(semester, editCourseForm.startDate)) {
      showToast(
        `Ngày bắt đầu phải nằm trong khoảng học kỳ (${formatSemesterWindowLabel(semester)}). Ngày kết thúc có thể lấn sang năm sau.`,
        'error'
      );
      return;
    }
    if (startD && endD && endD < startD) {
      showToast('Ngày kết thúc không được trước ngày bắt đầu', 'error');
      return;
    }
    if (startD && endD) {
      const minEndD = addMonthsLocal(startD, 1);
      if (endD < minEndD) {
        showToast('Ngày bắt đầu phải trước ngày kết thúc ít nhất 1 tháng', 'error');
        return;
      }
    }

    const weightCheck = validateWeightInputs(editCourseForm.midtermWeight, editCourseForm.finalWeight);
    if (!weightCheck.valid) {
      showToast(weightCheck.error || 'Tỉ lệ điểm không hợp lệ!', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await apiRequest<CourseItem>(`/api/courses/${editingCourse.courseId}`, {
        method: 'PUT',
        body: JSON.stringify({
          newCourseId: editCourseForm.courseId.trim(),
          courseName: editCourseForm.courseName.trim(),
          credits: Number(editCourseForm.credits),
          lecturerName: editCourseForm.lecturerName.trim() || undefined,
          registrationStartDate: editCourseForm.registrationStartDate || undefined,
          startDate: editCourseForm.startDate,
          endDate: editCourseForm.endDate,
          midtermWeight: weightCheck.mw,
          finalWeight: weightCheck.fw,
        }),
      });
      showToast('Cập nhật đăng ký học phần thành công!');
      const updatedId = res.data?.courseId || selectedCourseId;
      if (selectedCourseId === editingCourse.courseId && updatedId) {
        setSelectedCourseId(updatedId);
      }
      setEditingCourse(null);
      loadGradesPage(updatedId);
      loadContractsPage();
    } catch (err: unknown) {
      showToast((err as Error).message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const loadEnrolledStudents = async (courseId: string, semester?: string) => {
    setIsLoadingEnrolled(true);
    try {
      const params = new URLSearchParams();
      if (semester?.trim()) params.set('semester', semester.trim());
      const qs = params.toString();
      const res = await apiRequest<EnrolledStudentItem[]>(
        `/api/courses/${courseId}/students${qs ? `?${qs}` : ''}`
      );
      setEnrolledStudents(res.data || []);
    } catch (err) {
      console.error('Failed to load enrolled students', err);
      setEnrolledStudents([]);
    } finally {
      setIsLoadingEnrolled(false);
    }
  };

  const handleOpenRegisterModal = async (course: CourseItem) => {
    setRegisterModalCourse(course);
    setRegTab('select');
    setSelectedStudentIds(new Set());
    setRegStudentSearch('');
    loadEnrolledStudents(course.courseId, course.semester);
    if (students.length === 0) {
      loadStudentsPage();
    }
  };

  const handleRegisterStudentsSubmit = async () => {
    if (!registerModalCourse || selectedStudentIds.size === 0) return;
    setIsSubmitting(true);
    try {
      await apiRequest<void>(`/api/courses/${registerModalCourse.courseId}/register`, {
        method: 'POST',
        body: JSON.stringify({
          studentIds: Array.from(selectedStudentIds),
            semester: registerModalCourse.semester || undefined,
          }),
      });
      showToast(`Đã đăng ký thành công cho ${selectedStudentIds.size} sinh viên!`);
      setSelectedStudentIds(new Set());
      await loadEnrolledStudents(registerModalCourse.courseId, registerModalCourse.semester);
      loadGradesPage();
      setRegTab('enrolled');
    } catch (err: unknown) {
      showToast((err as Error).message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUnregisterStudent = async (student: EnrolledStudentItem) => {
    if (!registerModalCourse) return;
    if (isPastTwoWeeksFromStart(registerModalCourse.startDate)) {
      showToast('Đã quá thời hạn hủy đăng ký học phần (quá 2 tuần kể từ ngày bắt đầu học phần)!', 'error');
      return;
    }
    if (
      !window.confirm(
        `Bạn có chắc chắn muốn hủy đăng ký học phần ${registerModalCourse.courseId} cho sinh viên ${student.fullName} (${student.studentId})?`
      )
    ) {
      return;
    }
    setIsSubmitting(true);
    try {
      const params = new URLSearchParams();
      if (registerModalCourse.semester?.trim()) {
        params.set('semester', registerModalCourse.semester.trim());
      }
      const qs = params.toString();
      await apiRequest<void>(
        `/api/courses/${registerModalCourse.courseId}/register/${student.studentId}${qs ? `?${qs}` : ''}`,
        {
          method: 'DELETE',
        }
      );
      showToast(`Đã hủy đăng ký cho sinh viên ${student.fullName}`);
      await loadEnrolledStudents(registerModalCourse.courseId, registerModalCourse.semester);
      loadGradesPage();
    } catch (err: unknown) {
      showToast((err as Error).message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancelCourse = async () => {
    if (!registerModalCourse) return;
    if (
      !window.confirm(
        `CẢNH BÁO: Bạn có chắc chắn muốn hủy học phần "${registerModalCourse.courseName}" (${registerModalCourse.courseId})?\n\nHọc phần sẽ chuyển sang trạng thái ĐÃ HỦY và không thể đăng ký thêm.`
      )
    ) {
      return;
    }
    setIsSubmitting(true);
    try {
      const params = new URLSearchParams();
      if (registerModalCourse.semester?.trim()) {
        params.set('semester', registerModalCourse.semester.trim());
      }
      const qs = params.toString();
      await apiRequest<void>(
        `/api/courses/${registerModalCourse.courseId}/cancel${qs ? `?${qs}` : ''}`,
        {
          method: 'POST',
        }
      );
      showToast('Học phần đã chuyển sang trạng thái ĐÃ HỦY');
      setRegisterModalCourse(null);
      loadGradesPage();
    } catch (err: unknown) {
      showToast((err as Error).message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  // =========================================================================
  // Auth Handlers
  // =========================================================================
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setIsLoggingIn(true);
    try {
      const res = await apiRequest<AuthUser>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(loginForm),
      });
      localStorage.removeItem('ctu_logged_out');
      localStorage.setItem('ctu_auth_token', res.data.token);
      localStorage.setItem('ctu_auth_user', JSON.stringify(res.data));
      setAuthUser(res.data);
      showToast(`Đăng nhập thành công (${res.data.fullName})`);
    } catch (err: unknown) {
      setLoginError((err as Error).message);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('ctu_auth_token');
    localStorage.removeItem('ctu_auth_user');
    localStorage.setItem('ctu_logged_out', 'true');
    setShowStudentModal(false);
    setShowAddCourseModal(false);
    setEditingCourse(null);
    setWeightModalCourse(null);
    setRegisterModalCourse(null);
    setEditingGrade(null);
    setShowContractModal(false);
    setDetailContract(null);
    setEditingContract(null);
    setShowUserModal(false);
    setEditingUser(null);
    setAgentConfirmModalTarget(null);
    setLoginError(null);
    setLoginForm({ username: '', password: '' });
    setAuthUser(null);
  };

  // =========================================================================
  // User Management Handlers (ADMIN role)
  // =========================================================================
  const handleOpenAddUserModal = () => {
    setEditingUser(null);
    setShowUserModal(true);
  };

  const handleOpenEditUserModal = (user: UserItem) => {
    setEditingUser(user);
    setShowUserModal(true);
  };

  const handleSubmitUser = async (form: UserFormState) => {
    setIsSubmitting(true);
    try {
      if (editingUser) {
        await updateUser(editingUser.id, {
          fullName: form.fullName.trim(),
          email: form.email.trim() || undefined,
          newPassword: form.password.trim() ? form.password : undefined,
          status: form.status,
        });
        showToast(`Đã cập nhật tài khoản ${editingUser.username}!`);
      } else {
        const res = await createUser({
          username: form.username.trim().toLowerCase(),
          password: form.password,
          fullName: form.fullName.trim(),
          email: form.email.trim() || undefined,
        });
        showToast(`Đã tạo tài khoản ${res.data.username}!`);
      }
      setShowUserModal(false);
      setEditingUser(null);
      await loadUsersPage();
    } catch (err: unknown) {
      showToast((err as Error).message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteUser = async (user: UserItem) => {
    if (!window.confirm(`Bạn có chắc muốn xóa tài khoản ${user.username}?`)) return;
    try {
      await deleteUser(user.id);
      showToast(`Đã xóa tài khoản ${user.username}!`);
      await loadUsersPage();
    } catch (err: unknown) {
      showToast((err as Error).message, 'error');
    }
  };

  // =========================================================================
  // CRUD Handlers
  // =========================================================================
  const openAddStudentModal = async () => {
    activeAgentInsertRef.current = null;
    setEditingStudent(null);
    setStudentForm({
      studentId: 'Đang tạo mã...',
      fullName: '',
      dob: '2003-05-15',
      gender: 'FEMALE',
      deptId: departments[0]?.deptId || 1,
      academicStatus: 'ACTIVE',
    });
    setShowStudentModal(true);
    try {
      const res = await apiRequest<NextStudentIdResponse>('/api/students/next-id');
      setStudentForm((prev) => ({ ...prev, studentId: res.data.nextStudentId }));
    } catch {
      setStudentForm((prev) => ({ ...prev, studentId: 'Tự động sinh khi lưu' }));
    }
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      // Age validation >= 18 years old
      if (studentForm.dob) {
        const birth = new Date(studentForm.dob);
        const today = new Date();
        let age = today.getFullYear() - birth.getFullYear();
        const m = today.getMonth() - birth.getMonth();
        if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
          age--;
        }
        if (age < 18) {
          showToast('Sinh viên phải từ 18 tuổi trở lên (ngày sinh chưa đủ 18 tuổi)!', 'error');
          return;
        }
      }

      if (studentForm.academicStatus === 'GRADUATED') {
        const gpaValue = editingStudent?.gpa;
        if (gpaValue === null || gpaValue === undefined || Number.isNaN(Number(gpaValue))) {
          showToast('Không thể chuyển sang Tốt nghiệp khi sinh viên chưa có GPA!', 'error');
          return;
        }
      }

      if (editingStudent) {
        const updatedSid = editingStudent.studentId;
        const updatedName = studentForm.fullName;
        await apiRequest(`/api/students/${updatedSid}`, {
          method: 'PUT',
          body: JSON.stringify({
            fullName: studentForm.fullName,
            dob: studentForm.dob,
            gender: studentForm.gender,
            deptId: Number(studentForm.deptId),
            academicStatus: studentForm.academicStatus,
          }),
        });
        showToast('Cập nhật hồ sơ sinh viên thành công!');
        setShowStudentModal(false);
        setEditingStudent(null);
        loadStudentsPage();
        loadAllStudentsForSelect();
        if (activeTab === 'analytics') loadAnalyticsPage();
        finishActiveAgentInsert('update_student', {
          saved: true,
          summary: `Đã cập nhật hồ sơ sinh viên ${updatedSid} (${updatedName})`,
        });
        return;
      } else {
        const res = await apiRequest<StudentItem>('/api/students', {
          method: 'POST',
          body: JSON.stringify({
            fullName: studentForm.fullName,
            dob: studentForm.dob,
            gender: studentForm.gender,
            deptId: Number(studentForm.deptId),
            academicStatus: studentForm.academicStatus,
          }),
        });
        showToast(`Đã thêm sinh viên ${res.data.studentId} và khởi tạo bảng điểm!`);
        setShowStudentModal(false);
        setEditingStudent(null);
        loadStudentsPage();
        loadAllStudentsForSelect();
        if (activeTab === 'analytics') loadAnalyticsPage();
        finishActiveAgentInsert('create_student', {
          saved: true,
          summary: `Đã thêm sinh viên ${res.data.studentId} (${res.data.fullName})`,
        });
        return;
      }
      setShowStudentModal(false);
      setEditingStudent(null);
      loadStudentsPage();
    } catch (err: unknown) {
      showToast((err as Error).message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteStudent = async (studentId: string) => {
    if (!window.confirm(`Xác nhận xoá sinh viên ${studentId}?`)) return;
    try {
      await apiRequest<void>(`/api/students/${studentId}`, { method: 'DELETE' });
      showToast(`Đã xoá sinh viên ${studentId}`);
      loadStudentsPage();
    } catch (err: unknown) {
      showToast((err as Error).message, 'error');
    }
  };

  const handleUpdateGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingGrade) return;

    const mScore = Number(gradeForm.midtermScore);
    const fScore = Number(gradeForm.finalScore);

    if (isNaN(mScore) || mScore < 0 || mScore > 10) {
      showToast('Điểm giữa kỳ phải từ 0.0 đến 10.0!', 'error');
      return;
    }
    if (isNaN(fScore) || fScore < 0 || fScore > 10) {
      showToast('Điểm cuối kỳ phải từ 0.0 đến 10.0!', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      const updatedCourseId = editingGrade.courseId;
      const updatedStudentId = editingGrade.studentId;
      await apiRequest(`/api/grades/${editingGrade.enrollmentId}`, {
        method: 'PUT',
        body: JSON.stringify({
          midtermScore: mScore,
          finalScore: fScore,
          gradeStatus: gradeForm.gradeStatus,
        }),
      });
      showToast('Đã lưu điểm vào YugabyteDB và xoá cache Redis!');
      setEditingGrade(null);
      loadGradesPage(selectedCourseId);
      if (activeTab === 'analytics') loadAnalyticsPage();
      if (activeTab === 'students') loadStudentsPage();
      finishActiveAgentInsert('update_grade', {
        saved: true,
        summary: `Đã cập nhật điểm ${updatedCourseId} cho ${updatedStudentId}`,
      });
    } catch (err: unknown) {
      showToast((err as Error).message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateContract = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contractForm.studentId) {
      showToast('Vui lòng chọn sinh viên từ danh sách!', 'error');
      return;
    }
    const tuition = Number(contractForm.tuitionAmount);
    const scholarship = Number(contractForm.scholarshipDeduction);
    const paid = Number(contractForm.paidAmount);
    if (scholarship + paid > tuition) {
      showToast('Đã đóng + miễn giảm không được lớn hơn tổng học phí!', 'error');
      return;
    }
    setIsSubmitting(true);
    try {
      await apiRequest('/api/contracts', {
        method: 'POST',
        body: JSON.stringify({
          studentId: contractForm.studentId,
          semester: contractForm.semester,
          tuitionAmount: tuition,
          scholarshipDeduction: scholarship,
          paidAmount: paid,
        }),
      });
      const createdStudentId = contractForm.studentId;
      const createdSemester = contractForm.semester;
      showToast('Đã tạo hợp đồng học phí mới (ACID YugabyteDB)!');
      preservePrefilledTuitionRef.current = false;
      setShowContractModal(false);
      setContractStudentSearch('');
      setShowStudentDropdown(false);
      loadContractsPage();
      finishActiveAgentInsert('create_contract', {
        saved: true,
        summary: `Đã tạo hợp đồng học phí cho ${createdStudentId} (${createdSemester})`,
      });
    } catch (err: unknown) {
      showToast((err as Error).message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateContract = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingContract) return;
    const tuition = Number(editContractForm.tuitionAmount);
    const scholarship = Number(editContractForm.scholarshipDeduction);
    const paid = Number(editContractForm.paidAmount);
    if (scholarship + paid > tuition) {
      showToast('Đã đóng + miễn giảm không được lớn hơn tổng học phí!', 'error');
      return;
    }
    setIsSubmitting(true);
    try {
      const updatedCode = editingContract.contractCode;
      await apiRequest(`/api/contracts/${editingContract.contractId}`, {
        method: 'PUT',
        body: JSON.stringify({
          tuitionAmount: tuition,
          scholarshipDeduction: scholarship,
          paidAmount: paid,
        }),
      });
      showToast(`Đã cập nhật hợp đồng ${updatedCode}!`);
      setEditingContract(null);
      loadContractsPage();
      finishActiveAgentInsert(['update_contract', 'update_contract_payment'], {
        saved: true,
        summary: `Đã cập nhật hợp đồng ${updatedCode}`,
      });
    } catch (err: unknown) {
      showToast((err as Error).message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickPayContract = async (contract: ContractItem) => {
    try {
      await apiRequest(`/api/contracts/${contract.contractId}/payment-status`, {
        method: 'PATCH',
        body: JSON.stringify({ paymentStatus: 'PAID' }),
      });
      showToast(`Đã tất toán hợp đồng ${contract.contractCode}!`);
      loadContractsPage();
    } catch (err: unknown) {
      showToast((err as Error).message, 'error');
    }
  };

  // =========================================================================
  // Filtered Helpers (Flexible Search)
  // =========================================================================
  const filteredGradeItems = useMemo(() => {
    if (!courseGrades) return [];
    const q = gradeStudentSearch.trim().toLowerCase();
    if (!q) return courseGrades.items;
    return courseGrades.items.filter(
      (g) =>
        g.studentId.toLowerCase().includes(q) ||
        g.fullName.toLowerCase().includes(q) ||
        (g.academicRank && g.academicRank.toLowerCase().includes(q)) ||
        (g.letterGrade && g.letterGrade.toLowerCase().includes(q))
    );
  }, [courseGrades, gradeStudentSearch]);

  const filteredContractStudents = useMemo(() => {
    const q = contractStudentSearch.trim().toLowerCase();
    if (!q) return allStudentsForSelect.slice(0, 20);
    return allStudentsForSelect
      .filter(
        (s) =>
          s.studentId.toLowerCase().includes(q) ||
          s.fullName.toLowerCase().includes(q) ||
          s.deptName.toLowerCase().includes(q)
      )
      .slice(0, 20);
  }, [allStudentsForSelect, contractStudentSearch]);

  const navItems: NavItem[] = [
    { key: 'students', label: 'Quản lý Sinh viên', icon: <Users className="w-5 h-5" /> },
    {
      key: 'grades',
      label: 'Học phần & Điểm số',
      icon: <BookOpen className="w-5 h-5" />,
      subItems: [
        { key: 'subjects', label: 'Danh mục Học phần' },
        { key: 'courses', label: 'Đăng ký học phần' },
        { key: 'scores', label: 'Bảng điểm Sinh viên' },
      ],
    },
    { key: 'contracts', label: 'Hợp đồng Học phí', icon: <FileText className="w-5 h-5" /> },
    { key: 'analytics', label: 'Thống kê & Xếp hạng', icon: <BarChart3 className="w-5 h-5" /> },
    { key: 'users', label: 'Quản lý Người dùng', icon: <ShieldCheck className="w-5 h-5" /> },
  ];

  const currentTabInfo = navItems.find((n) => n.key === activeTab)!;

  const agentChat = useAgentChat({
    isOpen: isAgentOpen,
    activeTab,
    lang: 'vi',
    onDataMutated: handleAgentDataMutated,
    onInsertActionsProposed: handleAgentInsertProposed,
  });

  completeAgentPopupRef.current = agentChat.completePopupAction;
  cancelAgentActionRef.current = agentChat.cancelAction;

  if (!authUser) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4 font-sans">
        <div className="bg-white w-full max-w-md rounded-2xl border border-[#E2E8F0] shadow-lg p-8 space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#2563EB] flex items-center justify-center text-white font-bold text-lg shadow-sm">
              ĐH
            </div>
            <div>
              <h1 className="text-lg font-bold text-[#0F172A]">Hệ Thống Quản Lý Học Vụ</h1>
              <p className="text-xs text-[#64748B]">Sinh Viên Phân Tán • YugabyteDB + Redis</p>
            </div>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1.5">
                Tên đăng nhập
              </label>
              <input
                type="text"
                required
                value={loginForm.username}
                onChange={(e) => setLoginForm({ ...loginForm, username: e.target.value })}
                placeholder="Nhập tên đăng nhập..."
                className="w-full border border-[#E2E8F0] rounded-xl px-3.5 py-2.5 text-sm bg-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1.5">
                Mật khẩu
              </label>
              <input
                type="password"
                required
                value={loginForm.password}
                onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                placeholder="Nhập mật khẩu..."
                className="w-full border border-[#E2E8F0] rounded-xl px-3.5 py-2.5 text-sm bg-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>

            {loginError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{loginError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoggingIn}
              className="w-full bg-[#2563EB] hover:bg-blue-700 disabled:opacity-60 text-white font-semibold py-2.5 rounded-xl text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {isLoggingIn ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
              <span>{isLoggingIn ? 'Đang xác thực...' : 'Đăng nhập hệ thống'}</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen w-full flex bg-[#F8FAFC] text-[#0F172A] font-sans overflow-hidden">
      <Sidebar
        navItems={navItems}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        activeSubTab={gradeSubTab}
        onSelectSubTab={(tab, subKey) => {
          if (tab === 'grades') {
            setGradeSubTab(subKey as GradeSubTab);
          } else {
            setActiveTab(tab);
          }
        }}
        authUser={authUser}
        onLogout={handleLogout}
      />

      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        <Topbar
          currentTabLabel={currentTabInfo.label}
          wsOnlineUsers={wsOnlineUsers}
          wsDailyHits={wsDailyHits}
          isAgentOpen={isAgentOpen}
          onToggleAgent={() => setIsAgentOpen((v) => !v)}
        />

        <ToastBanner
          toast={toast}
          isAgentOpen={isAgentOpen}
          agentPanelWidth={agentPanelWidth}
          onDismiss={() => setToast(null)}
        />

        <main className="flex-1 min-w-0 p-8 overflow-y-auto space-y-6 relative">
          {activeTab === 'students' && (
            <StudentsPage
              studentSummary={studentSummary}
              students={students}
              departments={departments}
              studentDeptFilter={studentDeptFilter}
              onDeptFilterChange={setStudentDeptFilter}
              studentStatusFilter={studentStatusFilter}
              onStatusFilterChange={setStudentStatusFilter}
              studentQuery={studentQuery}
              onQueryChange={setStudentQuery}
              onRefresh={loadStudentsPage}
              onAddStudent={openAddStudentModal}
              onEditStudent={(st) => {
                activeAgentInsertRef.current = null;
                setEditingStudent(st);
                setStudentForm({
                  studentId: st.studentId,
                  fullName: st.fullName,
                  dob: st.dob,
                  gender: st.gender,
                  deptId: st.deptId,
                  academicStatus: st.academicStatus,
                });
                setShowStudentModal(true);
              }}
              onDeleteStudent={handleDeleteStudent}
            />
          )}

          {activeTab === 'grades' && (
            <GradesPage
              gradeSubTab={gradeSubTab}
              onSubTabChange={setGradeSubTab}
              subjects={subjects}
              isLoadingSubjects={isLoadingSubjects}
              isLoadingCourses={isLoadingCourses}
              departments={departments}
              subjectSearch={subjectSearch}
              onSubjectSearchChange={setSubjectSearch}
              subjectDeptFilter={subjectDeptFilter}
              onSubjectDeptFilterChange={setSubjectDeptFilter}
              onRefreshSubjects={loadSubjects}
              onOpenAddSubjectModal={handleOpenAddSubjectModal}
              onOpenEditSubjectModal={handleOpenEditSubjectModal}
              gradeYear={gradeYear}
              onYearChange={setGradeYear}
              gradeSemester={gradeSemester}
              onSemesterChange={setGradeSemester}
              academicYears={academicYears}
              courses={courses}
              selectedCourseId={selectedCourseId}
              onSelectCourseId={setSelectedCourseId}
              courseSearch={courseSearch}
              onCourseSearchChange={setCourseSearch}
              courseDeptFilter={courseDeptFilter}
              onCourseDeptFilterChange={setCourseDeptFilter}
              courseStatusFilter={courseStatusFilter}
              onCourseStatusFilterChange={setCourseStatusFilter}
              courseGrades={courseGrades}
              filteredGradeItems={filteredGradeItems}
              gradeStudentSearch={gradeStudentSearch}
              onGradeStudentSearchChange={setGradeStudentSearch}
              onRefresh={() => loadGradesPage(selectedCourseId)}
              onOpenAddYearModal={handleOpenAddYearModal}
              onOpenAddCourseModal={handleOpenAddCourseModal}
              onOpenEditCourseModal={handleOpenEditCourseModal}
              onOpenRegisterModal={handleOpenRegisterModal}
              onOpenWeightsModal={handleOpenWeightsModal}
              onEditGrade={(g) => {
                activeAgentInsertRef.current = null;
                setEditingGrade(g);
                setGradeForm({
                  midtermScore:
                    g.midtermScore !== null && g.midtermScore !== undefined
                      ? String(g.midtermScore)
                      : '',
                  finalScore:
                    g.finalScore !== null && g.finalScore !== undefined
                      ? String(g.finalScore)
                      : '',
                  gradeStatus: g.gradeStatus === 'SAVED' ? 'SAVED' : 'DRAFT',
                });
              }}
            />
          )}

          {activeTab === 'contracts' && (
            <ContractsPage
              contractSummary={contractSummary}
              contracts={contracts}
              contractYearFilter={contractYearFilter}
              contractSemesterFilter={contractSemesterFilter}
              academicYears={academicYears}
              onYearFilterChange={setContractYearFilter}
              onSemesterFilterChange={setContractSemesterFilter}
              contractStatusFilter={contractStatusFilter}
              onStatusFilterChange={setContractStatusFilter}
              contractQuery={contractQuery}
              onQueryChange={setContractQuery}
              onRefresh={loadContractsPage}
              onOpenCreateModal={() => {
                activeAgentInsertRef.current = null;
                preservePrefilledTuitionRef.current = false;
                const initialYear = academicYears[0]?.name || '2024 - 2025';
                setContractYear(initialYear);
                setContractHk('HK1');
                setCalculatedCredits(null);
                setContractForm({
                  studentId: '',
                  semester: `${initialYear} HK1`,
                  tuitionAmount: '15000000',
                  scholarshipDeduction: '0',
                  paidAmount: '0',
                });
                setContractStudentSearch('');
                setShowStudentDropdown(false);
                setShowContractModal(true);
              }}
              onViewDetail={setDetailContract}
              onEditContract={(c) => {
                activeAgentInsertRef.current = null;
                setEditingContract(c);
                setEditContractForm({
                  tuitionAmount: String(c.tuitionAmount),
                  scholarshipDeduction: String(c.scholarshipDeduction),
                  paidAmount: String(c.paidAmount),
                });
              }}
              onQuickPayContract={handleQuickPayContract}
            />
          )}

          {activeTab === 'analytics' && analyticsStats && (
            <AnalyticsPage
              analyticsStats={analyticsStats}
              leaderboard={leaderboard}
              departments={departments}
              rankingDeptId={rankingDeptId}
              onRankingDeptChange={(deptId) => {
                setRankingDeptId(deptId);
                loadLeaderboardWithDept(deptId);
              }}
              onRefresh={() => {
                loadAnalyticsPage();
                if (rankingDeptId) loadLeaderboardWithDept(rankingDeptId);
              }}
            />
          )}

          {activeTab === 'users' && (
            <UsersPage
              users={users}
              isLoadingUsers={isLoadingUsers}
              userSearch={userSearch}
              onUserSearchChange={setUserSearch}
              userStatusFilter={userStatusFilter}
              onUserStatusFilterChange={setUserStatusFilter}
              onRefresh={loadUsersPage}
              onAddUser={handleOpenAddUserModal}
              onEditUser={handleOpenEditUserModal}
              onDeleteUser={handleDeleteUser}
            />
          )}
        </main>
      </div>

      <AgentSidePanel
        isOpen={isAgentOpen}
        onClose={() => setIsAgentOpen(false)}
        width={agentPanelWidth}
        onWidthChange={setAgentPanelWidth}
        activeTab={activeTab}
        activeTabLabel={currentTabInfo.label}
        onNavigateTab={(tab) => {
          if (VALID_TABS.includes(tab as TabKey)) {
            setActiveTab(tab as TabKey);
          }
        }}
        messages={agentChat.messages}
        status={agentChat.status}
        isSending={agentChat.isSending}
        onSendMessage={agentChat.sendMessage}
        onConfirmAction={agentChat.confirmAction}
        onCancelAction={agentChat.cancelAction}
        onOpenInsertForm={openSingleInsertModalFromAgent}
        onClearHistory={agentChat.clearHistory}
      />

      <StudentModal
        isOpen={showStudentModal}
        editingStudent={editingStudent}
        studentForm={studentForm}
        onFormChange={setStudentForm}
        departments={departments}
        isSubmitting={isSubmitting}
        onClose={() => {
          setShowStudentModal(false);
          setEditingStudent(null);
          finishActiveAgentInsert(['create_student', 'update_student'], { saved: false });
        }}
        onSubmit={handleSaveStudent}
      />

      <GradeModal
        editingGrade={editingGrade}
        courseMidtermWeight={
          courseGrades?.midtermWeight ??
          courses.find((c) => c.courseId === selectedCourseId)?.midtermWeight
        }
        courseFinalWeight={
          courseGrades?.finalWeight ??
          courses.find((c) => c.courseId === selectedCourseId)?.finalWeight
        }
        gradeForm={gradeForm}
        onFormChange={setGradeForm}
        isSubmitting={isSubmitting}
        onClose={() => {
          setEditingGrade(null);
          finishActiveAgentInsert('update_grade', { saved: false });
        }}
        onSubmit={handleUpdateGrade}
      />

      <CourseWeightsModal
        course={weightModalCourse}
        weightForm={weightForm}
        onFormChange={setWeightForm}
        isSubmitting={isSubmitting}
        onClose={() => setWeightModalCourse(null)}
        onSubmit={handleSaveWeights}
      />

      <CreateContractModal
        isOpen={showContractModal}
        contractForm={contractForm}
        onFormChange={setContractForm}
        contractStudentSearch={contractStudentSearch}
        onStudentSearchChange={setContractStudentSearch}
        showStudentDropdown={showStudentDropdown}
        onShowStudentDropdownChange={setShowStudentDropdown}
        filteredContractStudents={filteredContractStudents}
        contractYear={contractYear}
        onContractYearChange={setContractYear}
        contractHk={contractHk}
        onContractHkChange={setContractHk}
        academicYears={academicYears}
        calculatedCredits={calculatedCredits}
        isSubmitting={isSubmitting}
        onOpenAddYearModal={handleOpenAddYearModal}
        onClose={() => {
          preservePrefilledTuitionRef.current = false;
          setShowContractModal(false);
          setShowStudentDropdown(false);
          setContractStudentSearch('');
          finishActiveAgentInsert('create_contract', { saved: false });
        }}
        onSubmit={handleCreateContract}
      />

      <EditContractModal
        editingContract={editingContract}
        editContractForm={editContractForm}
        onFormChange={setEditContractForm}
        isSubmitting={isSubmitting}
        onClose={() => {
          setEditingContract(null);
          finishActiveAgentInsert(['update_contract', 'update_contract_payment'], { saved: false });
        }}
        onSubmit={handleUpdateContract}
      />

      <ContractDetailModal
        detailContract={detailContract}
        contractCourses={contractCourses}
        loadingContractDetails={loadingContractDetails}
        onClose={() => setDetailContract(null)}
        onQuickPayContract={handleQuickPayContract}
      />

      <AcademicYearModal
        isOpen={showAddYearModal}
        yearForm={yearForm}
        existingYears={academicYears}
        isSubmitting={isSubmitting}
        onFormChange={setYearForm}
        onClose={() => {
          setShowAddYearModal(false);
          finishActiveAgentInsert('create_academic_year', { saved: false });
        }}
        onSubmit={handleCreateAcademicYear}
      />

      <AddCourseModal
        isOpen={showAddCourseModal}
        courseForm={courseForm}
        onFormChange={setCourseForm}
        departments={departments}
        subjects={subjects}
        existingCourses={allCourses}
        availableCourseSemesters={availableCourseSemesters}
        isSubmitting={isSubmitting}
        onClose={() => {
          setShowAddCourseModal(false);
          finishActiveAgentInsert('create_course', { saved: false });
        }}
        onSubmit={handleCreateCourse}
      />

      <SubjectModal
        open={showSubjectModal}
        editingSubject={editingSubject}
        initialValues={subjectModalInitialValues}
        departments={departments}
        onClose={() => {
          setShowSubjectModal(false);
          setEditingSubject(null);
          setSubjectModalInitialValues(null);
          finishActiveAgentInsert('create_subject', { saved: false });
        }}
        onSubmit={handleSubmitSubject}
      />

      <EditCourseModal
        editingCourse={editingCourse}
        editCourseForm={editCourseForm}
        onFormChange={setEditCourseForm}
        isSubmitting={isSubmitting}
        onClose={() => setEditingCourse(null)}
        onSubmit={handleUpdateCourse}
      />

      <CourseRegistrationModal
        registerModalCourse={registerModalCourse}
        regTab={regTab}
        onRegTabChange={setRegTab}
        enrolledStudents={enrolledStudents}
        students={students}
        selectedStudentIds={selectedStudentIds}
        onSelectedStudentIdsChange={setSelectedStudentIds}
        isLoadingEnrolled={isLoadingEnrolled}
        regStudentSearch={regStudentSearch}
        onRegStudentSearchChange={setRegStudentSearch}
        isSubmitting={isSubmitting}
        onRegisterSubmit={handleRegisterStudentsSubmit}
        onUnregisterStudent={handleUnregisterStudent}
        onCancelCourse={handleCancelCourse}
        onClose={() => setRegisterModalCourse(null)}
      />

      <UserModal
        open={showUserModal}
        editingUser={editingUser}
        isSubmitting={isSubmitting}
        onClose={() => {
          setShowUserModal(false);
          setEditingUser(null);
        }}
        onSubmit={handleSubmitUser}
      />

      {(() => {
        const activeConfirmCard = agentConfirmModalTarget
          ? agentChat.messages
              .find((m) => m.id === agentConfirmModalTarget.messageId)
              ?.actions?.find((c) => c.action.actionId === agentConfirmModalTarget.actionId) ||
            null
          : null;
        return (
          <AgentActionConfirmModal
            card={activeConfirmCard}
            onConfirm={async () => {
              if (!agentConfirmModalTarget || !activeConfirmCard) return;
              const ok = await agentChat.confirmAction(
                agentConfirmModalTarget.messageId,
                activeConfirmCard
              );
              if (ok) {
                setAgentConfirmModalTarget(null);
                if (
                  activeAgentInsertRef.current?.actionId === activeConfirmCard.action.actionId
                ) {
                  activeAgentInsertRef.current = null;
                  popNextAgentInsertModal();
                }
              }
            }}
            onClose={() => {
              if (activeConfirmCard?.state === 'EXECUTING') return;
              const target = agentConfirmModalTarget;
              setAgentConfirmModalTarget(null);
              if (target && activeConfirmCard) {
                if (
                  activeAgentInsertRef.current?.actionId === activeConfirmCard.action.actionId
                ) {
                  finishActiveAgentInsert(activeConfirmCard.action.actionType, { saved: false });
                } else if (
                  activeConfirmCard.state === 'PENDING' ||
                  activeConfirmCard.state === 'FAILED'
                ) {
                  agentChat.cancelAction(target.messageId, target.actionId);
                }
              }
            }}
          />
        );
      })()}

      <LoadingOverlay isLoading={isLoading} />
    </div>
  );
}
