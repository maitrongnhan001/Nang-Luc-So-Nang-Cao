export interface ApiMeta {
  source: 'REDIS' | 'YUGABYTE';
  latencyMs: number;
  servedByNode: number;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  error?: {
    code: string;
    message: string;
    details?: Array<{ field: string; message: string }>;
  };
  meta?: ApiMeta;
  traceId: string;
  timestamp: string;
}

export interface PagedResponse<T> {
  items: T[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
}

export interface DepartmentItem {
  deptId: number;
  deptCode: string;
  deptName: string;
  facultyHead: string;
  baseNodeAffinity: number;
}

export interface StudentSummary {
  totalStudents: number;
  activeStudents: number;
  onLeaveStudents: number;
  graduatedStudents: number;
}

export interface StudentItem {
  studentId: string;
  fullName: string;
  dob: string;
  gender: 'MALE' | 'FEMALE';
  deptId: number;
  deptName: string;
  gpa: number | null;
  gpaTrend: number | null;
  academicStatus: 'ACTIVE' | 'ON_LEAVE' | 'GRADUATED';
  updatedAt: string;
}

export interface CourseItem {
  courseId: string;
  courseName: string;
  credits: number;
  semester: string;
  lecturerName: string;
  deptId: number;
  deptName: string;
  enrolledCount: number;
  registrationStartDate?: string;
  startDate?: string;
  endDate?: string;
  cancelledDate?: string;
  status?: 'REGISTRATION' | 'STARTED' | 'COMPLETED' | 'CANCELLED';
  canRegister?: boolean;
  midtermWeight?: number;
  finalWeight?: number;
}

export interface SubjectItem {
  versionId?: number | null;
  subjectCode: string;
  courseCode: string;
  subjectName: string;
  credits: number;
  deptId: number;
  deptName: string;
  midtermWeight: number;
  finalWeight: number;
  description?: string | null;
  version?: number;
  active?: boolean;
  createdAt?: string | null;
}

export interface CreateSubjectPayload {
  subjectCode: string;
  subjectName: string;
  credits: number;
  deptId: number;
  midtermWeight?: number;
  finalWeight?: number;
  description?: string;
}

export interface UpdateSubjectPayload {
  subjectName: string;
  deptId: number;
  midtermWeight?: number;
  finalWeight?: number;
  description?: string;
}

export interface EnrolledStudentItem {
  enrollmentId: number;
  studentId: string;
  fullName: string;
  dob?: string;
  deptName?: string;
  academicStatus?: string;
}

export interface GradeEntryItem {
  enrollmentId: number;
  studentId: string;
  fullName: string;
  courseId: string;
  courseName: string;
  credits: number;
  semester: string;
  midtermScore: number | null;
  finalScore: number | null;
  totalScore: number | null;
  letterGrade: string | null;
  academicRank: string | null;
  gradeStatus: 'SAVED' | 'DRAFT';
  midtermWeight?: number;
  finalWeight?: number;
}

export interface CourseGradesResponse {
  courseId: string;
  courseName: string;
  credits: number;
  semester: string;
  lecturerName: string;
  midtermWeight?: number;
  finalWeight?: number;
  items: GradeEntryItem[];
}

export interface SemesterTranscriptItem {
  semester: string;
  courses: GradeEntryItem[];
}

export interface TranscriptResponse {
  studentId: string;
  fullName: string;
  gpa: number;
  semesters: SemesterTranscriptItem[];
}

export interface ContractSummary {
  totalReceivable: number;
  totalCollected: number;
  totalDebt: number;
  totalScholarship: number;
}

export interface ContractItem {
  contractId: number;
  contractCode: string;
  studentId: string;
  fullName: string;
  deptId: number;
  deptName: string;
  semester: string;
  tuitionAmount: number;
  scholarshipDeduction: number;
  paidAmount: number;
  amountDue: number;
  paymentStatus: 'PAID' | 'PARTIAL' | 'PENDING' | 'OVERDUE';
  dueDate?: string;
  contractDate: string;
  updatedAt: string;
}

export interface ContractCourseItem {
  courseId: string;
  courseName: string;
  credits: number;
  pricePerCredit: number;
  totalAmount: number;
}

export interface AnalyticsStats {
  pageViewsToday: number;
  uniqueVisitorsToday: number;
  totalStudents: number;
  averageGpa: number;
  cacheHits: number;
  cacheMisses: number;
  hitRatio: number;
  hourlyViews: Array<{ hour: string; views: number }>;
}

export interface OnlinePresenceData {
  count: number;
  users: Array<{
    studentId: string;
    fullName: string;
    deptName: string;
    minutesAgo: number;
  }>;
}

export interface LeaderboardItem {
  rank: number;
  studentId: string;
  fullName: string;
  deptName: string;
  gpa: number;
  gpaTrend: number;
}

export interface ClusterNodeItem {
  nodeId: number;
  hostname: string;
  tailscaleIp: string;
  status: 'UP' | 'DOWN' | 'SIMULATED_DOWN';
  uptime: string;
  cpuPercent: number;
  ramPercent: number;
  latencyMs: number;
  ysql: {
    port: number;
    role: string;
    tabletLeaders: number;
    tabletFollowers: number;
  };
  redis: {
    port: number;
    role: string;
    sentinelPort: number;
    sentinel: string;
  };
  lastHeartbeat: string;
}

export interface ClusterNodesResponse {
  replicationFactor: number;
  servedByNode: number;
  clusterStable: boolean;
  nodes: ClusterNodeItem[];
}


export interface SemesterDto {
  id: number;
  code: string;
  name: string;
  semesterNum: number;
}

export interface AcademicYearDto {
  id: number;
  name: string;
  startYear: number;
  endYear: number;
  semesters: SemesterDto[];
}

export interface AuthUser {
  token: string;
  username: string;
  fullName: string;
  role: string;
  servedByNode: number;
}

export interface NextStudentIdResponse {
  nextStudentId: string;
}

export interface WsClusterTelemetry {
  type: 'CLUSTER_TELEMETRY';
  onlineUsers: number;
  dailyHits: number;
  masterNodeId: number;
  activeNodeId: number;
  cluster: ClusterNodesResponse;
  timestamp: string;
}

const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

export function getClusterWsUrl(): string {
  if (API_BASE) {
    return API_BASE.replace(/^http/, 'ws') + '/ws/cluster';
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws/cluster`;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  const token = localStorage.getItem('ctu_auth_token');
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Accept-Language': 'vi',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });

  const rawText = await res.text();
  if ((res.status === 204 || !rawText.trim()) && res.ok) {
    return {
      success: true,
      data: undefined as T,
      traceId: '',
      timestamp: new Date().toISOString(),
    };
  }

  let body: ApiResponse<T> | null = null;
  if (rawText.trim()) {
    try {
      body = JSON.parse(rawText) as ApiResponse<T>;
    } catch {
      body = null;
    }
  }

  if (!res.ok || !body?.success) {
    throw new Error(body?.error?.message || `Lỗi kết nối máy chủ (${res.status})`);
  }
  return body;
}

export async function fetchSubjects(params: { deptId?: string; q?: string } = {}) {
  const qs = new URLSearchParams();
  if (params.deptId) qs.set('deptId', params.deptId);
  if (params.q?.trim()) qs.set('q', params.q.trim());
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequest<{ items: SubjectItem[] }>(`/api/subjects${suffix}`);
}

export async function createSubject(payload: CreateSubjectPayload) {
  return apiRequest<SubjectItem>('/api/subjects', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export interface TeacherItem {
  id: number;
  fullName: string;
  email?: string | null;
  phone?: string | null;
  degree?: string | null;
  deptId?: number | null;
  createdAt?: string;
}

export interface CreateTeacherPayload {
  fullName: string;
  email?: string;
  phone?: string;
  degree?: string;
  deptId?: number;
}

export interface UserItem {
  id: number;
  username: string;
  fullName: string;
  email?: string | null;
  role: string;
  status: 'ACTIVE' | 'LOCKED' | string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateUserPayload {
  username: string;
  password: string;
  fullName: string;
  email?: string;
}

export interface UpdateUserPayload {
  fullName: string;
  email?: string;
  newPassword?: string;
  status?: 'ACTIVE' | 'LOCKED';
}

export async function fetchUsers(params: { q?: string; status?: string } = {}) {
  const qs = new URLSearchParams();
  if (params.q?.trim()) qs.set('q', params.q.trim());
  if (params.status) qs.set('status', params.status);
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequest<{ items: UserItem[] }>(`/api/users${suffix}`);
}

export async function createUser(payload: CreateUserPayload) {
  return apiRequest<UserItem>('/api/users', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateUser(id: number, payload: UpdateUserPayload) {
  return apiRequest<UserItem>(`/api/users/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function deleteUser(id: number) {
  return apiRequest<{ deleted: boolean; id: number; username: string }>(`/api/users/${id}`, {
    method: 'DELETE',
  });
}

export async function fetchTeachers(q?: string, deptId?: number) {
  const qs = new URLSearchParams();
  if (q?.trim()) qs.set('q', q.trim());
  if (deptId) qs.set('deptId', String(deptId));
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequest<{ items: TeacherItem[] }>(`/api/teachers${suffix}`);
}

export async function createTeacher(payload: CreateTeacherPayload) {
  return apiRequest<TeacherItem>('/api/teachers', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateSubject(subjectCode: string, payload: UpdateSubjectPayload) {
  return apiRequest<SubjectItem>(`/api/subjects/${encodeURIComponent(subjectCode)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}
