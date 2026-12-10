import { Edit3, Plus, Search, Trash2 } from 'lucide-react';
import { DepartmentItem, StudentItem, StudentSummary } from '../../api/client';
import { formatGpa } from '../../utils/formatters';

interface StudentsPageProps {
  studentSummary: StudentSummary;
  students: StudentItem[];
  departments: DepartmentItem[];
  studentDeptFilter: string;
  onDeptFilterChange: (value: string) => void;
  studentStatusFilter: string;
  onStatusFilterChange: (value: string) => void;
  studentQuery: string;
  onQueryChange: (value: string) => void;
  onRefresh: () => void;
  onAddStudent: () => void;
  onEditStudent: (student: StudentItem) => void;
  onDeleteStudent: (studentId: string) => void;
}

export function StudentsPage({
  studentSummary,
  students,
  departments,
  studentDeptFilter,
  onDeptFilterChange,
  studentStatusFilter,
  onStatusFilterChange,
  studentQuery,
  onQueryChange,
  onRefresh,
  onAddStudent,
  onEditStudent,
  onDeleteStudent,
}: StudentsPageProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Quản lý Sinh viên</h1>
          <p className="text-sm text-[#475569]">
            Quản lý hồ sơ sinh viên toàn trường (Tự động cấp mã &amp; khởi tạo bảng điểm).
          </p>
        </div>

        <button
          onClick={onAddStudent}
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
          onChange={(e) => onDeptFilterChange(e.target.value)}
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
          onChange={(e) => onStatusFilterChange(e.target.value)}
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
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Tìm kiếm linh hoạt theo MSSV, họ tên hoặc tên khoa..."
              className="w-full pl-9 pr-3 py-2 border border-[#E2E8F0] rounded-lg text-sm bg-[#F8FAFC]"
            />
          </div>
          <button
            onClick={onRefresh}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-[#0F172A] rounded-lg text-sm font-medium"
          >
            Làm mới
          </button>
        </div>
      </div>

      {/* Students Data Table */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left border-collapse text-sm">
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
                      onClick={() => onEditStudent(st)}
                      className="p-1.5 rounded-lg hover:bg-blue-50 text-[#2563EB]"
                      title="Chỉnh sửa"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => onDeleteStudent(st.studentId)}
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
    </div>
  );
}
