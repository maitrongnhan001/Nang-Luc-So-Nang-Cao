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
  gpa: number;
  gpaTrend: number;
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
}

export interface GradeEntryItem {
  enrollmentId: number;
  studentId: string;
  fullName: string;
  courseId: string;
  courseName: string;
  credits: number;
  semester: string;
  midtermScore: number;
  finalScore: number;
  totalScore: number;
  letterGrade: string;
  academicRank: string;
  gradeStatus: 'SAVED' | 'DRAFT';
}

export interface CourseGradesResponse {
  courseId: string;
  courseName: string;
  credits: number;
  semester: string;
  lecturerName: string;
  items: GradeEntryItem[];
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
  contractDate: string;
  updatedAt: string;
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

const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  lang: 'vi' | 'en' = 'vi'
): Promise<ApiResponse<T>> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Accept-Language': lang,
      ...(options.headers || {}),
    },
  });

  const body = (await res.json()) as ApiResponse<T>;
  if (!res.ok || !body.success) {
    throw new Error(body.error?.message || `HTTP Error ${res.status}`);
  }
  return body;
}
