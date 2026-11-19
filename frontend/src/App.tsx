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
} from 'lucide-react';
import {
  apiRequest,
  getClusterWsUrl,
  AuthUser,
  DepartmentItem,
  StudentSummary,
  StudentItem,
  PagedResponse,
  CourseItem,
  CourseGradesResponse,
  GradeEntryItem,
  ContractSummary,
  ContractItem,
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

export default function App() {
  // =========================================================================
  // Auth State
  // =========================================================================
  const [authUser, setAuthUser] = useState<AuthUser | null>(() => {
    const raw = localStorage.getItem('ctu_auth_user');
    if (!raw) return null;
    try {
      return JSON.parse(raw) as AuthUser;
    } catch {
      return null;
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
  const [gradeSubTab, setGradeSubTab] = useState<GradeSubTab>('courses');
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string>('CS403');
  const [courseGrades, setCourseGrades] = useState<CourseGradesResponse | null>(null);
  const [courseSearch, setCourseSearch] = useState<string>('');
  const [gradeStudentSearch, setGradeStudentSearch] = useState<string>('');
  const [editingGrade, setEditingGrade] = useState<GradeEntryItem | null>(null);
  const [gradeForm, setGradeForm] = useState({
    midtermScore: '8.0',
    finalScore: '8.5',
    gradeStatus: 'SAVED' as 'SAVED' | 'DRAFT',
  });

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
  const [editingContract, setEditingContract] = useState<ContractItem | null>(null);
  const [editContractForm, setEditContractForm] = useState({
    semester: '',
    tuitionAmount: '0',
    scholarshipDeduction: '0',
    paidAmount: '0',
    paymentStatus: 'PENDING' as 'PAID' | 'PARTIAL' | 'PENDING' | 'OVERDUE',
  });

  // =========================================================================
  // Page 4: Analytics & Leaderboard State
  // =========================================================================
  const [analyticsStats, setAnalyticsStats] = useState<AnalyticsStats | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardItem[]>([]);

  // =========================================================================
  // Page 5: Cluster 4-Node Monitoring State
  // =========================================================================
  const [clusterData, setClusterData] = useState<ClusterNodesResponse | null>(null);

  // =========================================================================
  // Formatters
  // =========================================================================
  const formatVnd = (amount: number) => Number(amount || 0).toLocaleString('vi-VN');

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
    async (courseIdToLoad = selectedCourseId) => {
      setIsLoading(true);
      try {
        const params = new URLSearchParams();
        if (courseSearch.trim()) params.set('q', courseSearch.trim());
        const [coursesRes, gradesRes] = await Promise.all([
          apiRequest<{ items: CourseItem[] }>(`/api/courses?${params.toString()}`),
          apiRequest<CourseGradesResponse>(`/api/grades/course/${courseIdToLoad}`),
        ]);
        setCourses(coursesRes.data.items);
        setCourseGrades(gradesRes.data);
      } catch (e: unknown) {
        showToast((e as Error).message, 'error');
      } finally {
        setIsLoading(false);
      }
    },
    [selectedCourseId, courseSearch]
  );

  const loadContractsPage = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({ page: '0', size: '50' });
      if (contractStatusFilter) params.set('paymentStatus', contractStatusFilter);
      if (contractQuery.trim()) params.set('q', contractQuery.trim());

      const [sumRes, listRes] = await Promise.all([
        apiRequest<ContractSummary>('/api/contracts/summary'),
        apiRequest<PagedResponse<ContractItem>>(`/api/contracts?${params.toString()}`),
      ]);
      setContractSummary(sumRes.data);
      setContracts(listRes.data.items);
    } catch (e: unknown) {
      showToast((e as Error).message, 'error');
    } finally {
      setIsLoading(false);
    }
  }, [contractStatusFilter, contractQuery]);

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
  }, [authUser, loadDepartments]);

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
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setIsLoggingIn(true);
    try {
      const res = await apiRequest<AuthUser>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(loginForm),
      });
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
    setAuthUser(null);
    setLoginForm({ username: 'admin', password: '' });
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
      const res = await fetch(`/api/students/${studentId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Không thể xoá sinh viên');
      showToast(`Đã xoá sinh viên ${studentId}`);
      loadStudentsPage();
    } catch (err: unknown) {
      showToast((err as Error).message, 'error');
    }
  };

  const handleUpdateGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingGrade) return;
    setIsSubmitting(true);
    try {
      await apiRequest(`/api/grades/${editingGrade.enrollmentId}`, {
        method: 'PUT',
        body: JSON.stringify({
          midtermScore: Number(gradeForm.midtermScore),
          finalScore: Number(gradeForm.finalScore),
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
        g.academicRank.toLowerCase().includes(q) ||
        g.letterGrade.toLowerCase().includes(q)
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
  // Login Gate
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
              className="w-full bg-[#2563EB] hover:bg-blue-700 disabled:opacity-60 text-white font-semibold py-2.5 rounded-xl text-sm flex items-center justify-center gap-2 transition-colors"
            >
              {isLoggingIn ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
              <span>{isLoggingIn ? 'Đang xác thực...' : 'Đăng nhập hệ thống'}</span>
            </button>
          </form>

          <div className="pt-4 border-t border-[#E2E8F0] text-xs text-[#64748B] flex items-center justify-between">
            <span>Tài khoản mẫu: <strong className="text-[#0F172A]">admin / admin123</strong></span>
            <button
              type="button"
              onClick={() => setLoginForm({ username: 'admin', password: 'admin123' })}
              className="text-[#2563EB] font-semibold hover:underline"
            >
              Điền nhanh
            </button>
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
                {authUser.username.slice(0, 2).toUpperCase()}
              </div>
              <div className="leading-tight">
                <div className="text-sm font-bold text-[#0F172A]">{authUser.fullName}</div>
                <div className="text-[11px] text-[#64748B]">{authUser.role}</div>
              </div>
              <button
                onClick={handleLogout}
                title="Đăng xuất"
                className="ml-2 p-2 rounded-lg text-[#64748B] hover:text-red-600 hover:bg-red-50 transition-colors"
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
          {/* PAGE 1: QUẢN LÝ SINH VIÊN (/students)                           */}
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
                            {Number(st.gpa).toFixed(2)}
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
          {/* PAGE 2: HỌC PHẦN & ĐIỂM SỐ (Tách biệt Học phần và Điểm số)       */}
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

              {/* Sub-tab 1: Danh sách Học phần */}
              {gradeSubTab === 'courses' && (
                <div className="bg-white rounded-xl border border-[#E2E8F0] overflow-hidden shadow-xs">
                  <div className="px-5 py-4 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
                    <div className="font-bold text-[#0F172A]">Danh mục Học phần (2024 - Học kỳ 2)</div>
                    <div className="flex items-center gap-2">
                      <div className="relative">
                        <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-2.5" />
                        <input
                          type="text"
                          value={courseSearch}
                          onChange={(e) => setCourseSearch(e.target.value)}
                          placeholder="Tìm mã HP, tên môn hoặc giảng viên..."
                          className="pl-9 pr-3 py-1.5 border border-[#E2E8F0] rounded-lg text-sm bg-[#F8FAFC] w-72"
                        />
                      </div>
                      <button
                        onClick={() => loadGradesPage(selectedCourseId)}
                        className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200"
                        title="Làm mới"
                      >
                        <RefreshCw className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#475569] font-semibold">
                        <th className="py-3 px-4">Mã HP</th>
                        <th className="py-3 px-4">Tên học phần</th>
                        <th className="py-3 px-4">Số tín chỉ</th>
                        <th className="py-3 px-4">Học kỳ</th>
                        <th className="py-3 px-4">Giảng viên</th>
                        <th className="py-3 px-4">Số SV</th>
                        <th className="py-3 px-4 text-right">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0]">
                      {courses.map((c) => (
                        <tr
                          key={c.courseId}
                          className={`transition-colors ${
                            selectedCourseId === c.courseId ? 'bg-blue-50/50' : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="py-3 px-4 font-bold text-[#2563EB]">{c.courseId}</td>
                          <td className="py-3 px-4 font-medium text-[#0F172A]">{c.courseName}</td>
                          <td className="py-3 px-4">{c.credits}</td>
                          <td className="py-3 px-4 text-[#475569]">{c.semester}</td>
                          <td className="py-3 px-4 text-[#334155]">{c.lecturerName}</td>
                          <td className="py-3 px-4 font-semibold">{c.enrolledCount}</td>
                          <td className="py-3 px-4 text-right">
                            <button
                              onClick={() => {
                                setSelectedCourseId(c.courseId);
                                setGradeSubTab('scores');
                              }}
                              className="px-3 py-1.5 rounded-lg bg-[#EEF2F6] text-[#2563EB] hover:bg-blue-100 text-xs font-semibold"
                            >
                              Mở bảng điểm
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Sub-tab 2: Bảng điểm Sinh viên theo Học phần */}
              {gradeSubTab === 'scores' && (
                <div className="bg-white rounded-xl border border-[#E2E8F0] overflow-hidden shadow-xs">
                  <div className="px-5 py-4 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-sm font-semibold text-[#475569]">Chọn học phần:</span>
                      <select
                        value={selectedCourseId}
                        onChange={(e) => setSelectedCourseId(e.target.value)}
                        className="border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm font-semibold text-[#2563EB] bg-[#F8FAFC]"
                      >
                        {courses.map((c) => (
                          <option key={c.courseId} value={c.courseId}>
                            {c.courseId} — {c.courseName}
                          </option>
                        ))}
                      </select>
                      {courseGrades && (
                        <span className="text-xs text-[#64748B]">
                          ({courseGrades.lecturerName} • {courseGrades.semester})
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

                  {courseGrades && (
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#475569] font-semibold">
                          <th className="py-3 px-4">Mã SV</th>
                          <th className="py-3 px-4">Họ tên</th>
                          <th className="py-3 px-4">Giữa kỳ (40%)</th>
                          <th className="py-3 px-4">Cuối kỳ (60%)</th>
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
                              <td className="py-3 px-4">{Number(g.midtermScore).toFixed(1)}</td>
                              <td className="py-3 px-4">{Number(g.finalScore).toFixed(1)}</td>
                              <td className="py-3 px-4 font-bold text-[#0F172A]">
                                {Number(g.totalScore).toFixed(1)}
                              </td>
                              <td className="py-3 px-4">
                                <span className="font-medium text-[#334155]">
                                  {g.academicRank} ({g.letterGrade})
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
                                    setEditingGrade(g);
                                    setGradeForm({
                                      midtermScore: String(g.midtermScore),
                                      finalScore: String(g.finalScore),
                                      gradeStatus: 'SAVED',
                                    });
                                  }}
                                  className="px-3 py-1 rounded-lg bg-[#EEF2F6] text-[#2563EB] hover:bg-blue-100 text-xs font-semibold inline-flex items-center gap-1"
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
                  )}
                </div>
              )}
            </div>
          )}

          {/* =============================================================== */}
          {/* PAGE 3: HỢP ĐỒNG HỌC PHÍ (/contracts - Strict ACID, No Cache)   */}
          {/* =============================================================== */}
          {activeTab === 'contracts' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-[#0F172A]">Hợp đồng Học phí</h1>
                  <p className="text-sm text-[#475569]">
                    Quản lý học phí, miễn giảm học bổng và công nợ sinh viên theo chuẩn giao dịch ACID nghiêm ngặt.
                  </p>
                </div>

                <button
                  onClick={() => {
                    setContractForm({
                      studentId: '',
                      semester: '2024 - 2025 HK1',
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
              <div className="bg-white rounded-xl border border-[#E2E8F0] overflow-hidden shadow-xs">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#475569] font-semibold">
                      <th className="py-3.5 px-4">Mã hợp đồng</th>
                      <th className="py-3.5 px-4">Mã SV</th>
                      <th className="py-3.5 px-4">Họ tên</th>
                      <th className="py-3.5 px-4">Học kỳ</th>
                      <th className="py-3.5 px-4">Tổng học phí</th>
                      <th className="py-3.5 px-4">Miễn giảm</th>
                      <th className="py-3.5 px-4">Đã thanh toán</th>
                      <th className="py-3.5 px-4">Còn lại</th>
                      <th className="py-3.5 px-4">Trạng thái</th>
                      <th className="py-3.5 px-4 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {contracts.map((c) => (
                      <tr key={c.contractId} className="hover:bg-slate-50">
                        <td className="py-3.5 px-4 font-bold text-[#2563EB]">{c.contractCode}</td>
                        <td className="py-3.5 px-4 font-medium">{c.studentId}</td>
                        <td className="py-3.5 px-4 font-medium text-[#0F172A]">{c.fullName}</td>
                        <td className="py-3.5 px-4 text-[#475569]">{c.semester}</td>
                        <td className="py-3.5 px-4">{formatVnd(c.tuitionAmount)}</td>
                        <td className="py-3.5 px-4 text-[#2563EB]">{formatVnd(c.scholarshipDeduction)}</td>
                        <td className="py-3.5 px-4 text-emerald-700 font-medium">{formatVnd(c.paidAmount)}</td>
                        <td className="py-3.5 px-4 font-bold text-[#0F172A]">{formatVnd(c.amountDue)}</td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                              c.paymentStatus === 'PAID'
                                ? 'bg-emerald-50 text-emerald-700'
                                : c.paymentStatus === 'PARTIAL'
                                ? 'bg-blue-50 text-[#2563EB]'
                                : c.paymentStatus === 'PENDING'
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-red-50 text-red-700'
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
                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {/* Detail Button */}
                            <button
                              onClick={() => setDetailContract(c)}
                              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#334155] text-xs font-semibold inline-flex items-center gap-1"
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
                              className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#2563EB] text-xs font-semibold inline-flex items-center gap-1"
                              title="Chỉnh sửa hợp đồng"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Sửa</span>
                            </button>

                            {/* Status-specific Action Button */}
                            {c.paymentStatus === 'PENDING' && (
                              <button
                                onClick={() => handleQuickPayContract(c)}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                              >
                                Tất toán
                              </button>
                            )}
                            {c.paymentStatus === 'PARTIAL' && (
                              <button
                                onClick={() => handleQuickPayContract(c)}
                                className="px-2.5 py-1 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold"
                              >
                                Thu tiếp
                              </button>
                            )}
                            {c.paymentStatus === 'OVERDUE' && (
                              <button
                                onClick={() => handleQuickPayContract(c)}
                                className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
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
          {/* PAGE 4: THỐNG KÊ & XẾP HẠNG (Đã xoá YugabyteDB btn & 4 cards thừa) */}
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
                    {Number(analyticsStats.averageGpa).toFixed(2)}
                  </div>
                </div>

                <div className="bg-white p-5 rounded-xl border border-[#E2E8F0] shadow-xs">
                  <div className="text-xs font-medium text-[#64748B]">Thủ khoa hiện tại (Top 1 ZSET)</div>
                  <div className="text-xl font-bold text-emerald-600 mt-2 truncate">
                    {leaderboard[0]
                      ? `${leaderboard[0].fullName} (${Number(leaderboard[0].gpa).toFixed(2)})`
                      : 'Chưa có dữ liệu'}
                  </div>
                </div>
              </div>

              {/* Top GPA Leaderboard (Redis ZSET) */}
              <div className="bg-white rounded-xl border border-[#E2E8F0] overflow-hidden shadow-xs">
                <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
                  <div>
                    <h3 className="font-bold text-[#0F172A]">Bảng xếp hạng Top GPA Sinh viên</h3>
                    <p className="text-xs text-[#64748B]">Xếp hạng tự động theo điểm tích luỹ GPA (hệ 4.0)</p>
                  </div>
                  <button
                    onClick={loadAnalyticsPage}
                    className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-xs font-semibold flex items-center gap-1.5 text-[#334155]"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Cập nhật</span>
                  </button>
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
                        <td className="py-3 px-4 font-bold text-[#0F172A]">{Number(item.gpa).toFixed(2)}</td>
                        <td className="py-3 px-4 text-right">
                          {item.gpaTrend > 0 ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
                              <TrendingUp className="w-3.5 h-3.5" /> +{Number(item.gpaTrend).toFixed(2)}
                            </span>
                          ) : item.gpaTrend < 0 ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-600">
                              <TrendingDown className="w-3.5 h-3.5" /> {Number(item.gpaTrend).toFixed(2)}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs text-[#94A3B8]">
                              <Minus className="w-3.5 h-3.5" /> 0.00
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* PAGE 5: GIÁM SÁT CỤM 4 NODE VẬT LÝ (/cluster)                  */}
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

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#475569] mb-1">Giữa kỳ (40%)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="10"
                  required
                  value={gradeForm.midtermScore}
                  onChange={(e) => setGradeForm({ ...gradeForm, midtermScore: e.target.value })}
                  className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#475569] mb-1">Cuối kỳ (60%)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="10"
                  required
                  value={gradeForm.finalScore}
                  onChange={(e) => setGradeForm({ ...gradeForm, finalScore: e.target.value })}
                  className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between text-xs">
              <span className="text-[#64748B]">Điểm tổng kết dự kiến:</span>
              <strong className="text-sm text-[#2563EB]">
                {(
                  Number(gradeForm.midtermScore || 0) * 0.4 +
                  Number(gradeForm.finalScore || 0) * 0.6
                ).toFixed(1)}
              </strong>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">Trạng thái</label>
              <select
                value={gradeForm.gradeStatus}
                onChange={(e) =>
                  setGradeForm({ ...gradeForm, gradeStatus: e.target.value as 'SAVED' | 'DRAFT' })
                }
                className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm"
              >
                <option value="SAVED">Đã lưu chính thức (SAVED)</option>
                <option value="DRAFT">Bản nháp (DRAFT)</option>
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingGrade(null)}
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
                <span>Lưu điểm</span>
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

            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">Học kỳ</label>
              <input
                type="text"
                required
                value={contractForm.semester}
                onChange={(e) => setContractForm({ ...contractForm, semester: e.target.value })}
                className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm"
              />
            </div>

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
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 w-full max-w-lg space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <div>
                <h3 className="text-lg font-bold text-[#0F172A]">
                  Chi tiết Hợp đồng {detailContract.contractCode}
                </h3>
                <p className="text-xs text-[#64748B]">Lưu trữ trực tiếp trên YugabyteDB (ACID)</p>
              </div>
              <button
                onClick={() => setDetailContract(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-[#64748B]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                <div className="text-xs text-[#64748B]">Sinh viên</div>
                <div className="font-bold text-[#0F172A] mt-0.5">{detailContract.fullName}</div>
                <div className="text-xs text-[#2563EB] font-semibold">{detailContract.studentId}</div>
              </div>
              <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                <div className="text-xs text-[#64748B]">Khoa &amp; Học kỳ</div>
                <div className="font-semibold text-[#0F172A] mt-0.5">{detailContract.deptName}</div>
                <div className="text-xs text-[#475569]">{detailContract.semester}</div>
              </div>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] divide-y divide-[#E2E8F0] text-sm">
              <div className="flex justify-between px-4 py-2.5">
                <span className="text-[#64748B]">Tổng học phí gốc</span>
                <span className="font-semibold">{formatVnd(detailContract.tuitionAmount)} VND</span>
              </div>
              <div className="flex justify-between px-4 py-2.5">
                <span className="text-[#64748B]">Miễn giảm / Học bổng</span>
                <span className="font-semibold text-[#2563EB]">
                  -{formatVnd(detailContract.scholarshipDeduction)} VND
                </span>
              </div>
              <div className="flex justify-between px-4 py-2.5">
                <span className="text-[#64748B]">Đã thanh toán</span>
                <span className="font-semibold text-emerald-700">
                  {formatVnd(detailContract.paidAmount)} VND
                </span>
              </div>
              <div className="flex justify-between px-4 py-3 bg-[#F8FAFC]">
                <span className="font-bold text-[#0F172A]">Số tiền còn lại</span>
                <span className="font-bold text-red-600">{formatVnd(detailContract.amountDue)} VND</span>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-[#64748B] pt-1">
              <span>Ngày lập: {formatDateTime(detailContract.contractDate)}</span>
              <span>Cập nhật: {formatDateTime(detailContract.updatedAt)}</span>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setDetailContract(null)}
                className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#2563EB] text-white hover:bg-blue-700"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
