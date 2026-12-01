import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Users,
  BookOpen,
  FileText,
  BarChart3,
  Server,
  Plus,
  Search,
  RefreshCw,
  Edit3,
  Trash2,
  Eye,
  CheckCircle2,
  AlertTriangle,
  Calendar,
  Clock,
  Ban,
  UserPlus,
  CheckSquare,
  Square,
  Wifi,
  WifiOff,
  TrendingUp,
  TrendingDown,
  Minus,
  Loader2,
  LogOut,
  Lock,
  UserCheck,
  Activity,
  X,
  Sliders,
  Percent,
} from 'lucide-react';
import {
  AcademicYearDto,
  SemesterDto,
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
  TranscriptResponse,
  AnalyticsStats,
  LeaderboardItem,
  ClusterNodesResponse,
  NextStudentIdResponse,
  WsClusterTelemetry,
} from './api/client';

type TabKey = 'students' | 'grades' | 'contracts' | 'analytics' | 'cluster';
type GradeSubTab = 'courses' | 'scores';

const VALID_TABS: TabKey[] = ['students', 'grades', 'contracts', 'analytics', 'cluster'];

function getInitialTab(): TabKey {
  const hash = window.location.hash.replace('#', '') as TabKey;
  if (VALID_TABS.includes(hash)) return hash;
  const saved = localStorage.getItem('ctu_active_tab') as TabKey | null;
  if (saved && VALID_TABS.includes(saved)) return saved;
  return 'students';
}

function getCurrentAcademicYearAndSemester(): { year: string; semester: string } {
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
  const [loginForm, setLoginForm] = useState({ username: 'admin', password: '' });
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // =========================================================================
  // Navigation & Global UI State
  // =========================================================================
  const [activeTab, setActiveTabState] = useState<TabKey>(getInitialTab);
  const setActiveTab = (tab: TabKey) => {
    setActiveTabState(tab);
    localStorage.setItem('ctu_active_tab', tab);
    window.location.hash = tab;
    if (tab === 'grades') {
      const current = getCurrentAcademicYearAndSemester();
      setGradeYear(current.year);
      setGradeSemester(current.semester);
    }
  };

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ msg, type });
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3800);
  };

  // =========================================================================
  // WebSocket Live Telemetry State (Online Users, Daily Hits, Dynamic Nodes)
  // =========================================================================
  const [wsConnected, setWsConnected] = useState(false);
  const [wsOnlineUsers, setWsOnlineUsers] = useState<number>(1);
  const [wsDailyHits, setWsDailyHits] = useState<number>(0);
  const [masterNodeId, setMasterNodeId] = useState<number>(1);
  const [activeNodeId, setActiveNodeId] = useState<number>(1);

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
  // Helper: Available course semesters (ongoing or upcoming, excluding ended or <= 2 months before end)
  const availableCourseSemesters = useMemo(() => {
    const now = new Date();
    const currentYear = now.getFullYear();
    const result: {
      value: string;
      label: string;
      defaultRegStart: string;
      defaultStart: string;
      defaultEnd: string;
    }[] = [];

    // Consider current year and next year
    const years = [currentYear, currentYear + 1];
    for (const year of years) {
      // HK1: ends June 30 of year + 1. Cutoff: 2 months before June 30 = April 30 of year + 1
      const hk1Cutoff = new Date(year + 1, 3, 30, 23, 59, 59);
      if (now <= hk1Cutoff) {
        result.push({
          value: `${year} - ${year + 1} HK1`,
          label: `Học kỳ 1 Năm học ${year} - ${year + 1}`,
          defaultRegStart: `${year}-11-15`,
          defaultStart: `${year}-12-20`,
          defaultEnd: `${year + 1}-05-30`,
        });
      }

      // HK2: ends Dec 31 of year + 1. Cutoff: 2 months before Dec 31 = October 31 of year + 1
      const hk2Cutoff = new Date(year + 1, 9, 31, 23, 59, 59);
      if (now <= hk2Cutoff) {
        result.push({
          value: `${year} - ${year + 1} HK2`,
          label: `Học kỳ 2 Năm học ${year} - ${year + 1}`,
          defaultRegStart: `${year + 1}-06-01`,
          defaultStart: `${year + 1}-07-15`,
          defaultEnd: `${year + 1}-12-15`,
        });
      }
    }

    if (result.length === 0) {
      result.push({
        value: `${currentYear} - ${currentYear + 1} HK1`,
        label: `Học kỳ 1 Năm học ${currentYear} - ${currentYear + 1}`,
        defaultRegStart: `${currentYear}-11-15`,
        defaultStart: `${currentYear}-12-20`,
        defaultEnd: `${currentYear + 1}-05-30`,
      });
    }

    return result;
  }, []);

  // Modal 1: Add new course state
  const [showAddCourseModal, setShowAddCourseModal] = useState<boolean>(false);
  const [courseForm, setCourseForm] = useState({
    courseId: '',
    courseName: '',
    deptId: 1,
    credits: 3,
    semester: '2026 - 2027 HK1',
    lecturerName: '',
    registrationStartDate: '2026-11-20',
    startDate: '2026-12-20',
    endDate: '2027-05-30',
    midtermWeight: '40',
    finalWeight: '60',
  });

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

  // Modal 2: Course registration state
  const [registerModalCourse, setRegisterModalCourse] = useState<CourseItem | null>(null);
  const [regTab, setRegTab] = useState<'select' | 'enrolled'>('select');
  const [enrolledStudents, setEnrolledStudents] = useState<EnrolledStudentItem[]>([]);
  const [selectedStudentIds, setSelectedStudentIds] = useState<Set<string>>(new Set());
  const [isLoadingEnrolled, setIsLoadingEnrolled] = useState<boolean>(false);
  const [regStudentSearch, setRegStudentSearch] = useState<string>('');

  const [gradeSubTab, setGradeSubTab] = useState<GradeSubTab>('courses');
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string>('CS403');
  const [gradeYear, setGradeYear] = useState<string>(() => getCurrentAcademicYearAndSemester().year);
  const [gradeSemester, setGradeSemester] = useState<string>(() => getCurrentAcademicYearAndSemester().semester);
  const [courseGrades, setCourseGrades] = useState<CourseGradesResponse | null>(null);
  const [courseSearch, setCourseSearch] = useState<string>('');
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

  // =========================================================================
  // Academic Years state
  const [academicYears, setAcademicYears] = useState<AcademicYearDto[]>([]);
  const [showAddYearModal, setShowAddYearModal] = useState(false);
  const [yearForm, setYearForm] = useState({ name: '2025 - 2026', startYear: 2025, endYear: 2026 });

  // Leaderboard college filter state
  const [rankingDeptId, setRankingDeptId] = useState<string>('');

  // Contract dialog year & semester selections
  const [contractYear, setContractYear] = useState('2024 - 2025');
  const [contractHk, setContractHk] = useState('HK1');
  const [calculatedCredits, setCalculatedCredits] = useState<number | null>(null);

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
  const [contractCourses, setContractCourses] = useState<{
    courseId: string;
    courseName: string;
    credits: number;
    pricePerCredit: number;
    totalAmount: number;
  }[]>([]);
  const [loadingContractDetails, setLoadingContractDetails] = useState<boolean>(false);
  const [editingContract, setEditingContract] = useState<ContractItem | null>(null);
  const [editContractForm, setEditContractForm] = useState({
    semester: '',
    tuitionAmount: '0',
    scholarshipDeduction: '0',
    paidAmount: '0',
    paymentStatus: 'PENDING' as 'PAID' | 'PARTIAL' | 'PENDING' | 'OVERDUE',
  });

  // Computed dynamic list of all semesters with contracts / academic years
  const contractAvailableSemesters = useMemo(() => {
    const semestersSet = new Set<string>();

    academicYears.forEach((ay) => {
      semestersSet.add(`${ay.name} HK1`);
      semestersSet.add(`${ay.name} HK2`);
    });

    contracts.forEach((c) => {
      if (c.semester && c.semester.trim()) {
        semestersSet.add(c.semester.trim());
      }
    });

    const list = Array.from(semestersSet).sort((a, b) => {
      return b.localeCompare(a, undefined, { numeric: true });
    });

    return list.map((sem) => {
      let label = sem;
      const match = sem.match(/(.*?)\s+(HK[12])/);
      if (match) {
        const yearPart = match[1].trim();
        const hkPart = match[2] === 'HK1' ? 'Học kỳ 1' : 'Học kỳ 2';
        label = `${hkPart} (${yearPart})`;
      }
      return { value: sem, label };
    });
  }, [academicYears, contracts]);

  // =========================================================================
  // Page 4: Analytics & Leaderboard State
  // =========================================================================
  const [analyticsStats, setAnalyticsStats] = useState<AnalyticsStats | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardItem[]>([]);

  // =========================================================================
  // Page 5: Cluster 4-Node Monitoring State
  // =========================================================================
  const [clusterData, setClusterData] = useState<ClusterNodesResponse | null>(null);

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
        setContractForm((prev) => ({
          ...prev,
          semester,
          tuitionAmount: String(res.data.tuitionAmount),
        }));
      })
      .catch(() => {
        if (active) setCalculatedCredits(null);
      });

    return () => {
      active = false;
    };
  }, [showContractModal, contractForm.studentId, contractYear, contractHk]);

  // =========================================================================
  // Formatters
  // =========================================================================
  const formatVnd = (amount: number) => Number(amount || 0).toLocaleString('vi-VN');

  const formatGpa = (val: number | string | null | undefined): string => {
    if (val === null || val === undefined || val === '') return '—';
    const num = Number(val);
    return isNaN(num) ? '—' : num.toFixed(2);
  };

  const formatScore = (val: number | string | null | undefined): string => {
    if (val === null || val === undefined || val === '') return '—';
    const num = Number(val);
    return isNaN(num) ? '—' : num.toFixed(1);
  };

  const parseLocalDate = (dateStr?: string | null): Date | null => {
    if (!dateStr) return null;
    const dateOnlyMatch = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (dateOnlyMatch) {
      const year = Number(dateOnlyMatch[1]);
      const month = Number(dateOnlyMatch[2]);
      const day = Number(dateOnlyMatch[3]);
      return new Date(year, month - 1, day, 0, 0, 0, 0);
    }
    const parsed = new Date(dateStr);
    if (isNaN(parsed.getTime())) return null;
    parsed.setHours(0, 0, 0, 0);
    return parsed;
  };

  const addMonthsLocal = (date: Date, months: number): Date => {
    const targetMonth = date.getMonth() + months;
    const result = new Date(date.getFullYear(), targetMonth, 1, date.getHours(), date.getMinutes(), date.getSeconds(), date.getMilliseconds());
    const lastDayOfTargetMonth = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
    result.setDate(Math.min(date.getDate(), lastDayOfTargetMonth));
    return result;
  };

  const sanitizeIntegerInput = (value: string): string => value.replace(/[^0-9]/g, '');

  const preventNonIntegerKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (['.', ',', 'e', 'E', '-', '+'].includes(e.key)) {
      e.preventDefault();
    }
  };

  const validateWeightInputs = (
    mwRaw: string,
    fwRaw: string
  ): { valid: boolean; error?: string; mw?: number; fw?: number } => {
    const mwTrim = mwRaw.trim();
    const fwTrim = fwRaw.trim();
    if (!/^\d+$/.test(mwTrim) || !/^\d+$/.test(fwTrim)) {
      return {
        valid: false,
        error: 'Tỉ lệ điểm phải là số nguyên không âm (chỉ nhập 0 - 100, không nhập số thập phân).',
      };
    }
    const mw = Number(mwTrim);
    const fw = Number(fwTrim);
    if (mw < 0 || fw < 0) {
      return { valid: false, error: 'Tỉ lệ giữa kỳ và cuối kỳ không được là số âm (>= 0%).' };
    }
    if (fw < 40) {
      return { valid: false, error: `Tỉ lệ điểm cuối kỳ không được dưới 40% (Hiện tại: ${fw}%).` };
    }
    if (mw + fw !== 100) {
      return { valid: false, error: `Tổng 2 tỉ lệ phải bằng đúng 100% (Hiện tại: ${mw + fw}%).` };
    }
    return { valid: true, mw, fw };
  };

  const isPastTwoWeeksFromStart = (startDateStr?: string): boolean => {
    const start = parseLocalDate(startDateStr);
    if (!start) return false;
    start.setDate(start.getDate() + 14);
    start.setHours(23, 59, 59, 999);
    return new Date() > start;
  };

  const checkCanUpdateGrade = (course?: CourseItem | null): { allowed: boolean; reason?: string } => {
    if (!course) return { allowed: true };
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const start = parseLocalDate(course.startDate);
    const end = parseLocalDate(course.endDate);
    const hasStarted = start ? today >= start : false;

    if (course.status === 'CANCELLED') {
      return { allowed: false, reason: 'Học phần đã bị hủy, không thể nhập hoặc cập nhật điểm!' };
    }
    if (course.status === 'REGISTRATION' && !hasStarted) {
      return { allowed: false, reason: 'Học phần đang ở trạng thái mở đăng ký, chưa bắt đầu học nên không thể nhập điểm!' };
    }
    if (start && today < start) {
      return { allowed: false, reason: `Chưa đến thời gian nhập điểm (Môn học bắt đầu từ ${formatDateOnly(course.startDate)})!` };
    }
    if (end) {
      const endPlusOneMonth = addMonthsLocal(end, 1);
      endPlusOneMonth.setHours(23, 59, 59, 999);
      if (new Date() > endPlusOneMonth) {
        return { allowed: false, reason: `Đã quá thời hạn nhập điểm (quá 1 tháng kể từ ngày kết thúc môn học: ${formatDateOnly(course.endDate)})!` };
      }
    }
    return { allowed: true };
  };

  const formatDateOnly = (d?: string) => {
    if (!d) return '—';
    try {
      const parts = d.split('-');
      if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
      return new Date(d).toLocaleDateString('vi-VN');
    } catch {
      return d;
    }
  };

  const formatDateTime = (iso: string) => {
    try {
      return new Date(iso).toLocaleString('vi-VN');
    } catch {
      return iso;
    }
  };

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
        ws.onopen = () => {
          if (!unmounted) setWsConnected(true);
        };
        ws.onmessage = (event) => {
          try {
            const payload = JSON.parse(event.data) as WsClusterTelemetry;
            if (payload.type === 'CLUSTER_TELEMETRY') {
              setWsOnlineUsers(payload.onlineUsers);
              setWsDailyHits(payload.dailyHits);
              setMasterNodeId(payload.masterNodeId);
              setActiveNodeId(payload.activeNodeId);
              if (payload.cluster) {
                setClusterData(payload.cluster);
              }
            }
          } catch {
            // ignore malformed ws message
          }
        };
        ws.onclose = () => {
          if (!unmounted) {
            setWsConnected(false);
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

  const handleCreateAcademicYear = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/academic-years', {
        method: 'POST',
        body: JSON.stringify(yearForm),
      });
      showToast('Đã tạo năm học mới thành công!');
      setContractYear(yearForm.name.trim());
      setShowAddYearModal(false);
      loadAcademicYears();
    } catch (err: unknown) {
      showToast((err as Error).message, 'error');
    }
  };

  const loadLeaderboardWithDept = useCallback(async (deptId?: string) => {
    try {
      const url = deptId ? `/api/analytics/leaderboard?deptId=${deptId}&top=10` : '/api/analytics/leaderboard?top=10';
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
    setIsLoading(true);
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
      setIsLoading(false);
    }
  }, [studentDeptFilter, studentStatusFilter, studentQuery]);

  const loadAllStudentsForSelect = useCallback(async () => {
    try {
      const res = await apiRequest<PagedResponse<StudentItem>>('/api/students?page=0&size=100');
      setAllStudentsForSelect(res.data.items);
    } catch {
      // ignore
    }
  }, []);

  const loadGradesPage = useCallback(
    async (courseIdToLoad = selectedCourseId, overrideSemester?: string) => {
      setIsLoading(true);
      try {
        const params = new URLSearchParams();
        const sem = overrideSemester !== undefined ? overrideSemester : (gradeSemester || gradeYear || '');
        if (sem.trim()) params.set('semester', sem.trim());
        if (courseSearch.trim()) params.set('q', courseSearch.trim());

        const coursesRes = await apiRequest<{ items: CourseItem[] }>(`/api/courses?${params.toString()}`);
        const items = coursesRes.data.items;
        setCourses(items);

        let targetCourseId = courseIdToLoad;
        if (items.length > 0) {
          const exists = items.some((c) => c.courseId === targetCourseId);
          if (!exists) {
            targetCourseId = items[0].courseId;
            setSelectedCourseId(targetCourseId);
          }
        }

        if (targetCourseId) {
          const gradesRes = await apiRequest<CourseGradesResponse>(`/api/grades/course/${targetCourseId}`);
          setCourseGrades(gradesRes.data);
        } else {
          setCourseGrades(null);
        }
      } catch (e: unknown) {
        showToast((e as Error).message, 'error');
      } finally {
        setIsLoading(false);
      }
    },
    [selectedCourseId, gradeSemester, gradeYear, courseSearch]
  );

  const loadContractsPage = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({ page: '0', size: '50' });
      if (contractStatusFilter) params.set('paymentStatus', contractStatusFilter);
      if (contractSemesterFilter) params.set('semester', contractSemesterFilter);
      if (contractQuery.trim()) params.set('q', contractQuery.trim());

      const sumParams = new URLSearchParams();
      if (contractSemesterFilter) sumParams.set('semester', contractSemesterFilter);

      const [sumRes, listRes] = await Promise.all([
        apiRequest<ContractSummary>(`/api/contracts/summary?${sumParams.toString()}`),
        apiRequest<PagedResponse<ContractItem>>(`/api/contracts?${params.toString()}`),
      ]);
      setContractSummary(sumRes.data);
      setContracts(listRes.data.items);
    } catch (e: unknown) {
      showToast((e as Error).message, 'error');
    } finally {
      setIsLoading(false);
    }
  }, [contractStatusFilter, contractSemesterFilter, contractQuery]);

  const loadAnalyticsPage = useCallback(async () => {
    setIsLoading(true);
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
      setIsLoading(false);
    }
  }, []);

  const loadClusterPage = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await apiRequest<ClusterNodesResponse>('/api/cluster/nodes');
      setClusterData(res.data);
      setActiveNodeId(res.data.servedByNode);
    } catch (e: unknown) {
      showToast((e as Error).message, 'error');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authUser) return;
    loadDepartments();
    loadAcademicYears();
  }, [authUser, loadDepartments, loadAcademicYears]);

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
      if (activeTab === 'cluster') loadClusterPage();
    }, 180);
    return () => window.clearTimeout(timer);
  }, [
    authUser,
    activeTab,
    selectedCourseId,
    gradeSemester,
    gradeYear,
    contractSemesterFilter,
    loadStudentsPage,
    loadGradesPage,
    loadContractsPage,
    loadAllStudentsForSelect,
    loadAnalyticsPage,
    loadClusterPage,
  ]);

  // =========================================================================
  // Auth Handlers
  // =========================================================================
  // Handlers for Add Course & Course Registration
  const handleOpenAddCourseModal = () => {
    const firstSem = availableCourseSemesters[0];
    const initialDeptId = departments[0]?.deptId || 1;
    setCourseForm({
      courseId: '',
      courseName: '',
      deptId: initialDeptId,
      credits: 3,
      semester: firstSem ? firstSem.value : '2026 - 2027 HK1',
      lecturerName: '',
      registrationStartDate: firstSem ? firstSem.defaultRegStart : '2026-11-20',
      startDate: firstSem ? firstSem.defaultStart : '2026-12-20',
      endDate: firstSem ? firstSem.defaultEnd : '2027-05-30',
      midtermWeight: '40',
      finalWeight: '60',
    });
    setShowAddCourseModal(true);
  };

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseForm.courseName.trim()) {
      showToast('Vui lòng nhập tên học phần', 'error');
      return;
    }
    const regD = parseLocalDate(courseForm.registrationStartDate);
    const startD = parseLocalDate(courseForm.startDate);
    const endD = parseLocalDate(courseForm.endDate);
    if (!regD || !startD || !endD) {
      showToast('Vui lòng nhập đầy đủ các mốc thời gian', 'error');
      return;
    }
    if (regD >= startD) {
      showToast('Ngày bắt đầu đăng ký phải trước ngày bắt đầu môn học', 'error');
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
      await apiRequest<CourseItem>('/api/courses', {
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
        }),
      });
      showToast('Thêm học phần thành công!');
      setShowAddCourseModal(false);
      loadGradesPage();
    } catch (err: unknown) {
      showToast((err as Error).message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenEditCourseModal = (course: CourseItem) => {
    setEditingCourse(course);
    const lecturerVal =
      !course.lecturerName || course.lecturerName.trim() === '' || course.lecturerName === 'Chưa phân công'
        ? ''
        : course.lecturerName;
    setEditCourseForm({
      courseId: course.courseId,
      courseName: course.courseName,
      credits: course.credits,
      lecturerName: lecturerVal,
      registrationStartDate: course.registrationStartDate || '',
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
    const regD = parseLocalDate(editCourseForm.registrationStartDate);
    const startD = parseLocalDate(editCourseForm.startDate);
    const endD = parseLocalDate(editCourseForm.endDate);
    if (regD && startD && regD >= startD) {
      showToast('Ngày bắt đầu đăng ký phải trước ngày bắt đầu môn học', 'error');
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
      showToast('Cập nhật học phần thành công!');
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

  const loadEnrolledStudents = async (courseId: string) => {
    setIsLoadingEnrolled(true);
    try {
      const res = await apiRequest<EnrolledStudentItem[]>(`/api/courses/${courseId}/students`);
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
    loadEnrolledStudents(course.courseId);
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
        body: JSON.stringify({ studentIds: Array.from(selectedStudentIds) }),
      });
      showToast(`Đã đăng ký thành công cho ${selectedStudentIds.size} sinh viên!`);
      setSelectedStudentIds(new Set());
      await loadEnrolledStudents(registerModalCourse.courseId);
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
      showToast('Đã quá thời hạn hủy đăng ký học phần (quá 2 tuần kể từ ngày bắt đầu môn học)!', 'error');
      return;
    }
    if (!window.confirm(`Bạn có chắc chắn muốn hủy đăng ký học phần ${registerModalCourse.courseId} cho sinh viên ${student.fullName} (${student.studentId})?`)) {
      return;
    }
    setIsSubmitting(true);
    try {
      await apiRequest<void>(`/api/courses/${registerModalCourse.courseId}/register/${student.studentId}`, {
        method: 'DELETE',
      });
      showToast(`Đã hủy đăng ký cho sinh viên ${student.fullName}`);
      await loadEnrolledStudents(registerModalCourse.courseId);
      loadGradesPage();
    } catch (err: unknown) {
      showToast((err as Error).message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancelCourse = async () => {
    if (!registerModalCourse) return;
    if (!window.confirm(`CẢNH BÁO: Bạn có chắc chắn muốn hủy học phần "${registerModalCourse.courseName}" (${registerModalCourse.courseId})?\n\nHọc phần sẽ chuyển sang trạng thái ĐÃ HỦY và không thể đăng ký thêm.`)) {
      return;
    }
    setIsSubmitting(true);
    try {
      await apiRequest<void>(`/api/courses/${registerModalCourse.courseId}/cancel`, {
        method: 'POST',
      });
      showToast('Học phần đã chuyển sang trạng thái ĐÃ HỦY');
      setRegisterModalCourse(null);
      loadGradesPage();
    } catch (err: unknown) {
      showToast((err as Error).message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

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
    setLoginError(null);
    setLoginForm({ username: 'admin', password: '' });
    setAuthUser(null);
  };

  // =========================================================================
  // CRUD Handlers
  // =========================================================================
  const openAddStudentModal = async () => {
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

    if (editingStudent) {
        await apiRequest(`/api/students/${editingStudent.studentId}`, {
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
    setIsSubmitting(true);
    try {
      await apiRequest('/api/contracts', {
        method: 'POST',
        body: JSON.stringify({
          studentId: contractForm.studentId,
          semester: contractForm.semester,
          tuitionAmount: Number(contractForm.tuitionAmount),
          scholarshipDeduction: Number(contractForm.scholarshipDeduction),
          paidAmount: Number(contractForm.paidAmount),
        }),
      });
      showToast('Đã tạo hợp đồng học phí mới (ACID YugabyteDB)!');
      setShowContractModal(false);
      setContractStudentSearch('');
      loadContractsPage();
    } catch (err: unknown) {
      showToast((err as Error).message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateContract = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingContract) return;
    setIsSubmitting(true);
    try {
      await apiRequest(`/api/contracts/${editingContract.contractId}`, {
        method: 'PUT',
        body: JSON.stringify({
          semester: editContractForm.semester,
          tuitionAmount: Number(editContractForm.tuitionAmount),
          scholarshipDeduction: Number(editContractForm.scholarshipDeduction),
          paidAmount: Number(editContractForm.paidAmount),
          paymentStatus: editContractForm.paymentStatus,
        }),
      });
      showToast(`Đã cập nhật hợp đồng ${editingContract.contractCode}!`);
      setEditingContract(null);
      loadContractsPage();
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

  const handleSimulateFailure = async (nodeId: number, currentStatus: string) => {
    const down = currentStatus === 'UP';
    try {
      await apiRequest(`/api/cluster/nodes/${nodeId}/simulate-failure`, {
        method: 'POST',
        body: JSON.stringify({ down }),
      });
      showToast(
        down
          ? `Đã giả lập ngắt kết nối Node 0${nodeId}. Raft & Sentinel tự động chuyển đổi!`
          : `Đã khôi phục kết nối Node 0${nodeId}!`
      );
      loadClusterPage();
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

  const navItems: Array<{ key: TabKey; label: string; icon: React.ReactNode }> = [
    { key: 'students', label: 'Quản lý Sinh viên', icon: <Users className="w-5 h-5" /> },
    { key: 'grades', label: 'Học phần & Điểm số', icon: <BookOpen className="w-5 h-5" /> },
    { key: 'contracts', label: 'Hợp đồng Học phí', icon: <FileText className="w-5 h-5" /> },
    { key: 'analytics', label: 'Thống kê & Xếp hạng', icon: <BarChart3 className="w-5 h-5" /> },
    { key: 'cluster', label: 'Giám sát Cụm 4 Node', icon: <Server className="w-5 h-5" /> },
  ];

  const currentTabInfo = navItems.find((n) => n.key === activeTab)!;

  // =========================================================================
  // Login Gate (shown after explicit logout)
  // =========================================================================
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
                placeholder="admin"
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

          <div className="pt-4 border-t border-[#E2E8F0] text-xs text-[#64748B] flex flex-col gap-1">
            <span>
              Quản trị viên: <strong className="text-[#0F172A]">admin / admin123</strong>
            </span>
            <span>
              Giảng viên: <strong className="text-[#0F172A]">gv01 / 123456</strong>
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-[#0F172A] font-sans">
      {/* =================================================================== */}
      {/* LEFT SIDEBAR (Fixed Light Modern Theme #F8FAFC + #2563EB Active)   */}
      {/* =================================================================== */}
      <aside className="w-[244px] shrink-0 bg-[#F8FAFC] border-r border-[#E2E8F0] flex flex-col justify-between select-none">
        <div>
          {/* Logo + 2-line Title */}
          <div className="h-[112px] px-4 pt-8 flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#2563EB] flex items-center justify-center text-white font-bold text-lg shadow-xs shrink-0">
              ĐH
            </div>
            <div className="w-[145px] text-[11px] font-bold leading-[1.2] text-[#0F172A] pt-1">
              Hệ Thống Quản Lý
              <br />
              Học Vụ &amp; Sinh Viên Phân Tán
            </div>
          </div>

          {/* Navigation Menu */}
          <nav className="mt-4 space-y-1.5 pr-4">
            {navItems.map((item) => {
              const isActive = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => setActiveTab(item.key)}
                  className={`w-[228px] h-[48px] flex items-center gap-3 px-4 rounded-r-lg text-[14px] transition-all relative ${
                    isActive
                      ? 'bg-[#EEF2F6] text-[#2563EB] font-bold before:content-[""] before:absolute before:left-0 before:top-0 before:bottom-0 before:w-1 before:bg-[#2563EB]'
                      : 'text-[#334155] font-normal hover:bg-slate-100'
                  }`}
                >
                  <span className={isActive ? 'text-[#2563EB]' : 'text-[#64748B]'}>{item.icon}</span>
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Live WebSocket Cluster Telemetry Pill in Sidebar Footer */}
        <div className="p-4 border-t border-[#E2E8F0] space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-[#64748B] font-medium">Socket Trực tuyến</span>
            <span
              className={`inline-flex items-center gap-1 font-semibold ${
                wsConnected ? 'text-emerald-600' : 'text-amber-600'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  wsConnected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
                }`}
              />
              {wsConnected ? 'Đang kết nối' : 'Đang nối lại'}
            </span>
          </div>
          <div className="flex items-center justify-between text-[#334155]">
            <span>Node phục vụ:</span>
            <span className="font-bold text-[#2563EB]">Node 0{activeNodeId}</span>
          </div>
          <div className="flex items-center justify-between text-[#334155]">
            <span>Master hiện tại:</span>
            <span className="font-bold text-emerald-700">Node 0{masterNodeId}</span>
          </div>
        </div>
      </aside>

      {/* =================================================================== */}
      {/* MAIN CONTENT AREA                                                   */}
      {/* =================================================================== */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="h-16 bg-white border-b border-[#E2E8F0] px-8 flex items-center justify-between shrink-0">
          {/* Breadcrumb */}
          <div className="flex items-center gap-2 text-sm">
            <span className="text-[#64748B]">Trang chủ</span>
            <span className="text-[#94A3B8]">&gt;</span>
            <span className="font-semibold text-[#0F172A]">{currentTabInfo.label}</span>
          </div>

          <div className="flex items-center gap-5">
            {/* Live Socket Telemetry Summary */}
            <div className="hidden md:flex items-center gap-3 text-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-3 py-1.5 text-[#475569]">
              <span className="flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                <strong>{wsOnlineUsers}</strong> trực tuyến
              </span>
              <span className="text-[#CBD5E1]">|</span>
              <span className="flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-[#2563EB]" />
                <strong>{wsDailyHits.toLocaleString('vi-VN')}</strong> lượt hôm nay
              </span>
            </div>

            {/* Admin Profile + Logout */}
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-[#2563EB] text-white font-bold text-xs flex items-center justify-center">
                {authUser?.username ? authUser.username.slice(0, 2).toUpperCase() : "AD"}
              </div>
              <div className="leading-tight">
                <div className="text-sm font-bold text-[#0F172A]">{authUser?.fullName || "Quản trị viên Hệ thống"}</div>
                <div className="text-[11px] text-[#64748B]">{authUser?.role || "ADMIN"}</div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                title="Đăng xuất"
                className="ml-2 p-2 rounded-lg text-[#64748B] hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Top-Right Toast Notification (Fixed Position) */}
        {toast && (
          <div
            className={`fixed top-6 right-6 z-50 px-4 py-3 rounded-xl shadow-xl text-sm font-medium flex items-center gap-2.5 border transition-all ${
              toast.type === 'error'
                ? 'bg-red-600 text-white border-red-700'
                : 'bg-[#0F172A] text-white border-slate-700'
            }`}
          >
            {toast.type === 'error' ? (
              <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            )}
            <span>{toast.msg}</span>
            <button onClick={() => setToast(null)} className="ml-2 opacity-70 hover:opacity-100">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Page Body */}
        <main className="flex-1 p-8 overflow-y-auto space-y-6 relative">
          {/* Global Loading Banner */}
          {isLoading && (
            <div className="flex items-center gap-2 text-xs font-semibold text-[#2563EB] bg-blue-50 border border-blue-200 px-3.5 py-2 rounded-xl w-fit">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Đang đồng bộ dữ liệu từ cụm phân tán...</span>
            </div>
          )}

          {/* =============================================================== */}
          {/* PAGE 1: STUDENT MANAGEMENT (/students)                           */}
          {/* =============================================================== */}
          {activeTab === 'students' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-[#0F172A]">Quản lý Sinh viên</h1>
                  <p className="text-sm text-[#475569]">
                    Quản lý hồ sơ sinh viên toàn trường (Tự động cấp mã &amp; khởi tạo bảng điểm).
                  </p>
                </div>

                <button
                  onClick={openAddStudentModal}
                  className="bg-[#2563EB] hover:bg-blue-700 text-white px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 shadow-xs"
                >
                  <Plus className="w-4 h-4" />
                  <span>Thêm sinh viên</span>
                </button>
              </div>

              {/* 4 KPI Cards */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="bg-white p-5 rounded-xl border border-[#E2E8F0] shadow-xs">
                  <div className="text-xs font-medium text-[#64748B]">Tổng số sinh viên</div>
                  <div className="text-2xl font-bold text-[#0F172A] mt-1">
                    {studentSummary.totalStudents}
                  </div>
                </div>
                <div className="bg-white p-5 rounded-xl border border-[#E2E8F0] shadow-xs">
                  <div className="text-xs font-medium text-[#64748B]">Đang theo học</div>
                  <div className="text-2xl font-bold text-emerald-600 mt-1">
                    {studentSummary.activeStudents}
                  </div>
                </div>
                <div className="bg-white p-5 rounded-xl border border-[#E2E8F0] shadow-xs">
                  <div className="text-xs font-medium text-[#64748B]">Đang bảo lưu</div>
                  <div className="text-2xl font-bold text-amber-600 mt-1">
                    {studentSummary.onLeaveStudents}
                  </div>
                </div>
                <div className="bg-white p-5 rounded-xl border border-[#E2E8F0] shadow-xs">
                  <div className="text-xs font-medium text-[#64748B]">Đã tốt nghiệp</div>
                  <div className="text-2xl font-bold text-[#2563EB] mt-1">
                    {studentSummary.graduatedStudents}
                  </div>
                </div>
              </div>

              {/* Filter Toolbar */}
              <div className="bg-white p-4 rounded-xl border border-[#E2E8F0] flex flex-wrap items-center gap-3">
                <select
                  value={studentDeptFilter}
                  onChange={(e) => setStudentDeptFilter(e.target.value)}
                  className="border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm bg-[#F8FAFC]"
                >
                  <option value="">Tất cả các khoa</option>
                  {departments.map((d) => (
                    <option key={d.deptId} value={d.deptId}>
                      {d.deptName}
                    </option>
                  ))}
                </select>

                <select
                  value={studentStatusFilter}
                  onChange={(e) => setStudentStatusFilter(e.target.value)}
                  className="border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm bg-[#F8FAFC]"
                >
                  <option value="">Tất cả trạng thái</option>
                  <option value="ACTIVE">Đang học</option>
                  <option value="ON_LEAVE">Bảo lưu</option>
                  <option value="GRADUATED">Tốt nghiệp</option>
                </select>

                <div className="flex-1 min-w-[260px] flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={studentQuery}
                      onChange={(e) => setStudentQuery(e.target.value)}
                      placeholder="Tìm kiếm linh hoạt theo MSSV, họ tên hoặc tên khoa..."
                      className="w-full pl-9 pr-3 py-2 border border-[#E2E8F0] rounded-lg text-sm bg-[#F8FAFC]"
                    />
                  </div>
                  <button
                    onClick={loadStudentsPage}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-[#0F172A] rounded-lg text-sm font-medium"
                  >
                    Làm mới
                  </button>
                </div>
              </div>

              {/* Students Data Table */}
              <div className="bg-white rounded-xl border border-[#E2E8F0] overflow-hidden shadow-xs">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#475569] font-semibold">
                      <th className="py-3.5 px-4">Mã SV</th>
                      <th className="py-3.5 px-4">Họ tên</th>
                      <th className="py-3.5 px-4">Ngày sinh</th>
                      <th className="py-3.5 px-4">Giới tính</th>
                      <th className="py-3.5 px-4">Khoa</th>
                      <th className="py-3.5 px-4">GPA</th>
                      <th className="py-3.5 px-4">Trạng thái</th>
                      <th className="py-3.5 px-4 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {students.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-8 text-center text-[#64748B]">
                          Không tìm thấy sinh viên phù hợp.
                        </td>
                      </tr>
                    ) : (
                      students.map((st) => (
                        <tr key={st.studentId} className="hover:bg-slate-50 transition-colors">
                          <td className="py-3.5 px-4 font-semibold text-[#2563EB]">{st.studentId}</td>
                          <td className="py-3.5 px-4 font-medium text-[#0F172A]">{st.fullName}</td>
                          <td className="py-3.5 px-4 text-[#475569]">{st.dob}</td>
                          <td className="py-3.5 px-4 text-[#475569]">
                            {st.gender === 'FEMALE' ? 'Nữ' : 'Nam'}
                          </td>
                          <td className="py-3.5 px-4 text-[#334155]">{st.deptName}</td>
                          <td className="py-3.5 px-4 font-bold text-[#0F172A]">
                            {formatGpa(st.gpa)}
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                                st.academicStatus === 'ACTIVE'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : st.academicStatus === 'ON_LEAVE'
                                  ? 'bg-amber-50 text-amber-700'
                                  : 'bg-blue-50 text-[#2563EB]'
                              }`}
                            >
                              {st.academicStatus === 'ACTIVE'
                                ? 'Đang học'
                                : st.academicStatus === 'ON_LEAVE'
                                ? 'Bảo lưu'
                                : 'Tốt nghiệp'}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right space-x-2">
                            <button
                              onClick={() => {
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
                              className="p-1.5 rounded-lg hover:bg-blue-50 text-[#2563EB]"
                              title="Chỉnh sửa"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteStudent(st.studentId)}
                              className="p-1.5 rounded-lg hover:bg-red-50 text-red-600"
                              title="Xoá"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* PAGE 2: COURSES & GRADES (Separated Courses and Grades)           */}
          {/* =============================================================== */}
          {activeTab === 'grades' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-[#0F172A]">Học phần &amp; Điểm số</h1>
                  <p className="text-sm text-[#475569]">
                    Quản lý danh mục học phần mở và cập nhật điểm số từng sinh viên theo môn học.
                  </p>
                </div>

                {/* Sub-tabs separating Courses vs Student Grades */}
                <div className="inline-flex bg-white border border-[#E2E8F0] p-1 rounded-xl shadow-xs">
                  <button
                    onClick={() => setGradeSubTab('courses')}
                    className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
                      gradeSubTab === 'courses'
                        ? 'bg-[#2563EB] text-white shadow-xs'
                        : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    Danh sách Học phần
                  </button>
                  <button
                    onClick={() => setGradeSubTab('scores')}
                    className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
                      gradeSubTab === 'scores'
                        ? 'bg-[#2563EB] text-white shadow-xs'
                        : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    Bảng điểm Sinh viên
                  </button>
                </div>
              </div>

              {/* Sub-tab 1: Courses List */}
              {gradeSubTab === 'courses' && (
                <div className="bg-white rounded-xl border border-[#E2E8F0] overflow-hidden shadow-xs">
                  <div className="px-5 py-4 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <div className="font-bold text-[#0F172A]">Danh mục Học phần</div>
                      <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 text-[#2563EB]">
                        {gradeSemester ? gradeSemester : gradeYear ? `Năm học ${gradeYear}` : 'Tất cả học kỳ'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {/* Filter Academic Year */}
                      <select
                        value={gradeYear}
                        onChange={(e) => {
                          const y = e.target.value;
                          setGradeYear(y);
                          if (y) {
                            setGradeSemester(`${y} HK1`);
                          } else {
                            setGradeSemester('');
                          }
                        }}
                        className="border border-[#E2E8F0] rounded-lg px-2.5 py-1.5 text-xs bg-[#F8FAFC] font-medium text-[#0F172A]"
                        title="Lọc năm học"
                      >
                        <option value="">Tất cả năm học</option>
                        {academicYears.length > 0 ? (
                          academicYears.map((y) => (
                            <option key={y.id} value={y.name}>
                              Năm {y.name}
                            </option>
                          ))
                        ) : (
                          <>
                            <option value="2026 - 2027">Năm 2026 - 2027</option>
                            <option value="2025 - 2026">Năm 2025 - 2026</option>
                            <option value="2024 - 2025">Năm 2024 - 2025</option>
                            <option value="2023 - 2024">Năm 2023 - 2024</option>
                          </>
                        )}
                      </select>

                      {/* Filter Semester */}
                      <select
                        value={gradeSemester}
                        onChange={(e) => setGradeSemester(e.target.value)}
                        className="border border-[#E2E8F0] rounded-lg px-2.5 py-1.5 text-xs bg-[#F8FAFC] font-medium text-[#0F172A]"
                        title="Lọc học kỳ"
                      >
                        <option value="">Tất cả học kỳ</option>
                        {gradeYear ? (
                          <>
                            <option value={`${gradeYear} HK1`}>Học kỳ 1 ({gradeYear})</option>
                            <option value={`${gradeYear} HK2`}>Học kỳ 2 ({gradeYear})</option>
                          </>
                        ) : (
                          academicYears.flatMap((y) => [
                            <option key={`${y.id}-1`} value={`${y.name} HK1`}>
                              Học kỳ 1 ({y.name})
                            </option>,
                            <option key={`${y.id}-2`} value={`${y.name} HK2`}>
                              Học kỳ 2 ({y.name})
                            </option>,
                          ])
                        )}
                      </select>

                      <div className="relative">
                        <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-2.5" />
                        <input
                          type="text"
                          value={courseSearch}
                          onChange={(e) => setCourseSearch(e.target.value)}
                          placeholder="Tìm mã HP, tên môn hoặc GV..."
                          className="pl-9 pr-3 py-1.5 border border-[#E2E8F0] rounded-lg text-xs bg-[#F8FAFC] w-52"
                        />
                      </div>
                      <button
                        onClick={() => loadGradesPage(selectedCourseId)}
                        className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 transition-colors"
                        title="Làm mới"
                      >
                        <RefreshCw className="w-4 h-4" />
                      </button>

                      {/* Add Course Button */}
                      <button
                        type="button"
                        onClick={handleOpenAddCourseModal}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Thêm học phần</span>
                      </button>
                    </div>
                  </div>

                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#475569] font-semibold text-xs">
                        <th className="py-3 px-3">Mã HP</th>
                        <th className="py-3 px-3">Tên học phần</th>
                        <th className="py-3 px-2 text-center">TC</th>
                        <th className="py-3 px-3">Học kỳ</th>
                        <th className="py-3 px-3">Giảng viên</th>
                        <th className="py-3 px-2 text-center">Số SV</th>
                        <th className="py-3 px-3">Lịch học & ĐK</th>
                        <th className="py-3 px-3 text-center">Trạng thái</th>
                        <th className="py-3 px-3 text-right">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0] text-xs">
                      {courses.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="py-8 text-center text-slate-500">
                            Chưa có học phần nào cho học kỳ được chọn.
                          </td>
                        </tr>
                      ) : (
                        courses.map((c) => (
                          <tr
                            key={c.courseId}
                            className={`transition-colors ${
                              selectedCourseId === c.courseId ? 'bg-blue-50/40' : 'hover:bg-slate-50'
                            }`}
                          >
                            <td className="py-3 px-3 font-bold text-[#2563EB] whitespace-nowrap">{c.courseId}</td>
                            <td className="py-3 px-3 font-medium text-[#0F172A]">
                              <div>{c.courseName}</div>
                              <div className="text-[11px] text-[#64748B]">{c.deptName}</div>
                            </td>
                            <td className="py-3 px-2 text-center font-semibold text-slate-700">{c.credits}</td>
                            <td className="py-3 px-3 text-[#475569] whitespace-nowrap">{c.semester}</td>
                            <td className="py-3 px-3 text-[#334155]">
                              {!c.lecturerName || c.lecturerName.trim() === '' || c.lecturerName === 'Chưa phân công' ? (
                                <div>
                                  <span className="text-amber-600 font-semibold flex items-center gap-1">
                                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                    Chưa phân công
                                  </span>
                                  {c.status !== 'CANCELLED' && c.status !== 'COMPLETED' && (
                                    <span className="block text-[10px] text-rose-600 font-medium">
                                      (Hủy nếu thiếu GV khi bắt đầu)
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <span>{c.lecturerName}</span>
                              )}
                            </td>
                            <td className="py-3 px-2 text-center font-semibold">
                              <span className={c.enrolledCount < 5 && c.status === 'REGISTRATION' ? 'text-amber-600' : 'text-slate-800'}>
                                {c.enrolledCount}
                              </span>
                              {c.status === 'REGISTRATION' && c.enrolledCount < 5 && (
                                <span className="block text-[10px] text-amber-600 font-normal">(&lt; 5 SV)</span>
                              )}
                            </td>
                            <td className="py-3 px-3 text-[#64748B] whitespace-nowrap">
                              <div>BĐ: {formatDateOnly(c.startDate)}</div>
                              <div>KT: {formatDateOnly(c.endDate)}</div>
                            </td>
                            <td className="py-3 px-3 text-center whitespace-nowrap">
                              {c.status === 'CANCELLED' && (
                                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                                  Đã hủy
                                </span>
                              )}
                              {c.status === 'COMPLETED' && (
                                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                                  Kết thúc
                                </span>
                              )}
                              {c.status === 'STARTED' && (
                                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  Đang học
                                </span>
                              )}
                              {(!c.status || c.status === 'REGISTRATION') && (
                                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                                  Mở ĐK
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-3 text-right whitespace-nowrap">
                              <div className="flex items-center justify-end gap-1.5">
                                {(() => {
                                  const isEnded =
                                    c.status === 'COMPLETED' ||
                                    c.status === 'CANCELLED' ||
                                    Boolean(c.endDate && new Date(c.endDate) < new Date());
                                  return isEnded ? (
                                    <button
                                      type="button"
                                      disabled
                                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-400 border border-slate-200 text-xs font-medium cursor-not-allowed opacity-60"
                                      title={
                                        c.status === 'CANCELLED'
                                          ? 'Không thể sửa học phần đã hủy'
                                          : 'Không thể sửa học phần đã kết thúc'
                                      }
                                    >
                                      <Edit3 className="w-3.5 h-3.5" />
                                      <span>Sửa</span>
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => handleOpenEditCourseModal(c)}
                                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200 text-xs font-semibold transition-colors"
                                      title="Chỉnh sửa mã HP, giảng viên, số tín chỉ, ngày học"
                                    >
                                      <Edit3 className="w-3.5 h-3.5" />
                                      <span>Sửa</span>
                                    </button>
                                  );
                                })()}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedCourseId(c.courseId);
                                    setGradeSubTab('scores');
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-[#EEF2F6] text-[#2563EB] hover:bg-blue-100 text-xs font-semibold transition-colors"
                                  title="Xem bảng điểm học phần này"
                                >
                                  Bảng điểm
                                </button>
                                {c.canRegister ? (
                                  <button
                                    type="button"
                                    onClick={() => handleOpenRegisterModal(c)}
                                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-colors"
                                    title="Đăng ký hoặc quản lý danh sách sinh viên"
                                  >
                                    <UserPlus className="w-3.5 h-3.5" />
                                    <span>Đăng ký</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled
                                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-400 border border-slate-200 text-xs font-medium cursor-not-allowed"
                                    title={
                                      c.status === 'CANCELLED'
                                        ? 'Học phần đã hủy'
                                        : c.status === 'COMPLETED'
                                        ? 'Học phần đã kết thúc'
                                        : 'Không trong thời gian đăng ký (đã quá 2 tuần sau khi bắt đầu)'
                                    }
                                  >
                                    <Ban className="w-3.5 h-3.5" />
                                    <span>Hết hạn</span>
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Sub-tab 2: Student Grades by Course */}
              {gradeSubTab === 'scores' && (
                <div className="bg-white rounded-xl border border-[#E2E8F0] overflow-hidden shadow-xs">
                  <div className="px-5 py-4 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-2.5">
                      {/* Filter Academic Year */}
                      <select
                        value={gradeYear}
                        onChange={(e) => {
                          const y = e.target.value;
                          setGradeYear(y);
                          if (y) {
                            setGradeSemester(`${y} HK1`);
                          } else {
                            setGradeSemester('');
                          }
                        }}
                        className="border border-[#E2E8F0] rounded-lg px-2.5 py-1.5 text-xs bg-[#F8FAFC] font-medium text-[#0F172A]"
                        title="Lọc năm học"
                      >
                        <option value="">Tất cả năm học</option>
                        {academicYears.length > 0 ? (
                          academicYears.map((y) => (
                            <option key={y.id} value={y.name}>
                              Năm {y.name}
                            </option>
                          ))
                        ) : (
                          <>
                            <option value="2026 - 2027">Năm 2026 - 2027</option>
                            <option value="2025 - 2026">Năm 2025 - 2026</option>
                            <option value="2024 - 2025">Năm 2024 - 2025</option>
                            <option value="2023 - 2024">Năm 2023 - 2024</option>
                          </>
                        )}
                      </select>

                      {/* Filter Semester */}
                      <select
                        value={gradeSemester}
                        onChange={(e) => setGradeSemester(e.target.value)}
                        className="border border-[#E2E8F0] rounded-lg px-2.5 py-1.5 text-xs bg-[#F8FAFC] font-medium text-[#0F172A]"
                        title="Lọc học kỳ"
                      >
                        <option value="">Tất cả học kỳ</option>
                        {gradeYear ? (
                          <>
                            <option value={`${gradeYear} HK1`}>Học kỳ 1 ({gradeYear})</option>
                            <option value={`${gradeYear} HK2`}>Học kỳ 2 ({gradeYear})</option>
                          </>
                        ) : (
                          academicYears.flatMap((y) => [
                            <option key={`${y.id}-1`} value={`${y.name} HK1`}>
                              Học kỳ 1 ({y.name})
                            </option>,
                            <option key={`${y.id}-2`} value={`${y.name} HK2`}>
                              Học kỳ 2 ({y.name})
                            </option>,
                          ])
                        )}
                      </select>

                      <span className="text-xs font-semibold text-[#475569]">Chọn học phần:</span>
                      <select
                        value={selectedCourseId}
                        onChange={(e) => setSelectedCourseId(e.target.value)}
                        className="border border-[#E2E8F0] rounded-lg px-3 py-1.5 text-xs font-semibold text-[#2563EB] bg-[#F8FAFC] max-w-xs"
                      >
                        {courses.map((c) => (
                          <option key={c.courseId} value={c.courseId}>
                            {c.courseId} — {c.courseName} ({c.credits} TC • {c.semester})
                          </option>
                        ))}
                      </select>
                      {courseGrades && (
                        <span className="text-xs text-[#64748B]">
                          ({courseGrades.lecturerName} • {courseGrades.credits} tín chỉ)
                        </span>
                      )}
                    </div>

                    <div className="relative">
                      <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-2.5" />
                      <input
                        type="text"
                        value={gradeStudentSearch}
                        onChange={(e) => setGradeStudentSearch(e.target.value)}
                        placeholder="Tìm MSSV, họ tên hoặc xếp loại..."
                        className="pl-9 pr-3 py-1.5 border border-[#E2E8F0] rounded-lg text-sm bg-[#F8FAFC] w-64"
                      />
                    </div>
                  </div>

                  {(() => {
                    const currentCourse = courses.find((c) => c.courseId === selectedCourseId);
                    const gradePerm = checkCanUpdateGrade(currentCourse);

                    return courseGrades && (
                      <div>
                        {!gradePerm.allowed && (
                          <div className="mx-6 mb-3 p-3 bg-amber-50 border border-amber-200 rounded-lg flex items-center gap-2 text-xs text-amber-800">
                            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
                            <span><strong>Ràng buộc nhập điểm:</strong> {gradePerm.reason}</span>
                          </div>
                        )}

                        {/* Course-level grade weights configuration bar */}
                        <div className="mx-6 mb-3 p-3 bg-blue-50/70 border border-blue-200 rounded-lg flex flex-wrap items-center justify-between gap-3 text-xs">
                          <div className="flex items-center gap-2 text-blue-900">
                            <span className="font-semibold text-blue-800">Tỉ lệ tính điểm học phần:</span>
                            <span className="px-2 py-0.5 bg-white border border-blue-200 rounded font-bold text-blue-700">
                              Giữa kỳ: {courseGrades.midtermWeight ?? currentCourse?.midtermWeight ?? 40}%
                            </span>
                            <span>+</span>
                            <span className="px-2 py-0.5 bg-white border border-blue-200 rounded font-bold text-blue-700">
                              Cuối kỳ: {courseGrades.finalWeight ?? currentCourse?.finalWeight ?? 60}%
                            </span>
                            <span className="text-slate-500 font-normal ml-1">
                              (Áp dụng chung cho toàn bộ sinh viên trong học phần)
                            </span>
                          </div>
                          <button
                            type="button"
                            disabled={currentCourse?.status === 'CANCELLED'}
                            onClick={() =>
                              handleOpenWeightsModal(
                                currentCourse ||
                                  courses.find((c) => c.courseId === courseGrades.courseId) || {
                                    courseId: courseGrades.courseId,
                                    courseName: courseGrades.courseName,
                                    credits: courseGrades.credits,
                                    semester: courseGrades.semester,
                                    lecturerName: courseGrades.lecturerName,
                                    deptId: 0,
                                    deptName: '',
                                    enrolledCount: courseGrades.items.length,
                                    midtermWeight: courseGrades.midtermWeight,
                                    finalWeight: courseGrades.finalWeight,
                                  }
                              )
                            }
                            className="flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#2563EB] text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed font-semibold text-xs shadow-xs transition-colors cursor-pointer"
                            title={
                              currentCourse?.status === 'CANCELLED'
                                ? 'Học phần đã hủy, không thể cấu hình tỉ lệ điểm'
                                : 'Cấu hình tỉ lệ điểm giữa kỳ & cuối kỳ cho học phần này'
                            }
                          >
                            <Sliders className="w-3.5 h-3.5" />
                            <span>Cấu hình tỉ lệ điểm</span>
                          </button>
                        </div>

                        <table className="w-full text-left border-collapse text-sm">
                          <thead>
                            <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#475569] font-semibold">
                              <th className="py-3 px-4">Mã SV</th>
                              <th className="py-3 px-4">Họ tên</th>
                              <th className="py-3 px-4">Điểm Giữa kỳ ({courseGrades.midtermWeight ?? currentCourse?.midtermWeight ?? 40}%)</th>
                              <th className="py-3 px-4">Điểm Cuối kỳ ({courseGrades.finalWeight ?? currentCourse?.finalWeight ?? 60}%)</th>
                              <th className="py-3 px-4">Tổng kết</th>
                              <th className="py-3 px-4">Xếp loại</th>
                              <th className="py-3 px-4">Trạng thái</th>
                              <th className="py-3 px-4 text-right">Chỉnh sửa điểm</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E2E8F0]">
                            {filteredGradeItems.length === 0 ? (
                              <tr>
                                <td colSpan={8} className="py-8 text-center text-[#64748B]">
                                  Không có bản ghi điểm phù hợp.
                                </td>
                              </tr>
                            ) : (
                              filteredGradeItems.map((g) => (
                                <tr key={g.enrollmentId} className="hover:bg-slate-50">
                                  <td className="py-3 px-4 font-semibold text-[#2563EB]">{g.studentId}</td>
                                  <td className="py-3 px-4 font-medium text-[#0F172A]">{g.fullName}</td>
                                  <td className="py-3 px-4">
                                    {formatScore(g.midtermScore)}
                                  </td>
                                  <td className="py-3 px-4">
                                    {formatScore(g.finalScore)}
                                  </td>
                                  <td className="py-3 px-4 font-bold text-[#0F172A]">
                                    {formatScore(g.totalScore)}
                                  </td>
                                  <td className="py-3 px-4">
                                    <span className="font-medium text-[#334155]">
                                      {g.academicRank || '—'} {g.letterGrade ? `(${g.letterGrade})` : ''}
                                    </span>
                                  </td>
                                  <td className="py-3 px-4">
                                    <span
                                      className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                        g.gradeStatus === 'SAVED'
                                          ? 'bg-emerald-50 text-emerald-700'
                                          : 'bg-amber-50 text-amber-700'
                                      }`}
                                    >
                                      {g.gradeStatus === 'SAVED' ? 'Đã lưu' : 'Chưa lưu'}
                                    </span>
                                  </td>
                                  <td className="py-3 px-4 text-right">
                                    <button
                                      onClick={() => {
                                        if (!gradePerm.allowed) {
                                          showToast(gradePerm.reason || 'Không thể cập nhật điểm học phần này!', 'error');
                                          return;
                                        }
                                        setEditingGrade(g);
                                        setGradeForm({
                                          midtermScore: g.midtermScore !== null && g.midtermScore !== undefined ? String(g.midtermScore) : '',
                                          finalScore: g.finalScore !== null && g.finalScore !== undefined ? String(g.finalScore) : '',
                                          gradeStatus: g.gradeStatus === 'SAVED' ? 'SAVED' : 'DRAFT',
                                        });
                                      }}
                                      disabled={!gradePerm.allowed}
                                      className={`px-3 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 ${
                                        gradePerm.allowed
                                          ? 'bg-[#EEF2F6] text-[#2563EB] hover:bg-blue-100 cursor-pointer'
                                          : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                                      }`}
                                      title={gradePerm.allowed ? 'Sửa điểm cho sinh viên này' : gradePerm.reason}
                                    >
                                      <Edit3 className="w-3.5 h-3.5" />
                                      <span>Sửa điểm</span>
                                    </button>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>
          )}

          {/* =============================================================== */}
          {/* PAGE 3: TUITION CONTRACTS (/contracts - Strict ACID, No Cache)   */}
          {/* =============================================================== */}
          {activeTab === 'contracts' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-[#0F172A]">Hợp đồng Học phí</h1>
                  <p className="text-sm text-[#475569]">
                    Quản lý học phí, miễn giảm học bổng và công nợ sinh viên
                  </p>
                </div>

                <button
                  onClick={() => {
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
                    setShowContractModal(true);
                  }}
                  className="bg-[#2563EB] hover:bg-blue-700 text-white px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 shadow-xs"
                >
                  <Plus className="w-4 h-4" />
                  <span>Tạo hợp đồng</span>
                </button>
              </div>

              {/* 4 Financial KPI Cards (VND) */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="bg-white p-5 rounded-xl border border-[#E2E8F0] shadow-xs">
                  <div className="text-xs font-medium text-[#64748B]">Tổng phải thu</div>
                  <div className="text-xl font-bold text-[#0F172A] mt-1">
                    {formatVnd(contractSummary.totalReceivable)} <span className="text-xs font-normal">VND</span>
                  </div>
                </div>
                <div className="bg-white p-5 rounded-xl border border-[#E2E8F0] shadow-xs">
                  <div className="text-xs font-medium text-[#64748B]">Đã thu</div>
                  <div className="text-xl font-bold text-emerald-600 mt-1">
                    {formatVnd(contractSummary.totalCollected)} <span className="text-xs font-normal">VND</span>
                  </div>
                </div>
                <div className="bg-white p-5 rounded-xl border border-[#E2E8F0] shadow-xs">
                  <div className="text-xs font-medium text-[#64748B]">Còn công nợ</div>
                  <div className="text-xl font-bold text-red-600 mt-1">
                    {formatVnd(contractSummary.totalDebt)} <span className="text-xs font-normal">VND</span>
                  </div>
                </div>
                <div className="bg-white p-5 rounded-xl border border-[#E2E8F0] shadow-xs">
                  <div className="text-xs font-medium text-[#64748B]">Số tiền miễn giảm</div>
                  <div className="text-xl font-bold text-[#2563EB] mt-1">
                    {formatVnd(contractSummary.totalScholarship)} <span className="text-xs font-normal">VND</span>
                  </div>
                </div>
              </div>

              {/* Filters */}
              <div className="bg-white p-4 rounded-xl border border-[#E2E8F0] flex flex-wrap items-center gap-3">
                <select
                  value={contractSemesterFilter}
                  onChange={(e) => setContractSemesterFilter(e.target.value)}
                  className="border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm bg-[#F8FAFC] font-medium"
                >
                  <option value="">Tất cả học kỳ</option>
                  {contractAvailableSemesters.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>

                <select
                  value={contractStatusFilter}
                  onChange={(e) => setContractStatusFilter(e.target.value)}
                  className="border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm bg-[#F8FAFC]"
                >
                  <option value="">Tất cả trạng thái thanh toán</option>
                  <option value="PAID">Đã thanh toán</option>
                  <option value="PARTIAL">Thanh toán một phần</option>
                  <option value="PENDING">Chưa thanh toán</option>
                  <option value="OVERDUE">Quá hạn</option>
                </select>

                <div className="relative flex-1 min-w-[260px]">
                  <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={contractQuery}
                    onChange={(e) => setContractQuery(e.target.value)}
                    placeholder="Tìm kiếm linh hoạt theo mã hợp đồng, mã SV hoặc họ tên..."
                    className="w-full pl-9 pr-3 py-2 border border-[#E2E8F0] rounded-lg text-sm bg-[#F8FAFC]"
                  />
                </div>
                <button
                  onClick={loadContractsPage}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-sm font-medium"
                >
                  Làm mới
                </button>
              </div>

              {/* Contracts Table */}
              <div className="bg-white rounded-xl border border-[#E2E8F0] overflow-x-auto shadow-xs">
                <table className="w-full min-w-[1050px] text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#475569] font-semibold text-xs whitespace-nowrap">
                      <th className="py-2.5 px-3 whitespace-nowrap">Mã hợp đồng</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">Mã SV</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">Họ tên</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">Học kỳ</th>
                      <th className="py-2.5 px-3 whitespace-nowrap text-right">Tổng học phí</th>
                      <th className="py-2.5 px-3 whitespace-nowrap text-right">Miễn giảm</th>
                      <th className="py-2.5 px-3 whitespace-nowrap text-right">Đã thanh toán</th>
                      <th className="py-2.5 px-3 whitespace-nowrap text-right">Còn lại</th>
                      <th className="py-2.5 px-3 whitespace-nowrap text-center">Trạng thái</th>
                      <th className="py-2.5 px-3 whitespace-nowrap text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {contracts.map((c) => (
                      <tr key={c.contractId} className="hover:bg-slate-50 transition-colors">
                        <td className="py-2.5 px-3 font-bold text-[#2563EB] whitespace-nowrap">{c.contractCode}</td>
                        <td className="py-2.5 px-3 font-medium whitespace-nowrap">{c.studentId}</td>
                        <td className="py-2.5 px-3 font-medium text-[#0F172A] whitespace-nowrap">{c.fullName}</td>
                        <td className="py-2.5 px-3 text-[#475569] whitespace-nowrap font-medium">{c.semester}</td>
                        <td className="py-2.5 px-3 whitespace-nowrap text-right font-medium">{formatVnd(c.tuitionAmount)}</td>
                        <td className="py-2.5 px-3 text-[#2563EB] whitespace-nowrap text-right font-medium">{formatVnd(c.scholarshipDeduction)}</td>
                        <td className="py-2.5 px-3 text-emerald-700 font-medium whitespace-nowrap text-right">{formatVnd(c.paidAmount)}</td>
                        <td className="py-2.5 px-3 font-bold text-[#0F172A] whitespace-nowrap text-right">{formatVnd(c.amountDue)}</td>
                        <td className="py-2.5 px-3 whitespace-nowrap text-center">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                              c.paymentStatus === 'PAID'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : c.paymentStatus === 'PARTIAL'
                                ? 'bg-blue-50 text-[#2563EB] border border-blue-200'
                                : c.paymentStatus === 'PENDING'
                                ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                : 'bg-red-50 text-red-700 border border-red-200'
                            }`}
                          >
                            {c.paymentStatus === 'PAID'
                              ? 'Đã thanh toán'
                              : c.paymentStatus === 'PARTIAL'
                              ? 'Thanh toán một phần'
                              : c.paymentStatus === 'PENDING'
                              ? 'Chưa thanh toán'
                              : 'Quá hạn'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap">
                            {/* Detail Button */}
                            <button
                              onClick={() => setDetailContract(c)}
                              className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#334155] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
                              title="Xem chi tiết hợp đồng"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Chi tiết</span>
                            </button>

                            {/* Edit Button */}
                            <button
                              onClick={() => {
                                setEditingContract(c);
                                setEditContractForm({
                                  semester: c.semester,
                                  tuitionAmount: String(c.tuitionAmount),
                                  scholarshipDeduction: String(c.scholarshipDeduction),
                                  paidAmount: String(c.paidAmount),
                                  paymentStatus: c.paymentStatus,
                                });
                              }}
                              className="px-2 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#2563EB] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
                              title="Chỉnh sửa hợp đồng"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Sửa</span>
                            </button>

                            {/* Status-specific Action Button */}
                            {c.paymentStatus === 'PENDING' && (
                              <button
                                onClick={() => handleQuickPayContract(c)}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                              >
                                Tất toán
                              </button>
                            )}
                            {c.paymentStatus === 'PARTIAL' && (
                              <button
                                onClick={() => handleQuickPayContract(c)}
                                className="px-2.5 py-1 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                              >
                                Thu tiếp
                              </button>
                            )}
                            {c.paymentStatus === 'OVERDUE' && (
                              <button
                                onClick={() => handleQuickPayContract(c)}
                                className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                              >
                                Thu nợ gấp
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* PAGE 4: ANALYTICS & RANKING                                      */}
          {/* =============================================================== */}
          {activeTab === 'analytics' && analyticsStats && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-[#0F172A]">Thống kê &amp; Xếp hạng</h1>
                <p className="text-sm text-[#475569]">
                  Tổng hợp chỉ số học vụ toàn trường và Bảng xếp hạng Top GPA thời gian thực (Redis ZSET).
                </p>
              </div>

              {/* Clean Academic Summary KPI Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white p-5 rounded-xl border border-[#E2E8F0] shadow-xs">
                  <div className="text-xs font-medium text-[#64748B]">Tổng số sinh viên</div>
                  <div className="text-2xl font-bold text-[#0F172A] mt-2">
                    {analyticsStats.totalStudents.toLocaleString('vi-VN')}
                  </div>
                </div>

                <div className="bg-white p-5 rounded-xl border border-[#E2E8F0] shadow-xs">
                  <div className="text-xs font-medium text-[#64748B]">GPA trung bình toàn trường</div>
                  <div className="text-2xl font-bold text-[#2563EB] mt-2">
                    {formatGpa(analyticsStats.averageGpa)}
                  </div>
                </div>

                <div className="bg-white p-5 rounded-xl border border-[#E2E8F0] shadow-xs">
                  <div className="text-xs font-medium text-[#64748B]">Thủ khoa hiện tại (Top 1 ZSET)</div>
                  <div className="text-xl font-bold text-emerald-600 mt-2 truncate">
                    {leaderboard[0] && leaderboard[0].gpa !== null && leaderboard[0].gpa !== undefined
                      ? `${leaderboard[0].fullName} (${formatGpa(leaderboard[0].gpa)})`
                      : 'Chưa có dữ liệu'}
                  </div>
                </div>
              </div>

              {/* Top GPA Leaderboard (Redis ZSET) */}
              <div className="bg-white rounded-xl border border-[#E2E8F0] overflow-hidden shadow-xs">
                <div className="px-6 py-4 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-[#0F172A]">Bảng xếp hạng Top GPA Sinh viên theo Khoa</h3>
                    <p className="text-xs text-[#64748B]">Xếp hạng tự động theo điểm tích luỹ GPA (hệ 4.0) tách biệt theo từng Khoa</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-[#64748B] font-medium">Khoa / Viện:</span>
                      <select
                        value={rankingDeptId}
                        onChange={(e) => {
                          setRankingDeptId(e.target.value);
                          loadLeaderboardWithDept(e.target.value);
                        }}
                        className="border border-[#E2E8F0] rounded-lg px-2.5 py-1.5 text-xs bg-white text-[#0F172A] font-semibold"
                      >
                        <option value="">Toàn trường (Tất cả các Khoa)</option>
                        {departments.map((d) => (
                          <option key={d.deptId} value={d.deptId}>{d.deptName}</option>
                        ))}
                      </select>
                    </div>
                    <button
                      onClick={() => {
                        loadAnalyticsPage();
                        if (rankingDeptId) loadLeaderboardWithDept(rankingDeptId);
                      }}
                    className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-xs font-semibold flex items-center gap-1.5 text-[#334155]"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Cập nhật</span>
                  </button>
                  </div>
                </div>
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#475569] font-semibold">
                      <th className="py-3 px-4 w-20">Hạng</th>
                      <th className="py-3 px-4">Mã SV</th>
                      <th className="py-3 px-4">Họ tên</th>
                      <th className="py-3 px-4">Khoa</th>
                      <th className="py-3 px-4">Điểm GPA</th>
                      <th className="py-3 px-4 text-right">Biến động</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {leaderboard.map((item) => (
                      <tr key={item.studentId} className="hover:bg-slate-50">
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-bold ${
                              item.rank === 1
                                ? 'bg-amber-100 text-amber-700'
                                : item.rank === 2
                                ? 'bg-slate-200 text-slate-700'
                                : item.rank === 3
                                ? 'bg-orange-100 text-orange-700'
                                : 'bg-slate-50 text-[#64748B]'
                            }`}
                          >
                            #{item.rank}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-semibold text-[#2563EB]">{item.studentId}</td>
                        <td className="py-3 px-4 font-medium text-[#0F172A]">{item.fullName}</td>
                        <td className="py-3 px-4 text-[#475569]">{item.deptName}</td>
                        <td className="py-3 px-4 font-bold text-[#0F172A]">{formatGpa(item.gpa)}</td>
                        <td className="py-3 px-4 text-right">
                          {(() => {
                            const trend = Number(item.gpaTrend);
                            if (!isNaN(trend) && trend > 0) {
                              return (
                                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
                                  <TrendingUp className="w-3.5 h-3.5" /> +{trend.toFixed(2)}
                                </span>
                              );
                            } else if (!isNaN(trend) && trend < 0) {
                              return (
                                <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-600">
                                  <TrendingDown className="w-3.5 h-3.5" /> {trend.toFixed(2)}
                                </span>
                              );
                            } else {
                              return (
                                <span className="inline-flex items-center gap-1 text-xs text-[#94A3B8]">
                                  <Minus className="w-3.5 h-3.5" /> 0.00
                                </span>
                              );
                            }
                          })()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* PAGE 5: 4-NODE PHYSICAL CLUSTER MONITORING (/cluster)            */}
          {/* =============================================================== */}
          {activeTab === 'cluster' && clusterData && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-[#0F172A]">Giám sát Cụm 4 Node Vật lý</h1>
                  <p className="text-sm text-[#475569]">
                    Đồng bộ trực tiếp qua WebSocket (RF = {clusterData.replicationFactor} • Node phục vụ: Node 0
                    {clusterData.servedByNode} • Master: Node 0{masterNodeId}).
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <span
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold ${
                      clusterData.clusterStable
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-red-50 text-red-700 border border-red-200'
                    }`}
                  >
                    {clusterData.clusterStable
                      ? 'Trạng thái cụm: ỔN ĐỊNH (Đủ Quorum)'
                      : 'Cảnh báo: MẤT QUORUM'}
                  </span>
                  <button
                    onClick={loadClusterPage}
                    className="px-3.5 py-2 bg-white border border-[#E2E8F0] hover:bg-slate-50 rounded-xl text-xs font-semibold flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-4 h-4 text-[#2563EB]" />
                    <span>Kiểm tra lại</span>
                  </button>
                </div>
              </div>

              {/* 4 Physical Node Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {clusterData.nodes.map((node) => {
                  const isUp = node.status === 'UP';
                  return (
                    <div
                      key={node.nodeId}
                      className={`bg-white p-6 rounded-2xl border transition-all shadow-xs space-y-5 ${
                        isUp ? 'border-[#E2E8F0]' : 'border-red-300 bg-red-50/20'
                      }`}
                    >
                      {/* Card Header */}
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-11 h-11 rounded-xl flex items-center justify-center ${
                              isUp ? 'bg-emerald-50 text-emerald-600' : 'bg-red-100 text-red-600'
                            }`}
                          >
                            {isUp ? <Wifi className="w-5 h-5" /> : <WifiOff className="w-5 h-5" />}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="font-bold text-base text-[#0F172A]">Node 0{node.nodeId}</h3>
                              <span
                                className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                                  isUp ? 'bg-emerald-50 text-emerald-700' : 'bg-red-100 text-red-700'
                                }`}
                              >
                                {node.status}
                              </span>
                            </div>
                            <div className="text-xs text-[#64748B] mt-0.5">
                              {node.hostname} • Tailscale IP:{' '}
                              <span className="font-mono font-semibold text-[#2563EB]">{node.tailscaleIp}</span>
                            </div>
                          </div>
                        </div>

                        <button
                          onClick={() => handleSimulateFailure(node.nodeId, node.status)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                            isUp
                              ? 'bg-red-50 hover:bg-red-100 text-red-700 border border-red-200'
                              : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          }`}
                        >
                          {isUp ? 'Ngắt kết nối' : 'Khôi phục'}
                        </button>
                      </div>

                      {/* CPU / RAM / Latency / Uptime */}
                      <div className="grid grid-cols-4 gap-3 bg-[#F8FAFC] p-3.5 rounded-xl border border-[#E2E8F0] text-center">
                        <div>
                          <div className="text-[11px] text-[#64748B]">CPU</div>
                          <div className="text-sm font-bold text-[#0F172A]">{node.cpuPercent}%</div>
                        </div>
                        <div>
                          <div className="text-[11px] text-[#64748B]">RAM</div>
                          <div className="text-sm font-bold text-[#0F172A]">{node.ramPercent}%</div>
                        </div>
                        <div>
                          <div className="text-[11px] text-[#64748B]">Độ trễ</div>
                          <div className="text-sm font-bold text-[#2563EB]">{node.latencyMs}ms</div>
                        </div>
                        <div>
                          <div className="text-[11px] text-[#64748B]">Thời gian chạy</div>
                          <div className="text-xs font-semibold text-[#334155] mt-0.5">{node.uptime}</div>
                        </div>
                      </div>

                      {/* YugabyteDB + Redis Service Roles */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div className="p-3 rounded-xl border border-[#E2E8F0] bg-white">
                          <div className="font-bold text-[#0F172A] mb-1">
                            YugabyteDB YSQL (:{node.ysql.port}) — {node.ysql.role}
                          </div>
                          <div className="text-[#64748B]">
                            Leaders: <strong className="text-[#0F172A]">{node.ysql.tabletLeaders}</strong> • Followers:{' '}
                            <strong className="text-[#0F172A]">{node.ysql.tabletFollowers}</strong>
                          </div>
                        </div>

                        <div className="p-3 rounded-xl border border-[#E2E8F0] bg-white">
                          <div className="font-bold text-[#0F172A] mb-1">
                            Redis (:{node.redis.port}) — {node.redis.role}
                          </div>
                          <div className="text-[#64748B]">
                            Sentinel (:{node.redis.sentinelPort}):{' '}
                            <strong className={isUp ? 'text-emerald-600' : 'text-red-600'}>
                              {node.redis.sentinel}
                            </strong>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* =================================================================== */}
      {/* MODAL: ADD / EDIT STUDENT (Auto-Generated Non-Duplicate ID)         */}
      {/* =================================================================== */}
      {showStudentModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveStudent}
            className="bg-white rounded-2xl border border-[#E2E8F0] p-6 w-full max-w-md space-y-4 shadow-xl"
          >
            <h3 className="text-lg font-bold text-[#0F172A]">
              {editingStudent ? 'Cập nhật hồ sơ sinh viên' : 'Thêm sinh viên mới'}
            </h3>

            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">
                Mã sinh viên {!editingStudent && '(Tự động cấp phát)'}
              </label>
              <input
                type="text"
                readOnly
                disabled
                value={studentForm.studentId}
                className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm bg-slate-100 text-[#475569] font-semibold cursor-not-allowed"
              />
              {!editingStudent && (
                <p className="text-[11px] text-[#64748B] mt-1">
                  Hệ thống tự động sinh mã duy nhất không trùng lặp và tạo bản ghi điểm môn học.
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">Họ và tên</label>
              <input
                type="text"
                required
                value={studentForm.fullName}
                onChange={(e) => setStudentForm({ ...studentForm, fullName: e.target.value })}
                placeholder="VD: Nguyễn Văn Bình"
                className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#475569] mb-1">Ngày sinh</label>
                <input
                  type="date"
                  required
                  value={studentForm.dob}
                  onChange={(e) => setStudentForm({ ...studentForm, dob: e.target.value })}
                  className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#475569] mb-1">Giới tính</label>
                <select
                  value={studentForm.gender}
                  onChange={(e) =>
                    setStudentForm({ ...studentForm, gender: e.target.value as 'MALE' | 'FEMALE' })
                  }
                  className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm"
                >
                  <option value="FEMALE">Nữ</option>
                  <option value="MALE">Nam</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#475569] mb-1">Khoa</label>
                <select
                  value={studentForm.deptId}
                  onChange={(e) => setStudentForm({ ...studentForm, deptId: Number(e.target.value) })}
                  className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm"
                >
                  {departments.map((d) => (
                    <option key={d.deptId} value={d.deptId}>
                      {d.deptName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#475569] mb-1">Trạng thái</label>
                <select
                  value={studentForm.academicStatus}
                  onChange={(e) =>
                    setStudentForm({
                      ...studentForm,
                      academicStatus: e.target.value as 'ACTIVE' | 'ON_LEAVE' | 'GRADUATED',
                    })
                  }
                  className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm"
                >
                  <option value="ACTIVE">Đang học</option>
                  <option value="ON_LEAVE">Bảo lưu</option>
                  <option value="GRADUATED">Tốt nghiệp</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowStudentModal(false)}
                className="px-4 py-2 rounded-lg text-sm bg-slate-100 hover:bg-slate-200"
              >
                Huỷ
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#2563EB] text-white hover:bg-blue-700 disabled:opacity-60 inline-flex items-center gap-1.5"
              >
                {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Lưu sinh viên</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL: EDIT GRADE                                                   */}
      {/* =================================================================== */}
      {editingGrade && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleUpdateGrade}
            className="bg-white rounded-2xl border border-[#E2E8F0] p-6 w-full max-w-md space-y-4 shadow-xl"
          >
            <h3 className="text-lg font-bold text-[#0F172A]">
              Chỉnh sửa điểm: {editingGrade.fullName} ({editingGrade.studentId})
            </h3>
            <p className="text-xs text-[#64748B]">
              Học phần: <strong>{editingGrade.courseId}</strong> — {editingGrade.courseName}
            </p>

            {/* Read-only banner of Course's grade weights */}
            <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-800 flex items-center justify-between">
              <div>
                <span className="font-semibold block text-blue-900">Tỉ lệ tính điểm của học phần:</span>
                <span className="text-blue-700">
                  Giữa kỳ <strong>{editingGrade.midtermWeight ?? courseGrades?.midtermWeight ?? 40}%</strong> + Cuối kỳ <strong>{editingGrade.finalWeight ?? courseGrades?.finalWeight ?? 60}%</strong> = 100%
                </span>
              </div>
              <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-100 text-blue-800 border border-blue-200 shrink-0">
                Áp dụng chung
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#475569] mb-1">
                  Điểm giữa kỳ (0 - 10)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="10"
                  required
                  value={gradeForm.midtermScore}
                  onChange={(e) => setGradeForm({ ...gradeForm, midtermScore: e.target.value })}
                  className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                  placeholder="VD: 8.0"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#475569] mb-1">
                  Điểm cuối kỳ (0 - 10)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="10"
                  required
                  value={gradeForm.finalScore}
                  onChange={(e) => setGradeForm({ ...gradeForm, finalScore: e.target.value })}
                  className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                  placeholder="VD: 8.5"
                />
              </div>
            </div>

            <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between text-xs">
              <span className="text-[#64748B]">Điểm tổng kết dự kiến:</span>
              <strong className="text-sm text-[#2563EB]">
                {(() => {
                  const ms = Number(gradeForm.midtermScore);
                  const fs = Number(gradeForm.finalScore);
                  const mw = Number(editingGrade.midtermWeight ?? courseGrades?.midtermWeight ?? 40);
                  const fw = Number(editingGrade.finalWeight ?? courseGrades?.finalWeight ?? 60);
                  if (isNaN(ms) || isNaN(fs)) {
                    return '—';
                  }
                  return ((ms * mw + fs * fw) / 100).toFixed(1);
                })()}
              </strong>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">Trạng thái điểm</label>
              <select
                value={gradeForm.gradeStatus}
                onChange={(e) =>
                  setGradeForm({ ...gradeForm, gradeStatus: e.target.value as 'SAVED' | 'DRAFT' })
                }
                className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="DRAFT">Bản nháp (DRAFT)</option>
                <option value="SAVED">Đã lưu chính thức (SAVED)</option>
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingGrade(null)}
                className="px-4 py-2 rounded-lg text-sm bg-slate-100 hover:bg-slate-200 transition-colors"
              >
                Huỷ
              </button>
              <button
                type="submit"
                disabled={isSubmitting || gradeForm.midtermScore === '' || gradeForm.finalScore === ''}
                className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#2563EB] text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors inline-flex items-center gap-1.5"
              >
                {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Lưu điểm</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL: CONFIGURE COURSE GRADE WEIGHTS                               */}
      {/* =================================================================== */}
      {weightModalCourse && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveWeights}
            className="bg-white rounded-2xl border border-[#E2E8F0] p-6 w-full max-w-md space-y-4 shadow-xl"
          >
            <div className="flex items-start justify-between border-b border-[#E2E8F0] pb-3">
              <div>
                <h3 className="text-lg font-bold text-[#0F172A] flex items-center gap-2">
                  <Sliders className="w-5 h-5 text-[#2563EB]" />
                  <span>Cấu hình tỉ lệ điểm học phần</span>
                </h3>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Áp dụng cho học phần: <strong className="text-[#0F172A]">{weightModalCourse.courseId}</strong> — {weightModalCourse.courseName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWeightModalCourse(null)}
                className="p-1 rounded-lg hover:bg-slate-100 text-[#64748B]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-800 space-y-1">
              <p className="font-semibold flex items-center gap-1.5">
                <Percent className="w-4 h-4 text-blue-600 shrink-0" />
                <span>Quy định tỉ lệ điểm áp dụng chung:</span>
              </p>
              <ul className="list-disc pl-4 space-y-0.5 text-blue-700">
                <li>Tỉ lệ này áp dụng đồng bộ cho tất cả sinh viên đăng ký môn học.</li>
                <li>Tỉ lệ điểm giữa kỳ và cuối kỳ không được âm (≥ 0%).</li>
                <li>Tỉ lệ điểm cuối kỳ không được dưới 40% (≥ 40%).</li>
                <li>Tổng tỉ lệ giữa kỳ và cuối kỳ phải bằng đúng 100%.</li>
                <li>Khi lưu, hệ thống tự động tính lại điểm tổng kết, xếp loại và GPA của toàn bộ sinh viên.</li>
              </ul>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#475569] mb-1">
                  Tỉ lệ giữa kỳ (%)
                </label>
                <div className="relative">
                  <input
                    type="number"
                    inputMode="numeric"
                    step="1"
                    min="0"
                    max="60"
                    required
                    value={weightForm.midtermWeight}
                    onKeyDown={preventNonIntegerKeyDown}
                    onChange={(e) => setWeightForm({ ...weightForm, midtermWeight: sanitizeIntegerInput(e.target.value) })}
                    className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 pr-7 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                    placeholder="VD: 40"
                  />
                  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-[#64748B] font-semibold">%</span>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#475569] mb-1">
                  Tỉ lệ cuối kỳ (%)
                </label>
                <div className="relative">
                  <input
                    type="number"
                    inputMode="numeric"
                    step="1"
                    min="40"
                    max="100"
                    required
                    value={weightForm.finalWeight}
                    onKeyDown={preventNonIntegerKeyDown}
                    onChange={(e) => setWeightForm({ ...weightForm, finalWeight: sanitizeIntegerInput(e.target.value) })}
                    className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 pr-7 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                    placeholder="VD: 60"
                  />
                  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-[#64748B] font-semibold">%</span>
                </div>
              </div>
            </div>

            {/* Validation messages */}
            {(() => {
              const check = validateWeightInputs(weightForm.midtermWeight, weightForm.finalWeight);
              if (!check.valid) {
                return (
                  <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                    <span>{check.error}</span>
                  </div>
                );
              }
              return (
                <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-700 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                  <span>Tỉ lệ hợp lệ: Giữa kỳ {check.mw}% + Cuối kỳ {check.fw}% = 100%</span>
                </div>
              );
            })()}

            <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
              <button
                type="button"
                onClick={() => setWeightModalCourse(null)}
                className="px-4 py-2 rounded-lg text-sm bg-slate-100 hover:bg-slate-200 text-[#475569] font-medium transition-colors"
              >
                Huỷ
              </button>
              <button
                type="submit"
                disabled={isSubmitting || !validateWeightInputs(weightForm.midtermWeight, weightForm.finalWeight).valid}
                className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#2563EB] text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors inline-flex items-center gap-1.5"
              >
                {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Lưu tỉ lệ học phần</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL: CREATE CONTRACT (Searchable Student Selector)                */}
      {/* =================================================================== */}
      {showContractModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateContract}
            className="bg-white rounded-2xl border border-[#E2E8F0] p-6 w-full max-w-md space-y-4 shadow-xl"
          >
            <h3 className="text-lg font-bold text-[#0F172A]">Tạo hợp đồng học phí mới</h3>

            {/* Searchable Student Selector */}
            <div className="relative">
              <label className="block text-xs font-semibold text-[#475569] mb-1">
                Chọn sinh viên (Tìm theo MSSV, Họ tên, Khoa)
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={contractStudentSearch}
                  onFocus={() => setShowStudentDropdown(true)}
                  onChange={(e) => {
                    setContractStudentSearch(e.target.value);
                    setShowStudentDropdown(true);
                  }}
                  placeholder="Gõ để tìm sinh viên..."
                  className="w-full pl-9 pr-3 py-2 border border-[#E2E8F0] rounded-lg text-sm"
                />
              </div>

              {contractForm.studentId && (
                <div className="mt-1.5 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg flex items-center justify-between">
                  <span>
                    Đã chọn: <strong>{contractForm.studentId}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setContractForm({ ...contractForm, studentId: '' });
                      setContractStudentSearch('');
                    }}
                    className="text-emerald-800 hover:underline"
                  >
                    Đổi
                  </button>
                </div>
              )}

              {showStudentDropdown && (
                <div className="absolute z-20 mt-1 w-full bg-white border border-[#E2E8F0] rounded-xl shadow-lg max-h-48 overflow-y-auto divide-y divide-slate-100">
                  {filteredContractStudents.length === 0 ? (
                    <div className="p-3 text-xs text-[#64748B] text-center">
                      Không tìm thấy sinh viên phù hợp
                    </div>
                  ) : (
                    filteredContractStudents.map((st) => (
                      <button
                        type="button"
                        key={st.studentId}
                        onClick={() => {
                          setContractForm({ ...contractForm, studentId: st.studentId });
                          setContractStudentSearch(`${st.studentId} — ${st.fullName}`);
                          setShowStudentDropdown(false);
                        }}
                        className="w-full text-left px-3 py-2 hover:bg-blue-50 text-xs flex items-center justify-between"
                      >
                        <div>
                          <span className="font-bold text-[#2563EB]">{st.studentId}</span>
                          <span className="mx-1.5 text-[#94A3B8]">•</span>
                          <span className="font-medium text-[#0F172A]">{st.fullName}</span>
                        </div>
                        <span className="text-[#64748B] text-[11px]">{st.deptName}</span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-[#475569]">Năm học</label>
                  <button
                    type="button"
                    onClick={() => setShowAddYearModal(true)}
                    className="text-[11px] text-[#2563EB] hover:underline font-medium"
                  >
                    + Tạo năm học
                  </button>
                </div>
                <select
                  value={contractYear}
                  onChange={(e) => setContractYear(e.target.value)}
                  className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm bg-white"
                >
                  {academicYears.length > 0 ? (
                    academicYears.map((y) => (
                      <option key={y.id} value={y.name}>{y.name}</option>
                    ))
                  ) : (
                    <>
                      <option value="2024 - 2025">2024 - 2025</option>
                      <option value="2023 - 2024">2023 - 2024</option>
                      <option value="2025 - 2026">2025 - 2026</option>
                    </>
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#475569] mb-1">Học kỳ</label>
                <select
                  value={contractHk}
                  onChange={(e) => setContractHk(e.target.value)}
                  className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm bg-white"
                >
                  <option value="HK1">Học kỳ 1 (HK1)</option>
                  <option value="HK2">Học kỳ 2 (HK2)</option>
                </select>
              </div>
            </div>

            {calculatedCredits !== null && (
              <div className="p-2.5 rounded-lg bg-blue-50 border border-blue-200 text-xs text-blue-800 flex items-center justify-between">
                <span>
                  💡 Học kỳ <strong>{contractYear} {contractHk}</strong>: Sinh viên học <strong>{calculatedCredits} tín chỉ</strong>
                </span>
                <span className="font-bold">
                  {formatVnd(Number(contractForm.tuitionAmount))}
                </span>
              </div>
            )}

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#475569] mb-1">Tổng học phí</label>
                <input
                  type="number"
                  required
                  value={contractForm.tuitionAmount}
                  onChange={(e) => setContractForm({ ...contractForm, tuitionAmount: e.target.value })}
                  className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#475569] mb-1">Miễn giảm</label>
                <input
                  type="number"
                  required
                  value={contractForm.scholarshipDeduction}
                  onChange={(e) =>
                    setContractForm({ ...contractForm, scholarshipDeduction: e.target.value })
                  }
                  className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#475569] mb-1">Đã đóng</label>
                <input
                  type="number"
                  required
                  value={contractForm.paidAmount}
                  onChange={(e) => setContractForm({ ...contractForm, paidAmount: e.target.value })}
                  className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowContractModal(false)}
                className="px-4 py-2 rounded-lg text-sm bg-slate-100 hover:bg-slate-200"
              >
                Huỷ
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#2563EB] text-white hover:bg-blue-700 disabled:opacity-60 inline-flex items-center gap-1.5"
              >
                {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Tạo hợp đồng</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL: EDIT CONTRACT                                                */}
      {/* =================================================================== */}
      {editingContract && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleUpdateContract}
            className="bg-white rounded-2xl border border-[#E2E8F0] p-6 w-full max-w-md space-y-4 shadow-xl"
          >
            <h3 className="text-lg font-bold text-[#0F172A]">
              Chỉnh sửa hợp đồng {editingContract.contractCode}
            </h3>
            <p className="text-xs text-[#64748B]">
              Sinh viên: <strong>{editingContract.fullName}</strong> ({editingContract.studentId})
            </p>

            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">Học kỳ</label>
              <input
                type="text"
                required
                value={editContractForm.semester}
                onChange={(e) => setEditContractForm({ ...editContractForm, semester: e.target.value })}
                className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#475569] mb-1">Tổng học phí</label>
                <input
                  type="number"
                  required
                  value={editContractForm.tuitionAmount}
                  onChange={(e) =>
                    setEditContractForm({ ...editContractForm, tuitionAmount: e.target.value })
                  }
                  className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#475569] mb-1">Miễn giảm</label>
                <input
                  type="number"
                  required
                  value={editContractForm.scholarshipDeduction}
                  onChange={(e) =>
                    setEditContractForm({ ...editContractForm, scholarshipDeduction: e.target.value })
                  }
                  className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#475569] mb-1">Đã đóng</label>
                <input
                  type="number"
                  required
                  value={editContractForm.paidAmount}
                  onChange={(e) =>
                    setEditContractForm({ ...editContractForm, paidAmount: e.target.value })
                  }
                  className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">Trạng thái thanh toán</label>
              <select
                value={editContractForm.paymentStatus}
                onChange={(e) =>
                  setEditContractForm({
                    ...editContractForm,
                    paymentStatus: e.target.value as 'PAID' | 'PARTIAL' | 'PENDING' | 'OVERDUE',
                  })
                }
                className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm"
              >
                <option value="PAID">Đã thanh toán</option>
                <option value="PARTIAL">Thanh toán một phần</option>
                <option value="PENDING">Chưa thanh toán</option>
                <option value="OVERDUE">Quá hạn</option>
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingContract(null)}
                className="px-4 py-2 rounded-lg text-sm bg-slate-100 hover:bg-slate-200"
              >
                Huỷ
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#2563EB] text-white hover:bg-blue-700 disabled:opacity-60 inline-flex items-center gap-1.5"
              >
                {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Lưu thay đổi</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* =================================================================== */}
      {/* DIALOG: CONTRACT DETAIL                                             */}
      {/* =================================================================== */}
      {detailContract && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 w-full max-w-3xl space-y-4 shadow-2xl my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3.5">
              <div>
                <h3 className="text-xl font-bold text-[#0F172A] flex items-center gap-2">
                  <FileText className="w-5 h-5 text-[#2563EB]" />
                  <span>Chi tiết Hợp đồng Học phí: {detailContract.contractCode}</span>
                </h3>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Đồng bộ chuẩn giao dịch phân tán ACID trên YugabyteDB &amp; Phân rã danh mục học phần
                </p>
              </div>
              <button
                onClick={() => setDetailContract(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-[#64748B] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Student & Semester Info */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
              <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                <div className="text-xs font-medium text-[#64748B]">Sinh viên</div>
                <div className="font-bold text-[#0F172A] text-base mt-0.5">{detailContract.fullName}</div>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-xs font-semibold text-[#2563EB] bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                    {detailContract.studentId}
                  </span>
                  <span className="text-xs text-[#475569]">{detailContract.deptName}</span>
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex flex-col justify-between">
                <div>
                  <div className="text-xs font-medium text-[#64748B]">Học kỳ áp dụng</div>
                  <div className="font-bold text-[#0F172A] text-base mt-0.5">{detailContract.semester}</div>
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-xs text-[#64748B]">Trạng thái thanh toán:</span>
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap ${
                      detailContract.paymentStatus === 'PAID'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : detailContract.paymentStatus === 'PARTIAL'
                        ? 'bg-blue-50 text-[#2563EB] border border-blue-200'
                        : detailContract.paymentStatus === 'PENDING'
                        ? 'bg-amber-50 text-amber-700 border border-amber-200'
                        : 'bg-red-50 text-red-700 border border-red-200'
                    }`}
                  >
                    {detailContract.paymentStatus === 'PAID'
                      ? 'Đã thanh toán'
                      : detailContract.paymentStatus === 'PARTIAL'
                      ? 'Thanh toán một phần'
                      : detailContract.paymentStatus === 'PENDING'
                      ? 'Chưa thanh toán'
                      : 'Quá hạn'}
                  </span>
                </div>
              </div>
            </div>

            {/* Course Itemization Table */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-[#0F172A] flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4 text-[#2563EB]" />
                  <span>Danh mục học phần tính học phí ({detailContract.semester})</span>
                </h4>
                <span className="text-xs font-medium text-[#2563EB] bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200">
                  Đơn giá: 2.000.000 đ / tín chỉ
                </span>
              </div>

              <div className="border border-[#E2E8F0] rounded-xl overflow-hidden shadow-xs">
                {loadingContractDetails ? (
                  <div className="py-8 flex items-center justify-center gap-2 text-sm text-[#64748B]">
                    <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" />
                    <span>Đang tải thông tin học phần...</span>
                  </div>
                ) : contractCourses.length === 0 ? (
                  <div className="py-6 text-center text-sm text-[#64748B]">
                    Chưa có học phần nào được ghi nhận cho sinh viên trong học kỳ này.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs md:text-sm">
                      <thead>
                        <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#475569] font-semibold whitespace-nowrap">
                          <th className="py-2.5 px-3 text-center w-12">STT</th>
                          <th className="py-2.5 px-3">Mã HP</th>
                          <th className="py-2.5 px-3">Tên học phần</th>
                          <th className="py-2.5 px-3 text-center">Số tín chỉ</th>
                          <th className="py-2.5 px-3 text-right">Đơn giá</th>
                          <th className="py-2.5 px-3 text-right">Thành tiền</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2E8F0]">
                        {contractCourses.map((item, idx) => (
                          <tr key={item.courseId + idx} className="hover:bg-slate-50 transition-colors">
                            <td className="py-2.5 px-3 text-center text-[#64748B] font-medium">{idx + 1}</td>
                            <td className="py-2.5 px-3 font-bold text-[#2563EB] whitespace-nowrap">{item.courseId}</td>
                            <td className="py-2.5 px-3 font-medium text-[#0F172A]">{item.courseName}</td>
                            <td className="py-2.5 px-3 text-center font-semibold text-[#0F172A] whitespace-nowrap">{item.credits} TC</td>
                            <td className="py-2.5 px-3 text-right text-[#475569] whitespace-nowrap">{formatVnd(item.pricePerCredit)} đ</td>
                            <td className="py-2.5 px-3 text-right font-bold text-[#0F172A] whitespace-nowrap">{formatVnd(item.totalAmount)} đ</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="bg-[#F8FAFC] border-t-2 border-[#CBD5E1] font-bold text-[#0F172A]">
                          <td colSpan={3} className="py-2.5 px-3 text-right uppercase text-xs tracking-wider">
                            Tổng cộng:
                          </td>
                          <td className="py-2.5 px-3 text-center text-[#2563EB] whitespace-nowrap">
                            {contractCourses.reduce((sum, c) => sum + c.credits, 0)} TC
                          </td>
                          <td className="py-2.5 px-3 text-right uppercase text-xs tracking-wider">
                            Tổng học phí học phần:
                          </td>
                          <td className="py-2.5 px-3 text-right text-[#2563EB] text-sm whitespace-nowrap">
                            {formatVnd(contractCourses.reduce((sum, c) => sum + c.totalAmount, 0))} đ
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}
              </div>
            </div>

            {/* Financial Summary */}
            <div className="rounded-xl border border-[#E2E8F0] p-4 bg-[#F8FAFC] space-y-2 text-sm">
              <div className="flex justify-between items-center">
                <span className="text-[#64748B]">Tổng học phí theo hợp đồng:</span>
                <span className="font-bold text-[#0F172A]">{formatVnd(detailContract.tuitionAmount)} VND</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[#64748B]">Miễn giảm / Học bổng:</span>
                <span className="font-semibold text-[#2563EB]">
                  -{formatVnd(detailContract.scholarshipDeduction)} VND
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[#64748B]">Số tiền đã thanh toán:</span>
                <span className="font-semibold text-emerald-700">
                  {formatVnd(detailContract.paidAmount)} VND
                </span>
              </div>
              <div className="border-t border-[#E2E8F0] pt-2 flex justify-between items-center">
                <span className="font-bold text-[#0F172A] text-base">Số tiền còn lại phải đóng:</span>
                <span className="font-extrabold text-red-600 text-lg">
                  {formatVnd(detailContract.amountDue)} VND
                </span>
              </div>
            </div>

            {/* Timestamps */}
            <div className="flex items-center justify-between text-xs text-[#64748B] pt-0.5">
              <span>Ngày lập: {formatDateTime(detailContract.contractDate)}</span>
              <span>Cập nhật: {formatDateTime(detailContract.updatedAt)}</span>
            </div>

            {/* Actions */}
            <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
              <button
                onClick={() => setDetailContract(null)}
                className="px-5 py-2 rounded-lg text-sm font-semibold bg-slate-100 text-[#334155] hover:bg-slate-200 transition-colors"
              >
                Đóng
              </button>
              {(detailContract.paymentStatus === 'PENDING' || detailContract.paymentStatus === 'PARTIAL' || detailContract.paymentStatus === 'OVERDUE') && (
                <button
                  onClick={() => {
                    const c = detailContract;
                    setDetailContract(null);
                    handleQuickPayContract(c);
                  }}
                  className="px-5 py-2 rounded-lg text-sm font-semibold bg-[#2563EB] text-white hover:bg-blue-700 transition-colors inline-flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{detailContract.paymentStatus === 'PENDING' ? 'Tất toán ngay' : 'Thu tiền tiếp'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL: ADD ACADEMIC YEAR                                            */}
      {/* =================================================================== */}
      {/* =================================================================== */}
      {/* Modal: Add New Course                                               */}
      {/* =================================================================== */}
      {showAddCourseModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <div>
                <h3 className="text-lg font-bold text-[#0F172A]">Thêm học phần mới</h3>
                <p className="text-xs text-[#64748B]">
                  Khởi tạo môn học và thiết lập thời gian đăng ký & học tập
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddCourseModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-[#64748B] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateCourse} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#475569] mb-1">
                    Mã học phần
                  </label>
                  <input
                    type="text"
                    value={courseForm.courseId}
                    onChange={(e) => setCourseForm({ ...courseForm, courseId: e.target.value.toUpperCase() })}
                    placeholder="VD: CS502 (để trống tự tạo)"
                    className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm bg-white"
                  />
                  <span className="text-[11px] text-[#94A3B8]">Để trống để hệ thống tự cấp phát mã</span>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#475569] mb-1">
                    Khoa / Ngành *
                  </label>
                  <select
                    value={courseForm.deptId}
                    onChange={(e) => setCourseForm({ ...courseForm, deptId: Number(e.target.value) })}
                    className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm bg-white"
                  >
                    {departments.map((d) => (
                      <option key={d.deptId} value={d.deptId}>
                        {d.deptName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#475569] mb-1">
                  Tên học phần *
                </label>
                <input
                  type="text"
                  required
                  value={courseForm.courseName}
                  onChange={(e) => setCourseForm({ ...courseForm, courseName: e.target.value })}
                  placeholder="VD: Trí tuệ nhân tạo nâng cao"
                  className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm bg-white"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#475569] mb-1">
                    Số tín chỉ *
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    required
                    value={courseForm.credits}
                    onChange={(e) => setCourseForm({ ...courseForm, credits: Number(e.target.value) })}
                    className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#475569] mb-1">
                    Giảng viên phụ trách
                  </label>
                  <input
                    type="text"
                    value={courseForm.lecturerName}
                    onChange={(e) => setCourseForm({ ...courseForm, lecturerName: e.target.value })}
                    placeholder="VD: TS. Nguyễn Văn An"
                    className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#475569] mb-1">
                  Học kỳ áp dụng (Chỉ hiển thị kỳ đang hoặc sắp tới) *
                </label>
                <select
                  value={courseForm.semester}
                  onChange={(e) => {
                    const chosen = availableCourseSemesters.find((s) => s.value === e.target.value);
                    setCourseForm({
                      ...courseForm,
                      semester: e.target.value,
                      registrationStartDate: chosen ? chosen.defaultRegStart : courseForm.registrationStartDate,
                      startDate: chosen ? chosen.defaultStart : courseForm.startDate,
                      endDate: chosen ? chosen.defaultEnd : courseForm.endDate,
                    });
                  }}
                  className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm bg-white font-medium text-[#2563EB]"
                >
                  {availableCourseSemesters.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
                <span className="text-[11px] text-[#64748B]">
                  Quy định: Không cho phép chọn học kỳ đã kết thúc hoặc còn cách thời gian kết thúc ≤ 2 tháng.
                </span>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-3">
                <div className="text-xs font-bold text-[#1E293B] flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-[#2563EB]" />
                  <span>Thời gian học & Đăng ký</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-medium text-[#475569] mb-1">
                      Mở đăng ký *
                    </label>
                    <input
                      type="date"
                      required
                      value={courseForm.registrationStartDate}
                      onChange={(e) => setCourseForm({ ...courseForm, registrationStartDate: e.target.value })}
                      className="w-full border border-[#E2E8F0] rounded-lg px-2 py-1.5 text-xs bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#475569] mb-1">
                      Ngày bắt đầu *
                    </label>
                    <input
                      type="date"
                      required
                      value={courseForm.startDate}
                      onChange={(e) => setCourseForm({ ...courseForm, startDate: e.target.value })}
                      className="w-full border border-[#E2E8F0] rounded-lg px-2 py-1.5 text-xs bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#475569] mb-1">
                      Ngày kết thúc *
                    </label>
                    <input
                      type="date"
                      required
                      value={courseForm.endDate}
                      onChange={(e) => setCourseForm({ ...courseForm, endDate: e.target.value })}
                      className="w-full border border-[#E2E8F0] rounded-lg px-2 py-1.5 text-xs bg-white"
                    />
                  </div>
                </div>
                <div className="text-[11px] text-amber-700 bg-amber-50 p-2 rounded-lg border border-amber-200 flex items-start gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" />
                  <span>
                    <strong>Quy định hủy học phần:</strong> Ngày đăng ký phải trước ngày bắt đầu; ngày kết thúc sau ngày bắt đầu ít nhất 1 tháng. Khi tới ngày bắt đầu môn học nếu <strong>chưa phân công giảng viên</strong> hoặc sau 2 tuần có <strong>dưới 5 sinh viên</strong>, học phần sẽ tự động bị <strong>HỦY</strong>.
                  </span>
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-3">
                <div className="text-xs font-bold text-[#1E293B] flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Sliders className="w-4 h-4 text-[#2563EB]" />
                    <span>Tỉ lệ tính điểm học phần</span>
                  </div>
                  <span className="text-[11px] text-[#64748B]">Mặc định: 40% - 60%</span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-[#475569] mb-1">
                      Điểm giữa kỳ (%)
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        inputMode="numeric"
                        step="1"
                        min="0"
                        max="60"
                        required
                        value={courseForm.midtermWeight}
                        onKeyDown={preventNonIntegerKeyDown}
                        onChange={(e) => setCourseForm({ ...courseForm, midtermWeight: sanitizeIntegerInput(e.target.value) })}
                        className="w-full border border-[#E2E8F0] rounded-lg px-2.5 py-1.5 pr-7 text-xs bg-white font-medium"
                        placeholder="VD: 40"
                      />
                      <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-[#64748B] font-semibold">%</span>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#475569] mb-1">
                      Điểm cuối kỳ (%)
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        inputMode="numeric"
                        step="1"
                        min="40"
                        max="100"
                        required
                        value={courseForm.finalWeight}
                        onKeyDown={preventNonIntegerKeyDown}
                        onChange={(e) => setCourseForm({ ...courseForm, finalWeight: sanitizeIntegerInput(e.target.value) })}
                        className="w-full border border-[#E2E8F0] rounded-lg px-2.5 py-1.5 pr-7 text-xs bg-white font-medium"
                        placeholder="VD: 60"
                      />
                      <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-[#64748B] font-semibold">%</span>
                    </div>
                  </div>
                </div>
                {(() => {
                  const check = validateWeightInputs(courseForm.midtermWeight, courseForm.finalWeight);
                  if (!check.valid) {
                    return (
                      <div className="text-[11px] text-rose-700 bg-rose-50 p-2 rounded-lg border border-rose-200 flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-rose-600" />
                        <span>{check.error}</span>
                      </div>
                    );
                  }
                  return (
                    <div className="text-[11px] text-emerald-700 bg-emerald-50 p-2 rounded-lg border border-emerald-200 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
                      <span>Tỉ lệ hợp lệ: Giữa kỳ {check.mw}% + Cuối kỳ {check.fw}% = 100%</span>
                    </div>
                  );
                })()}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => setShowAddCourseModal(false)}
                  className="px-4 py-2 rounded-lg text-sm bg-slate-100 hover:bg-slate-200 text-[#475569] font-medium"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !validateWeightInputs(courseForm.midtermWeight, courseForm.finalWeight).valid}
                  className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#2563EB] text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
                >
                  {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Lưu học phần</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* Modal: Edit Course                                                  */}
      {/* =================================================================== */}
      {editingCourse && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <div>
                <h3 className="text-lg font-bold text-[#0F172A]">Chỉnh sửa học phần</h3>
                <p className="text-xs text-[#64748B]">
                  Học kỳ áp dụng: <strong className="text-[#2563EB]">{editingCourse.semester}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingCourse(null)}
                className="p-1 rounded-lg hover:bg-slate-100 text-[#64748B]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateCourse} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#475569] mb-1">
                    Mã học phần *
                  </label>
                  <input
                    type="text"
                    required
                    value={editCourseForm.courseId}
                    onChange={(e) => setEditCourseForm({ ...editCourseForm, courseId: e.target.value.toUpperCase() })}
                    placeholder="VD: CS501"
                    className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm bg-white font-mono font-medium"
                  />
                  <span className="text-[10px] text-[#64748B]">Cho phép đổi mã HP nếu không trùng</span>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#475569] mb-1">
                    Số tín chỉ *
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    required
                    value={editCourseForm.credits}
                    onChange={(e) => setEditCourseForm({ ...editCourseForm, credits: Number(e.target.value) })}
                    className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm bg-white font-medium"
                  />
                  <span className="text-[10px] text-amber-600">Đơn giá: 2.000.000 đ/tín chỉ</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#475569] mb-1">
                  Tên học phần *
                </label>
                <input
                  type="text"
                  required
                  value={editCourseForm.courseName}
                  onChange={(e) => setEditCourseForm({ ...editCourseForm, courseName: e.target.value })}
                  placeholder="VD: Trí tuệ nhân tạo nâng cao"
                  className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#475569] mb-1">
                  Giảng viên phụ trách
                </label>
                <input
                  type="text"
                  value={editCourseForm.lecturerName}
                  onChange={(e) => setEditCourseForm({ ...editCourseForm, lecturerName: e.target.value })}
                  placeholder="VD: TS. Nguyễn Văn An"
                  className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm bg-white"
                />
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-3">
                <div className="text-xs font-bold text-[#1E293B] flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-[#2563EB]" />
                  <span>Thời gian học & Đăng ký</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-medium text-[#475569] mb-1">
                      Mở đăng ký
                    </label>
                    <input
                      type="date"
                      value={editCourseForm.registrationStartDate}
                      onChange={(e) => setEditCourseForm({ ...editCourseForm, registrationStartDate: e.target.value })}
                      className="w-full border border-[#E2E8F0] rounded-lg px-2 py-1.5 text-xs bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#475569] mb-1">
                      Ngày bắt đầu *
                    </label>
                    <input
                      type="date"
                      required
                      value={editCourseForm.startDate}
                      onChange={(e) => setEditCourseForm({ ...editCourseForm, startDate: e.target.value })}
                      className="w-full border border-[#E2E8F0] rounded-lg px-2 py-1.5 text-xs bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#475569] mb-1">
                      Ngày kết thúc *
                    </label>
                    <input
                      type="date"
                      required
                      value={editCourseForm.endDate}
                      onChange={(e) => setEditCourseForm({ ...editCourseForm, endDate: e.target.value })}
                      className="w-full border border-[#E2E8F0] rounded-lg px-2 py-1.5 text-xs bg-white"
                    />
                  </div>
                </div>
                <div className="text-[11px] text-amber-700 bg-amber-50 p-2 rounded-lg border border-amber-200 flex items-start gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" />
                  <span>
                    <strong>Quy định hủy học phần:</strong> Ngày đăng ký phải trước ngày bắt đầu; ngày kết thúc sau ngày bắt đầu ít nhất 1 tháng. Khi tới ngày bắt đầu môn học nếu <strong>chưa phân công giảng viên</strong> hoặc sau 2 tuần có <strong>dưới 5 sinh viên</strong>, học phần sẽ tự động bị <strong>HỦY</strong>. Khi đổi số tín chỉ, hợp đồng học phí của sinh viên đã đăng ký sẽ tự động tính toán lại.
                  </span>
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-3">
                <div className="text-xs font-bold text-[#1E293B] flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Sliders className="w-4 h-4 text-[#2563EB]" />
                    <span>Tỉ lệ tính điểm học phần</span>
                  </div>
                  <span className="text-[11px] text-[#64748B]">Áp dụng cho toàn bộ sinh viên</span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-[#475569] mb-1">
                      Điểm giữa kỳ (%)
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        inputMode="numeric"
                        step="1"
                        min="0"
                        max="60"
                        required
                        value={editCourseForm.midtermWeight}
                        onKeyDown={preventNonIntegerKeyDown}
                        onChange={(e) => setEditCourseForm({ ...editCourseForm, midtermWeight: sanitizeIntegerInput(e.target.value) })}
                        className="w-full border border-[#E2E8F0] rounded-lg px-2.5 py-1.5 pr-7 text-xs bg-white font-medium"
                        placeholder="VD: 40"
                      />
                      <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-[#64748B] font-semibold">%</span>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#475569] mb-1">
                      Điểm cuối kỳ (%)
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        inputMode="numeric"
                        step="1"
                        min="40"
                        max="100"
                        required
                        value={editCourseForm.finalWeight}
                        onKeyDown={preventNonIntegerKeyDown}
                        onChange={(e) => setEditCourseForm({ ...editCourseForm, finalWeight: sanitizeIntegerInput(e.target.value) })}
                        className="w-full border border-[#E2E8F0] rounded-lg px-2.5 py-1.5 pr-7 text-xs bg-white font-medium"
                        placeholder="VD: 60"
                      />
                      <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-[#64748B] font-semibold">%</span>
                    </div>
                  </div>
                </div>
                {(() => {
                  const check = validateWeightInputs(editCourseForm.midtermWeight, editCourseForm.finalWeight);
                  if (!check.valid) {
                    return (
                      <div className="text-[11px] text-rose-700 bg-rose-50 p-2 rounded-lg border border-rose-200 flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-rose-600" />
                        <span>{check.error}</span>
                      </div>
                    );
                  }
                  return (
                    <div className="text-[11px] text-emerald-700 bg-emerald-50 p-2 rounded-lg border border-emerald-200 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
                      <span>Tỉ lệ hợp lệ: Giữa kỳ {check.mw}% + Cuối kỳ {check.fw}% = 100%</span>
                    </div>
                  );
                })()}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => setEditingCourse(null)}
                  className="px-4 py-2 rounded-lg text-sm bg-slate-100 hover:bg-slate-200 text-[#475569] font-medium"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !validateWeightInputs(editCourseForm.midtermWeight, editCourseForm.finalWeight).valid}
                  className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#2563EB] text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
                >
                  {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Cập nhật học phần</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* Modal: Course Registration (2 Tabs + Cancel Course)                 */}
      {/* =================================================================== */}
      {registerModalCourse && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full p-6 shadow-xl space-y-4 max-h-[90vh] flex flex-col">
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-[#E2E8F0] pb-3 shrink-0">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-bold text-[#0F172A]">
                    Đăng ký học phần: {registerModalCourse.courseId} - {registerModalCourse.courseName}
                  </h3>
                  <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                    {registerModalCourse.credits} Tín chỉ
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs text-[#64748B] mt-1">
                  <span>Học kỳ: <strong className="text-[#0F172A]">{registerModalCourse.semester}</strong></span>
                  <span>•</span>
                  <span>
                    Đã đăng ký:{' '}
                    <strong className={enrolledStudents.length < 5 ? 'text-amber-600' : 'text-emerald-600'}>
                      {enrolledStudents.length} SV
                    </strong>
                    {enrolledStudents.length < 5 && ' (Tối thiểu 5 SV)'}
                  </span>
                  <span>•</span>
                  <span>Bắt đầu: {formatDateOnly(registerModalCourse.startDate)}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRegisterModalCourse(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-[#64748B] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Sub-tab Navigation */}
            <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-2 shrink-0">
              <button
                type="button"
                onClick={() => setRegTab('select')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  regTab === 'select'
                    ? 'bg-[#2563EB] text-white shadow-xs'
                    : 'bg-slate-100 text-[#475569] hover:bg-slate-200'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Chọn sinh viên đăng ký</span>
              </button>
              <button
                type="button"
                onClick={() => setRegTab('enrolled')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  regTab === 'enrolled'
                    ? 'bg-[#2563EB] text-white shadow-xs'
                    : 'bg-slate-100 text-[#475569] hover:bg-slate-200'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Danh sách đã đăng ký ({enrolledStudents.length})</span>
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto">
              {regTab === 'select' && (
                <div className="space-y-3">
                  {/* Search and Action Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="relative flex-1 min-w-[240px]">
                      <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-2.5" />
                      <input
                        type="text"
                        value={regStudentSearch}
                        onChange={(e) => setRegStudentSearch(e.target.value)}
                        placeholder="Tìm sinh viên Đang học theo mã hoặc họ tên..."
                        className="pl-9 pr-3 py-1.5 border border-[#E2E8F0] rounded-lg text-xs bg-[#F8FAFC] w-full"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-[#64748B]">
                        Đã chọn: <strong className="text-[#2563EB]">{selectedStudentIds.size}</strong> sinh viên
                      </span>
                    </div>
                  </div>

                  {/* Student Table */}
                  <div className="border border-[#E2E8F0] rounded-xl overflow-hidden max-h-72 overflow-y-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] sticky top-0 z-10 text-[#475569]">
                        <tr>
                          <th className="py-2 px-3 text-center w-10">
                            {(() => {
                              const availableList = students.filter(
                                (s) =>
                                  s.academicStatus === 'ACTIVE' &&
                                  !enrolledStudents.some((e) => e.studentId === s.studentId) &&
                                  (!regStudentSearch.trim() ||
                                    s.fullName.toLowerCase().includes(regStudentSearch.toLowerCase()) ||
                                    s.studentId.toLowerCase().includes(regStudentSearch.toLowerCase()))
                              );
                              const allSelected =
                                availableList.length > 0 &&
                                availableList.every((s) => selectedStudentIds.has(s.studentId));
                              return (
                                <input
                                  type="checkbox"
                                  checked={allSelected}
                                  onChange={(e) => {
                                    const next = new Set(selectedStudentIds);
                                    if (e.target.checked) {
                                      availableList.forEach((s) => next.add(s.studentId));
                                    } else {
                                      availableList.forEach((s) => next.delete(s.studentId));
                                    }
                                    setSelectedStudentIds(next);
                                  }}
                                  className="rounded border-[#CBD5E1] text-[#2563EB] cursor-pointer"
                                />
                              );
                            })()}
                          </th>
                          <th className="py-2 px-3">Mã SV</th>
                          <th className="py-2 px-3">Họ và tên</th>
                          <th className="py-2 px-3">Ngày sinh</th>
                          <th className="py-2 px-3">Khoa</th>
                          <th className="py-2 px-3 text-center">Trạng thái</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2E8F0]">
                        {(() => {
                          const availableList = students.filter(
                            (s) =>
                              s.academicStatus === 'ACTIVE' &&
                              !enrolledStudents.some((e) => e.studentId === s.studentId) &&
                              (!regStudentSearch.trim() ||
                                s.fullName.toLowerCase().includes(regStudentSearch.toLowerCase()) ||
                                s.studentId.toLowerCase().includes(regStudentSearch.toLowerCase()))
                          );

                          if (availableList.length === 0) {
                            return (
                              <tr>
                                <td colSpan={6} className="py-6 text-center text-slate-500">
                                  {students.length === 0
                                    ? 'Đang tải danh sách sinh viên...'
                                    : 'Không tìm thấy sinh viên "Đang học" nào chưa đăng ký học phần này.'}
                                </td>
                              </tr>
                            );
                          }

                          return availableList.map((s) => {
                            const isChecked = selectedStudentIds.has(s.studentId);
                            return (
                              <tr
                                key={s.studentId}
                                onClick={() => {
                                  const next = new Set(selectedStudentIds);
                                  if (next.has(s.studentId)) next.delete(s.studentId);
                                  else next.add(s.studentId);
                                  setSelectedStudentIds(next);
                                }}
                                className={`cursor-pointer transition-colors ${
                                  isChecked ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                                }`}
                              >
                                <td className="py-2 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={(e) => {
                                      const next = new Set(selectedStudentIds);
                                      if (e.target.checked) next.add(s.studentId);
                                      else next.delete(s.studentId);
                                      setSelectedStudentIds(next);
                                    }}
                                    className="rounded border-[#CBD5E1] text-[#2563EB] cursor-pointer"
                                  />
                                </td>
                                <td className="py-2 px-3 font-bold text-[#2563EB]">{s.studentId}</td>
                                <td className="py-2 px-3 font-medium text-[#0F172A]">{s.fullName}</td>
                                <td className="py-2 px-3 text-slate-600">{formatDateOnly(s.dob)}</td>
                                <td className="py-2 px-3 text-slate-600">{s.deptName}</td>
                                <td className="py-2 px-3 text-center">
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    Đang học
                                  </span>
                                </td>
                              </tr>
                            );
                          });
                        })()}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {regTab === 'enrolled' && (
                <div className="space-y-3">
                  {isPastTwoWeeksFromStart(registerModalCourse.startDate) && (
                    <div className="text-[11px] text-amber-800 bg-amber-50 p-2.5 rounded-lg border border-amber-200 flex items-start gap-1.5">
                      <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
                      <span>
                        <strong>Ràng buộc hủy học phần:</strong> Đã quá 2 tuần kể từ ngày bắt đầu môn học ({formatDateOnly(registerModalCourse.startDate)}). Hệ thống đã khóa tính năng hủy đăng ký học phần.
                      </span>
                    </div>
                  )}

                  {isLoadingEnrolled ? (
                    <div className="py-8 flex items-center justify-center gap-2 text-sm text-[#64748B]">
                      <Loader2 className="w-5 h-5 animate-spin text-[#2563EB]" />
                      <span>Đang tải danh sách đăng ký...</span>
                    </div>
                  ) : enrolledStudents.length === 0 ? (
                    <div className="py-8 text-center text-sm text-[#64748B]">
                      <Users className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                      Chưa có sinh viên nào đăng ký học phần này.
                    </div>
                  ) : (
                    <div className="border border-[#E2E8F0] rounded-xl overflow-hidden max-h-72 overflow-y-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] sticky top-0 z-10 text-[#475569]">
                          <tr>
                            <th className="py-2 px-3 text-center w-10">STT</th>
                            <th className="py-2 px-3">Mã SV</th>
                            <th className="py-2 px-3">Họ và tên</th>
                            <th className="py-2 px-3">Ngày sinh</th>
                            <th className="py-2 px-3">Khoa</th>
                            <th className="py-2 px-3 text-right">Thao tác</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E2E8F0]">
                          {enrolledStudents.map((st, idx) => (
                            <tr key={st.studentId} className="hover:bg-slate-50 transition-colors">
                              <td className="py-2 px-3 text-center text-[#64748B] font-medium">{idx + 1}</td>
                              <td className="py-2 px-3 font-bold text-[#2563EB]">{st.studentId}</td>
                              <td className="py-2 px-3 font-medium text-[#0F172A]">{st.fullName}</td>
                              <td className="py-2 px-3 text-slate-600">{formatDateOnly(st.dob)}</td>
                              <td className="py-2 px-3 text-slate-600">{st.deptName || '—'}</td>
                              <td className="py-2 px-3 text-right">
                                {(() => {
                                  const isUnregBlocked = isPastTwoWeeksFromStart(registerModalCourse.startDate);
                                  return (
                                    <button
                                      type="button"
                                      disabled={isSubmitting || isUnregBlocked}
                                      onClick={() => handleUnregisterStudent(st)}
                                      className={`px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors inline-flex items-center gap-1 ${
                                        isUnregBlocked
                                          ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                                          : 'bg-rose-50 text-rose-600 hover:bg-rose-100 border-rose-200 cursor-pointer'
                                      }`}
                                      title={
                                        isUnregBlocked
                                          ? 'Đã quá thời hạn hủy đăng ký học phần (quá 2 tuần kể từ ngày bắt đầu môn học)'
                                          : 'Hủy đăng ký cho sinh viên này'
                                      }
                                    >
                                      <Trash2 className="w-3 h-3" />
                                      <span>Hủy ĐK</span>
                                    </button>
                                  );
                                })()}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {enrolledStudents.length < 5 && (
                    <div className="text-[11px] text-amber-700 bg-amber-50 p-2.5 rounded-lg border border-amber-200 flex items-start gap-1.5">
                      <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
                      <span>
                        <strong>Quy chế số lượng:</strong> Học phần hiện có {enrolledStudents.length}/5 sinh viên đăng ký. Nếu sau 2 tuần kể từ ngày bắt đầu ({formatDateOnly(registerModalCourse.startDate)}) mà học phần không đủ 5 sinh viên, hệ thống sẽ tự động chuyển sang trạng thái <strong>HỦY</strong>.
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-3 shrink-0">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleCancelCourse}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 text-xs font-semibold transition-colors"
                title="Chuyển học phần sang trạng thái ĐÃ HỦY"
              >
                <Ban className="w-3.5 h-3.5" />
                <span>Hủy học phần này</span>
              </button>

              <div className="flex items-center gap-2">
                {regTab === 'select' && (
                  <button
                    type="button"
                    disabled={selectedStudentIds.size === 0 || isSubmitting}
                    onClick={handleRegisterStudentsSubmit}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold shadow-xs transition-colors"
                  >
                    {isSubmitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <UserPlus className="w-4 h-4" />
                    )}
                    <span>Đăng ký cho SV đã chọn {selectedStudentIds.size > 0 ? `(${selectedStudentIds.size})` : ''}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setRegisterModalCourse(null)}
                  className="px-4 py-2 rounded-lg text-sm bg-slate-100 hover:bg-slate-200 text-[#475569] font-medium"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showAddYearModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateAcademicYear}
            className="bg-white rounded-2xl border border-[#E2E8F0] p-6 w-full max-w-md space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#0F172A]">Tạo năm học mới</h3>
              <button
                type="button"
                onClick={() => setShowAddYearModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-[#64748B] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#475569] mb-1">Năm bắt đầu</label>
                <input
                  type="number"
                  required
                  value={yearForm.startYear}
                  onChange={(e) => {
                    const start = Number(e.target.value);
                    const end = Number.isFinite(start) ? start + 1 : yearForm.endYear;
                    setYearForm({
                      startYear: start,
                      endYear: end,
                      name: `${start} - ${end}`,
                    });
                  }}
                  className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#475569] mb-1">Năm kết thúc</label>
                <input
                  type="number"
                  required
                  value={yearForm.endYear}
                  onChange={(e) => {
                    const end = Number(e.target.value);
                    setYearForm({
                      ...yearForm,
                      endYear: end,
                      name: `${yearForm.startYear} - ${end}`,
                    });
                  }}
                  className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">Tên năm học</label>
              <input
                type="text"
                required
                value={yearForm.name}
                onChange={(e) => setYearForm({ ...yearForm, name: e.target.value })}
                placeholder="VD: 2025 - 2026"
                className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddYearModal(false)}
                className="px-4 py-2 rounded-lg text-sm bg-slate-100 hover:bg-slate-200"
              >
                Huỷ
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#2563EB] text-white hover:bg-blue-700"
              >
                Tạo năm học
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
