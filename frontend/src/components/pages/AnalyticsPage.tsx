import { Minus, RefreshCw, TrendingDown, TrendingUp } from 'lucide-react';
import { AnalyticsStats, DepartmentItem, LeaderboardItem } from '../../api/client';
import { formatGpa } from '../../utils/formatters';

interface AnalyticsPageProps {
  analyticsStats: AnalyticsStats;
  leaderboard: LeaderboardItem[];
  departments: DepartmentItem[];
  rankingDeptId: string;
  onRankingDeptChange: (deptId: string) => void;
  onRefresh: () => void;
}

export function AnalyticsPage({
  analyticsStats,
  leaderboard,
  departments,
  rankingDeptId,
  onRankingDeptChange,
  onRefresh,
}: AnalyticsPageProps) {
  return (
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
            <p className="text-xs text-[#64748B]">
              Xếp hạng tự động theo điểm tích luỹ GPA (hệ 4.0) tách biệt theo từng Khoa
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#64748B] font-medium">Khoa / Viện:</span>
              <select
                value={rankingDeptId}
                onChange={(e) => onRankingDeptChange(e.target.value)}
                className="border border-[#E2E8F0] rounded-lg px-2.5 py-1.5 text-xs bg-white text-[#0F172A] font-semibold"
              >
                <option value="">Toàn trường (Tất cả các Khoa)</option>
                {departments.map((d) => (
                  <option key={d.deptId} value={d.deptId}>
                    {d.deptName}
                  </option>
                ))}
              </select>
            </div>
            <button
              onClick={onRefresh}
              className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-xs font-semibold flex items-center gap-1.5 text-[#334155]"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Cập nhật</span>
            </button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left border-collapse text-sm">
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
                    }
                    if (!isNaN(trend) && trend < 0) {
                      return (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-600">
                          <TrendingDown className="w-3.5 h-3.5" /> {trend.toFixed(2)}
                        </span>
                      );
                    }
                    return (
                      <span className="inline-flex items-center gap-1 text-xs text-[#94A3B8]">
                        <Minus className="w-3.5 h-3.5" /> 0.00
                      </span>
                    );
                  })()}
                </td>
              </tr>
            ))}
          </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
