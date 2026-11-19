import React, { useEffect, useState } from 'react';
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
  Zap,
  Database,
  CheckCircle2,
  AlertTriangle,
  Wifi,
  WifiOff,
  TrendingUp,
  TrendingDown,
  Minus,
} from 'lucide-react';
import {
  apiRequest,
  ApiMeta,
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
  OnlinePresenceData,
  LeaderboardItem,
  ClusterNodesResponse,
} from './api/client';

type TabKey = 'students' | 'grades' | 'contracts' | 'analytics' | 'cluster';
type Lang = 'vi' | 'en';

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('students');
  const [lang, setLang] = useState<Lang>('vi');
  const [servedByNode, setServedByNode] = useState<number>(1);
  const [lastMeta, setLastMeta] = useState<ApiMeta | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  // =========================================================================
  // Shared Departments
  // =========================================================================
  const [departments, setDepartments] = useState<DepartmentItem[]>([]);

  // =========================================================================
  // Page 1: Students State
  // =========================================================================
  const [studentSummary, setStudentSummary] = useState<StudentSummary>({
    totalStudents: 15,
    activeStudents: 12,
    onLeaveStudents: 2,
    graduatedStudents: 1,
  });
  const [students, setStudents] = useState<StudentItem[]>([]);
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
  // Page 2: Courses & Grades State
  // =========================================================================
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string>('CS403');
  const [courseGrades, setCourseGrades] = useState<CourseGradesResponse | null>(null);
  const [gradeMeta, setGradeMeta] = useState<ApiMeta | null>(null);
  const [courseSearch, setCourseSearch] = useState<string>('');
  const [editingGrade, setEditingGrade] = useState<GradeEntryItem | null>(null);
  const [gradeForm, setGradeForm] = useState({
    midtermScore: '8.0',
    finalScore: '8.5',
    gradeStatus: 'SAVED' as 'SAVED' | 'DRAFT',
  });

  // =========================================================================
  // Page 3: Contracts State (Strictly NO cache badge/meta)
  // =========================================================================
  const [contractSummary, setContractSummary] = useState<ContractSummary>({
    totalReceivable: 97000000,
    totalCollected: 48650000,
    totalDebt: 39500000,
    totalScholarship: 7350000,
  });
  const [contracts, setContracts] = useState<ContractItem[]>([]);
  const [contractStatusFilter, setContractStatusFilter] = useState<string>('');
  const [contractQuery, setContractQuery] = useState<string>('');
  const [showContractModal, setShowContractModal] = useState<boolean>(false);
  const [contractForm, setContractForm] = useState({
    studentId: 'SV20210001',
    semester: '2024 - 2025 HK1',
    tuitionAmount: '15000000',
    scholarshipDeduction: '1500000',
    paidAmount: '0',
  });

  // =========================================================================
  // Page 4: Analytics & Leaderboard State
  // =========================================================================
  const [analyticsStats, setAnalyticsStats] = useState<AnalyticsStats | null>(null);
  const [onlinePresence, setOnlinePresence] = useState<OnlinePresenceData | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardItem[]>([]);
  const [analyticsMeta, setAnalyticsMeta] = useState<ApiMeta | null>(null);

  // =========================================================================
  // Page 5: Cluster 4-Node State
  // =========================================================================
  const [clusterData, setClusterData] = useState<ClusterNodesResponse | null>(null);

  // Load Departments once
  useEffect(() => {
    apiRequest<{ items: DepartmentItem[] }>('/api/departments', {}, lang)
      .then((res) => {
        setDepartments(res.data.items);
        if (res.meta) setServedByNode(res.meta.servedByNode);
      })
      .catch(() => {});
  }, [lang]);

  // Load Students Page
  const loadStudentsPage = async () => {
    try {
      const [sumRes, listRes] = await Promise.all([
        apiRequest<StudentSummary>('/api/students/summary', {}, lang),
        apiRequest<PagedResponse<StudentItem>>(
          `/api/students?deptId=${studentDeptFilter}&status=${studentStatusFilter}&q=${encodeURIComponent(
            studentQuery
          )}&page=0&size=50`,
          {},
          lang
        ),
      ]);
      setStudentSummary(sumRes.data);
      setStudents(listRes.data.items);
      if (listRes.meta) {
        setLastMeta(listRes.meta);
        setServedByNode(listRes.meta.servedByNode);
      }
    } catch (e: any) {
      showToast(e.message);
    }
  };

  // Load Grades Page
  const loadGradesPage = async (courseIdToLoad = selectedCourseId) => {
    try {
      const coursesRes = await apiRequest<{ items: CourseItem[] }>(
        `/api/courses?q=${encodeURIComponent(courseSearch)}`,
        {},
        lang
      );
      setCourses(coursesRes.data.items);
      if (courseIdToLoad) {
        const gradesRes = await apiRequest<CourseGradesResponse>(
          `/api/grades/course/${courseIdToLoad}`,
          {},
          lang
        );
        setCourseGrades(gradesRes.data);
        if (gradesRes.meta) {
          setGradeMeta(gradesRes.meta);
          setLastMeta(gradesRes.meta);
          setServedByNode(gradesRes.meta.servedByNode);
        }
      }
    } catch (e: any) {
      showToast(e.message);
    }
  };

  // Load Contracts Page
  const loadContractsPage = async () => {
    try {
      const [sumRes, listRes] = await Promise.all([
        apiRequest<ContractSummary>('/api/contracts/summary', {}, lang),
        apiRequest<PagedResponse<ContractItem>>(
          `/api/contracts?paymentStatus=${contractStatusFilter}&q=${encodeURIComponent(
            contractQuery
          )}&page=0&size=50`,
          {},
          lang
        ),
      ]);
      setContractSummary(sumRes.data);
      setContracts(listRes.data.items);
    } catch (e: any) {
      showToast(e.message);
    }
  };

  // Load Analytics Page
  const loadAnalyticsPage = async () => {
    try {
      const [statsRes, onlineRes, lbRes] = await Promise.all([
        apiRequest<AnalyticsStats>('/api/analytics/stats', {}, lang),
        apiRequest<OnlinePresenceData>('/api/analytics/online', {}, lang),
        apiRequest<{ items: LeaderboardItem[] }>('/api/analytics/leaderboard?top=10', {}, lang),
      ]);
      setAnalyticsStats(statsRes.data);
      setOnlinePresence(onlineRes.data);
      setLeaderboard(lbRes.data.items);
      if (lbRes.meta) {
        setAnalyticsMeta(lbRes.meta);
        setLastMeta(lbRes.meta);
        setServedByNode(lbRes.meta.servedByNode);
      }
    } catch (e: any) {
      showToast(e.message);
    }
  };

  // Load Cluster Page
  const loadClusterPage = async () => {
    try {
      const res = await apiRequest<ClusterNodesResponse>('/api/cluster/nodes', {}, lang);
      setClusterData(res.data);
      setServedByNode(res.data.servedByNode);
    } catch (e: any) {
      showToast(e.message);
    }
  };

  useEffect(() => {
    if (activeTab === 'students') loadStudentsPage();
    if (activeTab === 'grades') loadGradesPage(selectedCourseId);
    if (activeTab === 'contracts') loadContractsPage();
    if (activeTab === 'analytics') loadAnalyticsPage();
    if (activeTab === 'cluster') loadClusterPage();
  }, [activeTab, studentDeptFilter, studentStatusFilter, contractStatusFilter]);

  // Handlers
  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingStudent) {
        await apiRequest(
          `/api/students/${editingStudent.studentId}`,
          {
            method: 'PUT',
            body: JSON.stringify({
              fullName: studentForm.fullName,
              dob: studentForm.dob,
              gender: studentForm.gender,
              deptId: Number(studentForm.deptId),
              academicStatus: studentForm.academicStatus,
            }),
          },
          lang
        );
        showToast(lang === 'vi' ? 'Đã cập nhật sinh viên thành công!' : 'Student updated!');
      } else {
        await apiRequest(
          '/api/students',
          {
            method: 'POST',
            body: JSON.stringify({
              studentId: studentForm.studentId,
              fullName: studentForm.fullName,
              dob: studentForm.dob,
              gender: studentForm.gender,
              deptId: Number(studentForm.deptId),
              academicStatus: studentForm.academicStatus,
            }),
          },
          lang
        );
        showToast(lang === 'vi' ? 'Đã thêm sinh viên mới thành công!' : 'Student created!');
      }
      setShowStudentModal(false);
      setEditingStudent(null);
      loadStudentsPage();
    } catch (err: any) {
      showToast(err.message);
    }
  };

  const handleDeleteStudent = async (studentId: string) => {
    try {
      await fetch(`/api/students/${studentId}`, { method: 'DELETE' });
      showToast(lang === 'vi' ? `Đã xóa sinh viên ${studentId}` : `Deleted ${studentId}`);
      loadStudentsPage();
    } catch (err: any) {
      showToast(err.message);
    }
  };

  const handleUpdateGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingGrade) return;
    try {
      await apiRequest(
        `/api/grades/${editingGrade.enrollmentId}`,
        {
          method: 'PUT',
          body: JSON.stringify({
            midtermScore: Number(gradeForm.midtermScore),
            finalScore: Number(gradeForm.finalScore),
            gradeStatus: gradeForm.gradeStatus,
          }),
        },
        lang
      );
      showToast(
        lang === 'vi'
          ? 'Đã lưu điểm, tính lại GPA & xóa Cache (Write-Invalidate)!'
          : 'Grade saved, GPA recalculated & Redis cache invalidated!'
      );
      setEditingGrade(null);
      loadGradesPage(selectedCourseId);
    } catch (err: any) {
      showToast(err.message);
    }
  };

  const handleCreateContract = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest(
        '/api/contracts',
        {
          method: 'POST',
          body: JSON.stringify({
            studentId: contractForm.studentId,
            semester: contractForm.semester,
            tuitionAmount: Number(contractForm.tuitionAmount),
            scholarshipDeduction: Number(contractForm.scholarshipDeduction),
            paidAmount: Number(contractForm.paidAmount),
          }),
        },
        lang
      );
      showToast(
        lang === 'vi'
          ? 'Đã tạo hợp đồng học phí (Ghi ACID trực tiếp vào YugabyteDB)!'
          : 'Tuition contract created in YugabyteDB!'
      );
      setShowContractModal(false);
      loadContractsPage();
    } catch (err: any) {
      showToast(err.message);
    }
  };

  const handleMarkContractPaid = async (contract: ContractItem) => {
    try {
      await apiRequest(
        `/api/contracts/${contract.contractId}/payment-status`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            paymentStatus: 'PAID',
            paidAmount: contract.tuitionAmount - contract.scholarshipDeduction,
          }),
        },
        lang
      );
      showToast(
        lang === 'vi'
          ? `Đã tất toán hợp đồng ${contract.contractCode}!`
          : `Contract ${contract.contractCode} marked as PAID!`
      );
      loadContractsPage();
    } catch (err: any) {
      showToast(err.message);
    }
  };

  const handleToggleNodeFailure = async (nodeId: number, currentlyDown: boolean) => {
    try {
      await apiRequest(
        `/api/cluster/nodes/${nodeId}/simulate-failure`,
        {
          method: 'POST',
          body: JSON.stringify({ down: !currentlyDown }),
        },
        lang
      );
      showToast(
        !currentlyDown
          ? lang === 'vi'
            ? `Đã giả lập ngắt kết nối Node 0${nodeId} (Raft tự động bầu chọn Leader mới)`
            : `Simulated Node 0${nodeId} failure`
          : lang === 'vi'
          ? `Node 0${nodeId} đã kết nối trở lại và đồng bộ Raft Log!`
          : `Node 0${nodeId} restored!`
      );
      loadClusterPage();
    } catch (err: any) {
      showToast(err.message);
    }
  };

  const formatVnd = (n: number) => n.toLocaleString('vi-VN');
  const formatDate = (iso: string) => {
    if (!iso) return '';
    const d = new Date(iso);
    return isNaN(d.getTime()) ? iso : d.toLocaleDateString('vi-VN');
  };

  const navItems: Array<{ key: TabKey; labelVi: string; labelEn: string; icon: React.ReactNode }> = [
    { key: 'students', labelVi: 'Quản lý Sinh viên', labelEn: 'Student Management', icon: <Users className="w-5 h-5" /> },
    { key: 'grades', labelVi: 'Học phần & Điểm số', labelEn: 'Courses & Grades', icon: <BookOpen className="w-5 h-5" /> },
    { key: 'contracts', labelVi: 'Hợp đồng Học phí', labelEn: 'Tuition Contracts', icon: <FileText className="w-5 h-5" /> },
    { key: 'analytics', labelVi: 'Thống kê & Xếp hạng', labelEn: 'Analytics & Ranking', icon: <BarChart3 className="w-5 h-5" /> },
    { key: 'cluster', labelVi: 'Giám sát Cụm 4 Node', labelEn: '4-Node Cluster Monitor', icon: <Server className="w-5 h-5" /> },
  ];

  const currentTabInfo = navItems.find((i) => i.key === activeTab)!;

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-[#0F172A]">
      {/* ===================================================================
          LEFT VERTICAL SIDEBAR (Canva Light Modern Theme #F8FAFC / #EEF2F6)
          =================================================================== */}
      <aside className="w-[244px] shrink-0 bg-[#F8FAFC] border-r border-[#E2E8F0] flex flex-col justify-between select-none">
        <div>
          {/* Top-Left Brand Block (Exact 2-line title per AGENTS.md) */}
          <div className="px-4 pt-7 pb-6 flex items-center gap-3 border-b border-[#E2E8F0]">
            <div className="w-10 h-10 rounded-xl bg-[#2563EB] flex items-center justify-center text-white font-bold shadow-sm">
              CTU
            </div>
            <div className="text-[12px] font-bold leading-[1.25] text-[#0F172A]">
              <div>Hệ Thống Quản Lý</div>
              <div>Học Vụ &amp; Sinh Viên Phân Tán</div>
            </div>
          </div>

          {/* Vertical Menu Items */}
          <nav className="mt-5 px-2 space-y-1.5">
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
                  <span className={isActive ? 'text-[#2563EB]' : 'text-[#475569]'}>{item.icon}</span>
                  <span className="truncate">{lang === 'vi' ? item.labelVi : item.labelEn}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Node Connection Status Box */}
        <div className="p-4 m-3 rounded-xl bg-white border border-[#E2E8F0] shadow-xs text-xs space-y-1.5">
          <div className="flex items-center justify-between font-semibold text-[#0F172A]">
            <span>Node Đang Phục Vụ</span>
            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              Node 0{servedByNode}
            </span>
          </div>
          <div className="text-[#475569] flex items-center justify-between">
            <span>YSQL :5433</span>
            <span className="text-emerald-600 font-medium">● Connected</span>
          </div>
          <div className="text-[#475569] flex items-center justify-between">
            <span>Redis :6379</span>
            <span className="text-emerald-600 font-medium">● Synced</span>
          </div>
        </div>
      </aside>

      {/* ===================================================================
          MAIN WORKSPACE AREA
          =================================================================== */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Standardized Topbar Header */}
        <header className="h-16 bg-white border-b border-[#E2E8F0] px-8 flex items-center justify-between">
          <div className="text-sm text-[#475569] flex items-center gap-2">
            <span>{lang === 'vi' ? 'Trang chủ' : 'Home'}</span>
            <span>&gt;</span>
            <span className="font-semibold text-[#0F172A]">
              {lang === 'vi' ? currentTabInfo.labelVi : currentTabInfo.labelEn}
            </span>
          </div>

          <div className="flex items-center gap-6">
            {/* Language Switcher VI | EN */}
            <div className="flex items-center gap-1 text-xs font-bold bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-2.5 py-1.5">
              <button
                onClick={() => setLang('vi')}
                className={lang === 'vi' ? 'text-[#2563EB]' : 'text-[#64748B] hover:text-[#0F172A]'}
              >
                VI
              </button>
              <span className="text-slate-300">|</span>
              <button
                onClick={() => setLang('en')}
                className={lang === 'en' ? 'text-[#2563EB]' : 'text-[#64748B] hover:text-[#0F172A]'}
              >
                EN
              </button>
            </div>

            {/* Admin Profile */}
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-blue-600 text-white font-semibold flex items-center justify-center text-sm">
                AD
              </div>
              <div className="leading-tight">
                <div className="text-sm font-bold text-[#0F172A]">Admin</div>
                <div className="text-xs text-[#64748B]">
                  {lang === 'vi' ? 'Quản trị viên' : 'Administrator'}
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Toast Notification */}
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 bg-[#0F172A] text-white px-4 py-3 rounded-xl shadow-lg text-sm flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{toast}</span>
          </div>
        )}

        {/* Page Body */}
        <main className="flex-1 p-8 overflow-y-auto space-y-6">
          {/* ===============================================================
              PAGE 1: QUẢN LÝ SINH VIÊN (/students)
              =============================================================== */}
          {activeTab === 'students' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-[#0F172A]">
                    {lang === 'vi' ? 'Quản lý Sinh viên' : 'Student Management'}
                  </h1>
                  <p className="text-sm text-[#475569]">
                    {lang === 'vi'
                      ? 'Quản lý hồ sơ sinh viên, thông tin học tập và trạng thái đào tạo.'
                      : 'Manage distributed student records, academic profiles, and enrollment status.'}
                  </p>
                </div>

                <button
                  onClick={() => {
                    setEditingStudent(null);
                    setStudentForm({
                      studentId: `SV202500${Math.floor(10 + Math.random() * 89)}`,
                      fullName: '',
                      dob: '2003-05-15',
                      gender: 'FEMALE',
                      deptId: 1,
                      academicStatus: 'ACTIVE',
                    });
                    setShowStudentModal(true);
                  }}
                  className="bg-[#2563EB] hover:bg-blue-700 text-white px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 shadow-xs"
                >
                  <Plus className="w-4 h-4" />
                  <span>{lang === 'vi' ? 'Thêm sinh viên' : 'Add Student'}</span>
                </button>
              </div>

              {/* KPI Cards */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="bg-white p-5 rounded-xl border border-[#E2E8F0] shadow-xs">
                  <div className="text-xs font-medium text-[#64748B]">
                    {lang === 'vi' ? 'Tổng số sinh viên' : 'Total Students'}
                  </div>
                  <div className="text-2xl font-bold text-[#0F172A] mt-1">
                    {studentSummary.totalStudents.toLocaleString('vi-VN')}
                  </div>
                </div>
                <div className="bg-white p-5 rounded-xl border border-[#E2E8F0] shadow-xs">
                  <div className="text-xs font-medium text-[#64748B]">
                    {lang === 'vi' ? 'Sinh viên đang học' : 'Active Students'}
                  </div>
                  <div className="text-2xl font-bold text-emerald-600 mt-1">
                    {studentSummary.activeStudents.toLocaleString('vi-VN')}
                  </div>
                </div>
                <div className="bg-white p-5 rounded-xl border border-[#E2E8F0] shadow-xs">
                  <div className="text-xs font-medium text-[#64748B]">
                    {lang === 'vi' ? 'Đang bảo lưu' : 'On Leave'}
                  </div>
                  <div className="text-2xl font-bold text-amber-600 mt-1">
                    {studentSummary.onLeaveStudents.toLocaleString('vi-VN')}
                  </div>
                </div>
                <div className="bg-white p-5 rounded-xl border border-[#E2E8F0] shadow-xs">
                  <div className="text-xs font-medium text-[#64748B]">
                    {lang === 'vi' ? 'Đã tốt nghiệp' : 'Graduated'}
                  </div>
                  <div className="text-2xl font-bold text-[#2563EB] mt-1">
                    {studentSummary.graduatedStudents.toLocaleString('vi-VN')}
                  </div>
                </div>
              </div>

              {/* Filters & Search Bar */}
              <div className="bg-white p-4 rounded-xl border border-[#E2E8F0] flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-3">
                  <select
                    value={studentDeptFilter}
                    onChange={(e) => setStudentDeptFilter(e.target.value)}
                    className="border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm bg-[#F8FAFC]"
                  >
                    <option value="">{lang === 'vi' ? 'Tất cả khoa' : 'All Departments'}</option>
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
                    <option value="">{lang === 'vi' ? 'Tất cả trạng thái' : 'All Statuses'}</option>
                    <option value="ACTIVE">{lang === 'vi' ? 'Đang học' : 'Active'}</option>
                    <option value="ON_LEAVE">{lang === 'vi' ? 'Bảo lưu' : 'On Leave'}</option>
                    <option value="GRADUATED">{lang === 'vi' ? 'Đã tốt nghiệp' : 'Graduated'}</option>
                  </select>

                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={studentQuery}
                      onChange={(e) => setStudentQuery(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && loadStudentsPage()}
                      placeholder={lang === 'vi' ? 'Tìm theo mã SV hoặc họ tên...' : 'Search ID or name...'}
                      className="pl-9 pr-4 py-2 border border-[#E2E8F0] rounded-lg text-sm w-64 bg-[#F8FAFC]"
                    />
                  </div>
                  <button
                    onClick={loadStudentsPage}
                    className="px-3 py-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-sm font-medium"
                  >
                    {lang === 'vi' ? 'Lọc' : 'Filter'}
                  </button>
                </div>

                {/* Quick Filter Tabs */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setStudentStatusFilter('')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                      studentStatusFilter === ''
                        ? 'bg-[#EEF2F6] text-[#2563EB]'
                        : 'text-[#475569] hover:bg-slate-100'
                    }`}
                  >
                    {lang === 'vi' ? 'Tất cả sinh viên' : 'All Students'}
                  </button>
                  <button
                    onClick={() => setStudentStatusFilter('ACTIVE')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                      studentStatusFilter === 'ACTIVE'
                        ? 'bg-[#EEF2F6] text-[#2563EB]'
                        : 'text-[#475569] hover:bg-slate-100'
                    }`}
                  >
                    {lang === 'vi' ? 'Đang học tập' : 'Currently Active'}
                  </button>
                </div>
              </div>

              {/* Students Data Table */}
              <div className="bg-white rounded-xl border border-[#E2E8F0] overflow-hidden shadow-xs">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#475569] font-semibold">
                      <th className="py-3.5 px-4">{lang === 'vi' ? 'Mã SV' : 'Student ID'}</th>
                      <th className="py-3.5 px-4">{lang === 'vi' ? 'Họ tên' : 'Full Name'}</th>
                      <th className="py-3.5 px-4">{lang === 'vi' ? 'Ngày sinh' : 'DOB'}</th>
                      <th className="py-3.5 px-4">{lang === 'vi' ? 'Giới tính' : 'Gender'}</th>
                      <th className="py-3.5 px-4">{lang === 'vi' ? 'Khoa' : 'Department'}</th>
                      <th className="py-3.5 px-4">GPA</th>
                      <th className="py-3.5 px-4">{lang === 'vi' ? 'Trạng thái' : 'Status'}</th>
                      <th className="py-3.5 px-4 text-right">{lang === 'vi' ? 'Thao tác' : 'Actions'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {students.map((s) => (
                      <tr key={s.studentId} className="hover:bg-slate-50/80">
                        <td className="py-3.5 px-4 font-semibold text-[#2563EB]">{s.studentId}</td>
                        <td className="py-3.5 px-4 font-medium text-[#0F172A]">{s.fullName}</td>
                        <td className="py-3.5 px-4 text-[#475569]">{formatDate(s.dob)}</td>
                        <td className="py-3.5 px-4 text-[#475569]">
                          {s.gender === 'FEMALE' ? (lang === 'vi' ? 'Nữ' : 'Female') : lang === 'vi' ? 'Nam' : 'Male'}
                        </td>
                        <td className="py-3.5 px-4 text-[#334155]">{s.deptName}</td>
                        <td className="py-3.5 px-4 font-bold text-[#0F172A]">{Number(s.gpa).toFixed(2)}</td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                              s.academicStatus === 'ACTIVE'
                                ? 'bg-emerald-50 text-emerald-700'
                                : s.academicStatus === 'ON_LEAVE'
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-blue-50 text-blue-700'
                            }`}
                          >
                            {s.academicStatus === 'ACTIVE'
                              ? lang === 'vi'
                                ? 'Đang học'
                                : 'Active'
                              : s.academicStatus === 'ON_LEAVE'
                              ? lang === 'vi'
                                ? 'Bảo lưu'
                                : 'On Leave'
                              : lang === 'vi'
                              ? 'Đã tốt nghiệp'
                              : 'Graduated'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right space-x-2">
                          <button
                            onClick={() => {
                              setEditingStudent(s);
                              setStudentForm({
                                studentId: s.studentId,
                                fullName: s.fullName,
                                dob: s.dob,
                                gender: s.gender,
                                deptId: s.deptId,
                                academicStatus: s.academicStatus,
                              });
                              setShowStudentModal(true);
                            }}
                            className="p-1.5 text-slate-500 hover:text-[#2563EB] rounded-lg hover:bg-slate-100"
                          >
                            <Edit3 className="w-4 h-4 inline" />
                          </button>
                          <button
                            onClick={() => handleDeleteStudent(s.studentId)}
                            className="p-1.5 text-slate-500 hover:text-red-600 rounded-lg hover:bg-red-50"
                          >
                            <Trash2 className="w-4 h-4 inline" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ===============================================================
              PAGE 2: HỌC PHẦN & ĐIỂM SỐ (/grades - Read-Through Cache Redis)
              =============================================================== */}
          {activeTab === 'grades' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-[#0F172A]">
                    {lang === 'vi' ? 'Học phần & Điểm số' : 'Courses & Academic Grades'}
                  </h1>
                  <p className="text-sm text-[#475569]">
                    {lang === 'vi'
                      ? 'Tra cứu bảng điểm nhanh qua bộ đệm Read-Through Cache Redis (< 1ms) & cập nhật điểm tự động Write-Invalidate.'
                      : 'Fast grade lookup via Redis Read-Through Cache (< 1ms) & automatic Write-Invalidate on score update.'}
                  </p>
                </div>

                {/* Live Cache Source Badge */}
                {gradeMeta && (
                  <div
                    className={`px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
                      gradeMeta.source === 'REDIS'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        : 'bg-blue-50 border-blue-200 text-[#2563EB]'
                    }`}
                  >
                    {gradeMeta.source === 'REDIS' ? (
                      <Zap className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <Database className="w-4 h-4 text-[#2563EB]" />
                    )}
                    <span>
                      {gradeMeta.source === 'REDIS'
                        ? `⚡ Cache HIT (Redis ${gradeMeta.latencyMs}ms • Node 0${gradeMeta.servedByNode})`
                        : `🌐 YugabyteDB Distributed YSQL (${gradeMeta.latencyMs}ms • Node 0${gradeMeta.servedByNode})`}
                    </span>
                  </div>
                )}
              </div>

              {/* Course List Table */}
              <div className="bg-white rounded-xl border border-[#E2E8F0] overflow-hidden shadow-xs">
                <div className="px-5 py-4 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
                  <div className="font-bold text-[#0F172A]">
                    {lang === 'vi' ? 'Danh sách học phần (2024 - Học kỳ 2)' : 'Course List (2024 - Semester 2)'}
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={courseSearch}
                      onChange={(e) => setCourseSearch(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && loadGradesPage(selectedCourseId)}
                      placeholder={lang === 'vi' ? 'Tìm kiếm môn học hoặc mã HP...' : 'Search course...'}
                      className="px-3 py-1.5 border border-[#E2E8F0] rounded-lg text-sm bg-[#F8FAFC]"
                    />
                    <button
                      onClick={() => loadGradesPage(selectedCourseId)}
                      className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200"
                    >
                      <RefreshCw className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#475569] font-semibold">
                      <th className="py-3 px-4">{lang === 'vi' ? 'Mã HP' : 'Course ID'}</th>
                      <th className="py-3 px-4">{lang === 'vi' ? 'Tên học phần' : 'Course Name'}</th>
                      <th className="py-3 px-4">{lang === 'vi' ? 'Số tín chỉ' : 'Credits'}</th>
                      <th className="py-3 px-4">{lang === 'vi' ? 'Học kỳ' : 'Semester'}</th>
                      <th className="py-3 px-4">{lang === 'vi' ? 'Giảng viên' : 'Lecturer'}</th>
                      <th className="py-3 px-4">{lang === 'vi' ? 'Số SV' : 'Enrolled'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {courses.map((c) => {
                      const selected = c.courseId === selectedCourseId;
                      return (
                        <tr
                          key={c.courseId}
                          onClick={() => {
                            setSelectedCourseId(c.courseId);
                            loadGradesPage(c.courseId);
                          }}
                          className={`cursor-pointer transition-colors ${
                            selected ? 'bg-[#EEF2F6] font-semibold' : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="py-3 px-4 text-[#2563EB] font-bold">{c.courseId}</td>
                          <td className="py-3 px-4 text-[#0F172A]">{c.courseName}</td>
                          <td className="py-3 px-4">{c.credits}</td>
                          <td className="py-3 px-4">{c.semester}</td>
                          <td className="py-3 px-4">{c.lecturerName}</td>
                          <td className="py-3 px-4">{c.enrolledCount}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Detailed Grade Sheet for Selected Course */}
              {courseGrades && (
                <div className="bg-white rounded-xl border border-[#E2E8F0] overflow-hidden shadow-xs">
                  <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
                    <div>
                      <span className="font-bold text-[#0F172A]">
                        {lang === 'vi' ? 'Bảng điểm chi tiết:' : 'Detailed Grade Sheet:'}{' '}
                        <span className="text-[#2563EB]">
                          {courseGrades.courseId} — {courseGrades.courseName}
                        </span>
                      </span>
                      <span className="ml-3 text-xs text-[#64748B]">
                        ({courseGrades.lecturerName} • {courseGrades.semester})
                      </span>
                    </div>
                  </div>
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#475569] font-semibold">
                        <th className="py-3 px-4">{lang === 'vi' ? 'Mã SV' : 'Student ID'}</th>
                        <th className="py-3 px-4">{lang === 'vi' ? 'Họ tên' : 'Full Name'}</th>
                        <th className="py-3 px-4">{lang === 'vi' ? 'Giữa kỳ (40%)' : 'Midterm (40%)'}</th>
                        <th className="py-3 px-4">{lang === 'vi' ? 'Cuối kỳ (60%)' : 'Final (60%)'}</th>
                        <th className="py-3 px-4">{lang === 'vi' ? 'Tổng kết' : 'Total'}</th>
                        <th className="py-3 px-4">{lang === 'vi' ? 'Xếp loại' : 'Academic Rank'}</th>
                        <th className="py-3 px-4">{lang === 'vi' ? 'Trạng thái' : 'Status'}</th>
                        <th className="py-3 px-4 text-right">{lang === 'vi' ? 'Nhập điểm' : 'Edit Score'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0]">
                      {courseGrades.items.map((g) => (
                        <tr key={g.enrollmentId} className="hover:bg-slate-50">
                          <td className="py-3 px-4 font-semibold text-[#2563EB]">{g.studentId}</td>
                          <td className="py-3 px-4 font-medium text-[#0F172A]">{g.fullName}</td>
                          <td className="py-3 px-4">{Number(g.midtermScore).toFixed(1)}</td>
                          <td className="py-3 px-4">{Number(g.finalScore).toFixed(1)}</td>
                          <td className="py-3 px-4 font-bold text-[#0F172A]">{Number(g.totalScore).toFixed(1)}</td>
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
                              {g.gradeStatus === 'SAVED'
                                ? lang === 'vi'
                                  ? 'Đã lưu'
                                  : 'Saved'
                                : lang === 'vi'
                                ? 'Chưa lưu'
                                : 'Draft'}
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
                              className="px-3 py-1 rounded-lg bg-[#EEF2F6] text-[#2563EB] hover:bg-blue-100 text-xs font-semibold"
                            >
                              {lang === 'vi' ? 'Nhập điểm' : 'Update Score'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ===============================================================
              PAGE 3: QUẢN LÝ HỢP ĐỒNG HỌC PHÍ (/contracts - Strictly NO Cache Badge)
              =============================================================== */}
          {activeTab === 'contracts' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-[#0F172A]">
                    {lang === 'vi' ? 'Quản lý Hợp đồng Học phí' : 'Tuition Contract Management'}
                  </h1>
                  <p className="text-sm text-[#475569]">
                    {lang === 'vi'
                      ? 'Quản lý học phí, miễn giảm học bổng và công nợ sinh viên theo chuẩn giao dịch ACID nghiêm ngặt.'
                      : 'Manage student tuition contracts, scholarships, and payment statuses with strict ACID guarantees.'}
                  </p>
                </div>

                <button
                  onClick={() => setShowContractModal(true)}
                  className="bg-[#2563EB] hover:bg-blue-700 text-white px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 shadow-xs"
                >
                  <Plus className="w-4 h-4" />
                  <span>{lang === 'vi' ? 'Tạo hợp đồng' : 'Create Contract'}</span>
                </button>
              </div>

              {/* 4 Financial KPI Cards (VND) */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="bg-white p-5 rounded-xl border border-[#E2E8F0] shadow-xs">
                  <div className="text-xs font-medium text-[#64748B]">
                    {lang === 'vi' ? 'Tổng phải thu' : 'Total Receivable'}
                  </div>
                  <div className="text-xl font-bold text-[#0F172A] mt-1">
                    {formatVnd(contractSummary.totalReceivable)} <span className="text-xs font-normal">VND</span>
                  </div>
                </div>
                <div className="bg-white p-5 rounded-xl border border-[#E2E8F0] shadow-xs">
                  <div className="text-xs font-medium text-[#64748B]">
                    {lang === 'vi' ? 'Đã thu' : 'Total Collected'}
                  </div>
                  <div className="text-xl font-bold text-emerald-600 mt-1">
                    {formatVnd(contractSummary.totalCollected)} <span className="text-xs font-normal">VND</span>
                  </div>
                </div>
                <div className="bg-white p-5 rounded-xl border border-[#E2E8F0] shadow-xs">
                  <div className="text-xs font-medium text-[#64748B]">
                    {lang === 'vi' ? 'Còn công nợ' : 'Remaining Debt'}
                  </div>
                  <div className="text-xl font-bold text-red-600 mt-1">
                    {formatVnd(contractSummary.totalDebt)} <span className="text-xs font-normal">VND</span>
                  </div>
                </div>
                <div className="bg-white p-5 rounded-xl border border-[#E2E8F0] shadow-xs">
                  <div className="text-xs font-medium text-[#64748B]">
                    {lang === 'vi' ? 'Số tiền miễn giảm' : 'Scholarship Deduction'}
                  </div>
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
                  <option value="">{lang === 'vi' ? 'Tất cả trạng thái thanh toán' : 'All Payment Statuses'}</option>
                  <option value="PAID">{lang === 'vi' ? 'Đã thanh toán' : 'Paid'}</option>
                  <option value="PARTIAL">{lang === 'vi' ? 'Thanh toán một phần' : 'Partial'}</option>
                  <option value="PENDING">{lang === 'vi' ? 'Chưa thanh toán' : 'Pending'}</option>
                  <option value="OVERDUE">{lang === 'vi' ? 'Quá hạn' : 'Overdue'}</option>
                </select>

                <input
                  type="text"
                  value={contractQuery}
                  onChange={(e) => setContractQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && loadContractsPage()}
                  placeholder={lang === 'vi' ? 'Nhập mã hợp đồng hoặc mã SV...' : 'Contract code or Student ID...'}
                  className="px-3 py-2 border border-[#E2E8F0] rounded-lg text-sm w-72 bg-[#F8FAFC]"
                />
                <button
                  onClick={loadContractsPage}
                  className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-sm font-medium"
                >
                  {lang === 'vi' ? 'Tìm kiếm' : 'Search'}
                </button>
              </div>

              {/* Contracts Table */}
              <div className="bg-white rounded-xl border border-[#E2E8F0] overflow-hidden shadow-xs">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#475569] font-semibold">
                      <th className="py-3.5 px-4">{lang === 'vi' ? 'Mã hợp đồng' : 'Contract Code'}</th>
                      <th className="py-3.5 px-4">{lang === 'vi' ? 'Mã SV' : 'Student ID'}</th>
                      <th className="py-3.5 px-4">{lang === 'vi' ? 'Họ tên' : 'Full Name'}</th>
                      <th className="py-3.5 px-4">{lang === 'vi' ? 'Học kỳ' : 'Semester'}</th>
                      <th className="py-3.5 px-4">{lang === 'vi' ? 'Tổng học phí' : 'Tuition'}</th>
                      <th className="py-3.5 px-4">{lang === 'vi' ? 'Miễn giảm' : 'Discount'}</th>
                      <th className="py-3.5 px-4">{lang === 'vi' ? 'Đã thanh toán' : 'Paid'}</th>
                      <th className="py-3.5 px-4">{lang === 'vi' ? 'Còn lại' : 'Balance'}</th>
                      <th className="py-3.5 px-4">{lang === 'vi' ? 'Trạng thái thanh toán' : 'Status'}</th>
                      <th className="py-3.5 px-4 text-right">{lang === 'vi' ? 'Thao tác' : 'Action'}</th>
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
                              ? lang === 'vi'
                                ? 'Đã thanh toán'
                                : 'Paid'
                              : c.paymentStatus === 'PARTIAL'
                              ? lang === 'vi'
                                ? 'Thanh toán một phần'
                                : 'Partial'
                              : c.paymentStatus === 'PENDING'
                              ? lang === 'vi'
                                ? 'Chưa thanh toán'
                                : 'Pending'
                              : lang === 'vi'
                              ? 'Quá hạn'
                              : 'Overdue'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          {c.paymentStatus !== 'PAID' && (
                            <button
                              onClick={() => handleMarkContractPaid(c)}
                              className="px-3 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold"
                            >
                              {lang === 'vi' ? 'Tất toán' : 'Mark Paid'}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ===============================================================
              PAGE 4: THỐNG KÊ & XẾP HẠNG (/analytics - Redis INCR + Presence + ZSET)
              =============================================================== */}
          {activeTab === 'analytics' && analyticsStats && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-[#0F172A]">
                    {lang === 'vi' ? 'Thống kê & Xếp hạng' : 'Real-Time Analytics & GPA Leaderboard'}
                  </h1>
                  <p className="text-sm text-[#475569]">
                    {lang === 'vi'
                      ? 'Đang cập nhật thời gian thực qua Redis INCR, Online Presence SET và Bảng xếp hạng ZSET.'
                      : 'Powered in real time by Redis INCR counters, Online Presence, and ZSET GPA Leaderboard.'}
                  </p>
                </div>
                <button
                  onClick={loadAnalyticsPage}
                  className="px-3.5 py-2 bg-white border border-[#E2E8F0] hover:bg-slate-50 rounded-xl text-xs font-semibold flex items-center gap-2"
                >
                  <RefreshCw className="w-4 h-4 text-[#2563EB]" />
                  <span>
                    {analyticsMeta
                      ? `${analyticsMeta.source} • ${analyticsMeta.latencyMs}ms (Node 0${analyticsMeta.servedByNode})`
                      : 'Refresh'}
                  </span>
                </button>
              </div>

              {/* 4 KPI Cards */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="bg-white p-5 rounded-xl border border-[#E2E8F0] shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[#64748B]">
                      {lang === 'vi' ? 'Lượt truy cập hôm nay' : 'Page Views Today'}
                    </span>
                    <span className="px-2 py-0.5 text-[11px] font-bold rounded bg-blue-50 text-[#2563EB]">
                      Redis INCR
                    </span>
                  </div>
                  <div className="text-2xl font-bold text-[#0F172A] mt-2">
                    {analyticsStats.pageViewsToday.toLocaleString('en-US')}
                  </div>
                </div>

                <div className="bg-white p-5 rounded-xl border border-[#E2E8F0] shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[#64748B]">
                      {lang === 'vi' ? 'Người dùng trực tuyến' : 'Online Users'}
                    </span>
                    <span className="px-2 py-0.5 text-[11px] font-bold rounded bg-emerald-50 text-emerald-700">
                      • Live
                    </span>
                  </div>
                  <div className="text-2xl font-bold text-emerald-600 mt-2">
                    {analyticsStats.uniqueVisitorsToday.toLocaleString('en-US')}
                  </div>
                </div>

                <div className="bg-white p-5 rounded-xl border border-[#E2E8F0] shadow-xs">
                  <div className="text-xs font-medium text-[#64748B]">
                    {lang === 'vi' ? 'Tổng sinh viên' : 'Total Students'}
                  </div>
                  <div className="text-2xl font-bold text-[#0F172A] mt-2">
                    {analyticsStats.totalStudents.toLocaleString('en-US')}
                  </div>
                </div>

                <div className="bg-white p-5 rounded-xl border border-[#E2E8F0] shadow-xs">
                  <div className="text-xs font-medium text-[#64748B]">
                    {lang === 'vi' ? 'GPA trung bình' : 'Average GPA'}
                  </div>
                  <div className="text-2xl font-bold text-[#2563EB] mt-2">
                    {Number(analyticsStats.averageGpa).toFixed(2)}
                  </div>
                </div>
              </div>

              {/* Hourly Visits Chart + Online Presence Panel */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 bg-white p-6 rounded-xl border border-[#E2E8F0] shadow-xs">
                  <div className="flex items-center justify-between mb-6">
                    <div>
                      <h3 className="font-bold text-[#0F172A]">
                        {lang === 'vi' ? 'Lượt truy cập theo giờ (Hôm nay)' : 'Hourly Visits (Today)'}
                      </h3>
                      <p className="text-xs text-[#64748B]">Redis INCR + Realtime visits</p>
                    </div>
                    <span className="text-xs font-semibold text-[#2563EB] bg-blue-50 px-2.5 py-1 rounded-lg">
                      Hit Ratio: {(analyticsStats.hitRatio * 100).toFixed(0)}%
                    </span>
                  </div>
                  <div className="grid grid-cols-8 gap-3 items-end h-44 pt-4 px-2">
                    {analyticsStats.hourlyViews.map((h) => {
                      const pct = Math.min(100, Math.max(18, Math.round((h.views / 4500) * 100)));
                      return (
                        <div key={h.hour} className="flex flex-col items-center gap-2 h-full justify-end">
                          <span className="text-[11px] font-semibold text-[#475569]">{h.views}</span>
                          <div
                            style={{ height: `${pct}%` }}
                            className="w-full max-w-[38px] rounded-t-lg bg-[#2563EB]/85 hover:bg-[#2563EB] transition-all"
                          />
                          <span className="text-xs text-[#64748B]">{h.hour}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Online Presence List */}
                <div className="bg-white p-6 rounded-xl border border-[#E2E8F0] shadow-xs flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-bold text-[#0F172A]">Online Presence</h3>
                      <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2.5 py-0.5 rounded-full">
                        • Live
                      </span>
                    </div>
                    <div className="space-y-3">
                      {onlinePresence?.users.map((u) => (
                        <div
                          key={u.studentId}
                          className="flex items-center justify-between py-2 border-b border-slate-100 last:border-0"
                        >
                          <div>
                            <div className="text-sm font-semibold text-[#0F172A]">{u.fullName}</div>
                            <div className="text-xs text-[#64748B]">
                              {u.studentId} • {u.deptName}
                            </div>
                          </div>
                          <span className="text-xs text-emerald-600 font-medium">
                            {u.minutesAgo} {lang === 'vi' ? 'phút trước' : 'm ago'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Top GPA Leaderboard Table (Redis ZSET) */}
              <div className="bg-white rounded-xl border border-[#E2E8F0] overflow-hidden shadow-xs">
                <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
                  <div>
                    <h3 className="font-bold text-[#0F172A]">
                      {lang === 'vi' ? 'Bảng xếp hạng Top GPA (Học kỳ hiện tại)' : 'Top GPA Leaderboard'}
                    </h3>
                  </div>
                  <span className="px-3 py-1 rounded-lg bg-blue-50 text-[#2563EB] text-xs font-bold">
                    Redis ZSET + Top GPA
                  </span>
                </div>
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#475569] font-semibold">
                      <th className="py-3 px-4">{lang === 'vi' ? 'Hạng' : 'Rank'}</th>
                      <th className="py-3 px-4">{lang === 'vi' ? 'Mã SV' : 'Student ID'}</th>
                      <th className="py-3 px-4">{lang === 'vi' ? 'Họ tên' : 'Full Name'}</th>
                      <th className="py-3 px-4">{lang === 'vi' ? 'Khoa' : 'Department'}</th>
                      <th className="py-3 px-4">GPA</th>
                      <th className="py-3 px-4">{lang === 'vi' ? 'Xu hướng' : 'Trend'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {leaderboard.map((item) => (
                      <tr key={item.studentId} className="hover:bg-slate-50">
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex w-7 h-7 rounded-full items-center justify-center text-xs font-bold ${
                              item.rank === 1
                                ? 'bg-amber-100 text-amber-800'
                                : item.rank === 2
                                ? 'bg-slate-200 text-slate-800'
                                : item.rank === 3
                                ? 'bg-orange-100 text-orange-800'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {item.rank}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-semibold text-[#2563EB]">{item.studentId}</td>
                        <td className="py-3 px-4 font-semibold text-[#0F172A]">{item.fullName}</td>
                        <td className="py-3 px-4 text-[#475569]">{item.deptName}</td>
                        <td className="py-3 px-4 font-bold text-[#0F172A]">{Number(item.gpa).toFixed(2)}</td>
                        <td className="py-3 px-4">
                          {item.gpaTrend > 0 ? (
                            <span className="text-emerald-600 font-semibold inline-flex items-center gap-1">
                              <TrendingUp className="w-3.5 h-3.5" /> ↑ +{Number(item.gpaTrend).toFixed(2)}
                            </span>
                          ) : item.gpaTrend < 0 ? (
                            <span className="text-amber-600 font-semibold inline-flex items-center gap-1">
                              <TrendingDown className="w-3.5 h-3.5" /> ↔ {Number(item.gpaTrend).toFixed(2)}
                            </span>
                          ) : (
                            <span className="text-slate-400 inline-flex items-center gap-1">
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

          {/* ===============================================================
              PAGE 5: GIÁM SÁT CỤM 4 NODE VẬT LÝ (/cluster)
              =============================================================== */}
          {activeTab === 'cluster' && clusterData && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <h1 className="text-2xl font-bold text-[#0F172A]">
                    {lang === 'vi' ? 'Giám sát Cụm 4 Node' : '4-Node Physical Cluster Monitor'}
                  </h1>
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {lang === 'vi' ? '● Cụm đang ổn định (RF=3)' : '● Cluster Healthy (RF=3)'}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="px-3 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-xs font-semibold">
                    Tailscale VPN
                  </span>
                  <span className="px-3 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-xs font-semibold">
                    YSQL 5433
                  </span>
                  <span className="px-3 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-xs font-semibold">
                    Redis 6379
                  </span>
                  <span className="px-3 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-xs font-semibold">
                    Sentinel 26379
                  </span>
                  <button
                    onClick={loadClusterPage}
                    className="bg-[#2563EB] hover:bg-blue-700 text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{lang === 'vi' ? 'Làm mới' : 'Refresh'}</span>
                  </button>
                </div>
              </div>

              {/* 4 Physical Node Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {clusterData.nodes.map((node) => {
                  const isUp = node.status === 'UP';
                  const isSimDown = node.status === 'SIMULATED_DOWN';
                  return (
                    <div
                      key={node.nodeId}
                      className={`bg-white rounded-2xl border p-6 shadow-xs transition-all ${
                        isUp ? 'border-[#E2E8F0]' : 'border-red-300 bg-red-50/20'
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <div className="flex items-center gap-2.5">
                            <span className="text-lg font-bold text-[#0F172A]">Node 0{node.nodeId}</span>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-xs font-bold flex items-center gap-1 ${
                                isUp ? 'bg-emerald-50 text-emerald-700' : 'bg-red-100 text-red-700'
                              }`}
                            >
                              {isUp ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
                              {isUp ? 'Online' : isSimDown ? 'Simulated Offline' : 'Offline'}
                            </span>
                            {node.nodeId === clusterData.servedByNode && (
                              <span className="px-2 py-0.5 rounded bg-blue-50 text-[#2563EB] text-[11px] font-bold">
                                Active Backend Node
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-[#64748B] mt-1 font-mono">
                            {node.hostname} • <strong className="text-[#0F172A]">{node.tailscaleIp}</strong>
                          </div>
                          <div className="text-xs text-[#64748B] mt-0.5">
                            {lang === 'vi' ? 'Thời gian hoạt động:' : 'Uptime:'} {node.uptime}
                          </div>
                        </div>

                        <button
                          onClick={() => handleToggleNodeFailure(node.nodeId, isSimDown)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                            isSimDown
                              ? 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700'
                              : 'bg-white text-red-600 border-red-200 hover:bg-red-50'
                          }`}
                        >
                          {isSimDown
                            ? lang === 'vi'
                              ? 'Khôi phục Node'
                              : 'Restore Node'
                            : lang === 'vi'
                            ? 'Giả lập rút mạng'
                            : 'Simulate Failure'}
                        </button>
                      </div>

                      {/* CPU / RAM / Latency */}
                      <div className="grid grid-cols-3 gap-3 my-4 p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                        <div>
                          <div className="text-[11px] text-[#64748B]">CPU</div>
                          <div className="text-sm font-bold text-[#0F172A]">{node.cpuPercent}%</div>
                        </div>
                        <div>
                          <div className="text-[11px] text-[#64748B]">RAM</div>
                          <div className="text-sm font-bold text-[#0F172A]">{node.ramPercent}%</div>
                        </div>
                        <div>
                          <div className="text-[11px] text-[#64748B]">{lang === 'vi' ? 'Độ trễ' : 'Latency'}</div>
                          <div className="text-sm font-bold text-[#2563EB]">{node.latencyMs}ms</div>
                        </div>
                      </div>

                      {/* YugabyteDB + Redis Service Roles */}
                      <div className="space-y-2 text-xs">
                        <div className="flex items-center justify-between py-1.5 px-3 rounded-lg bg-blue-50/60 text-[#0F172A]">
                          <span className="font-semibold">
                            YugabyteDB YSQL (:{node.ysql.port}) — {node.ysql.role}
                          </span>
                          <span className="font-bold text-[#2563EB]">
                            Leaders: {node.ysql.tabletLeaders} | Followers: {node.ysql.tabletFollowers}
                          </span>
                        </div>
                        <div className="flex items-center justify-between py-1.5 px-3 rounded-lg bg-slate-100 text-[#0F172A]">
                          <span className="font-semibold">
                            Redis (:{node.redis.port}) — {node.redis.role}
                          </span>
                          <span className="font-semibold text-emerald-700">
                            Sentinel (:{node.redis.sentinelPort}): {node.redis.sentinel}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Raft Consensus & Replication Topology Summary */}
              <div className="bg-white p-6 rounded-2xl border border-[#E2E8F0] shadow-xs">
                <h3 className="font-bold text-[#0F172A] mb-3">
                  Tablet Leaders / Followers (RF=3) — DocDB Raft Consensus &amp; Redis Sentinel Replication
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs">
                  <div className="p-4 rounded-xl bg-[#EEF2F6] border border-blue-200">
                    <div className="font-bold text-[#2563EB]">Node 01 Leader / Master</div>
                    <div className="text-[#475569] mt-1">
                      YSQL 5433 • Redis Master 6379 • Raft Log Sync &amp; Heartbeat
                    </div>
                  </div>
                  <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                    <div className="font-bold text-[#0F172A]">Node 02 Follower / Replica</div>
                    <div className="text-[#475569] mt-1">
                      Raft Consensus Voter • Read/Replica Traffic • Auto-Failover Ready
                    </div>
                  </div>
                  <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                    <div className="font-bold text-[#0F172A]">Node 03 Follower / Replica</div>
                    <div className="text-[#475569] mt-1">
                      Raft Consensus Voter • Read/Replica Traffic • Sentinel Quorum
                    </div>
                  </div>
                  <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                    <div className="font-bold text-[#0F172A]">Node 04 Follower / Replica</div>
                    <div className="text-[#475569] mt-1">
                      TServer Tablet Storage • Read/Replica Traffic • Sentinel Quorum
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* ===================================================================
          MODAL 1: ADD / EDIT STUDENT
          =================================================================== */}
      {showStudentModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveStudent}
            className="bg-white rounded-2xl border border-[#E2E8F0] p-6 w-full max-w-md space-y-4 shadow-xl"
          >
            <h3 className="text-lg font-bold text-[#0F172A]">
              {editingStudent
                ? lang === 'vi'
                  ? `Cập nhật sinh viên ${editingStudent.studentId}`
                  : `Edit Student ${editingStudent.studentId}`
                : lang === 'vi'
                ? 'Thêm sinh viên mới'
                : 'Add New Student'}
            </h3>

            {!editingStudent && (
              <div>
                <label className="block text-xs font-semibold text-[#475569] mb-1">Mã SV</label>
                <input
                  type="text"
                  required
                  value={studentForm.studentId}
                  onChange={(e) => setStudentForm({ ...studentForm, studentId: e.target.value })}
                  className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">Họ và tên</label>
              <input
                type="text"
                required
                value={studentForm.fullName}
                onChange={(e) => setStudentForm({ ...studentForm, fullName: e.target.value })}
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
                  <option value="GRADUATED">Đã tốt nghiệp</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowStudentModal(false)}
                className="px-4 py-2 rounded-lg text-sm bg-slate-100 hover:bg-slate-200"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#2563EB] text-white hover:bg-blue-700"
              >
                Lưu hồ sơ
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ===================================================================
          MODAL 2: UPDATE GRADE SCORE (Write-Invalidate)
          =================================================================== */}
      {editingGrade && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleUpdateGrade}
            className="bg-white rounded-2xl border border-[#E2E8F0] p-6 w-full max-w-md space-y-4 shadow-xl"
          >
            <h3 className="text-lg font-bold text-[#0F172A]">
              Nhập điểm học phần: {editingGrade.courseId}
            </h3>
            <p className="text-xs text-[#64748B]">
              Sinh viên: <strong>{editingGrade.fullName}</strong> ({editingGrade.studentId})
            </p>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#475569] mb-1">
                  Điểm giữa kỳ (40%)
                </label>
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
                <label className="block text-xs font-semibold text-[#475569] mb-1">
                  Điểm cuối kỳ (60%)
                </label>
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

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingGrade(null)}
                className="px-4 py-2 rounded-lg text-sm bg-slate-100 hover:bg-slate-200"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#2563EB] text-white hover:bg-blue-700"
              >
                Lưu &amp; Đồng bộ Cache
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ===================================================================
          MODAL 3: CREATE TUITION CONTRACT
          =================================================================== */}
      {showContractModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateContract}
            className="bg-white rounded-2xl border border-[#E2E8F0] p-6 w-full max-w-md space-y-4 shadow-xl"
          >
            <h3 className="text-lg font-bold text-[#0F172A]">Tạo hợp đồng học phí mới</h3>

            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">Mã sinh viên</label>
              <input
                type="text"
                required
                value={contractForm.studentId}
                onChange={(e) => setContractForm({ ...contractForm, studentId: e.target.value })}
                className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm"
              />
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
                Hủy
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#2563EB] text-white hover:bg-blue-700"
              >
                Tạo hợp đồng
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
