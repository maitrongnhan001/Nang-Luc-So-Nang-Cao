import { AlertTriangle, Ban, Loader2, Search, Trash2, UserPlus, Users, X } from 'lucide-react';
import { CourseItem, EnrolledStudentItem, StudentItem } from '../../api/client';
import { formatDateOnly, isPastTwoWeeksFromStart } from '../../utils/formatters';

interface CourseRegistrationModalProps {
  registerModalCourse: CourseItem | null;
  regTab: 'select' | 'enrolled';
  onRegTabChange: (tab: 'select' | 'enrolled') => void;
  enrolledStudents: EnrolledStudentItem[];
  students: StudentItem[];
  selectedStudentIds: Set<string>;
  onSelectedStudentIdsChange: (ids: Set<string>) => void;
  isLoadingEnrolled: boolean;
  regStudentSearch: string;
  onRegStudentSearchChange: (search: string) => void;
  isSubmitting: boolean;
  onRegisterSubmit: () => void;
  onUnregisterStudent: (student: EnrolledStudentItem) => void;
  onCancelCourse: () => void;
  onClose: () => void;
}

export function CourseRegistrationModal({
  registerModalCourse,
  regTab,
  onRegTabChange,
  enrolledStudents,
  students,
  selectedStudentIds,
  onSelectedStudentIdsChange,
  isLoadingEnrolled,
  regStudentSearch,
  onRegStudentSearchChange,
  isSubmitting,
  onRegisterSubmit,
  onUnregisterStudent,
  onCancelCourse,
  onClose,
}: CourseRegistrationModalProps) {
  if (!registerModalCourse) return null;

  const availableList = students.filter(
    (s) =>
      s.academicStatus === 'ACTIVE' &&
      !enrolledStudents.some((e) => e.studentId === s.studentId) &&
      (!regStudentSearch.trim() ||
        s.fullName.toLowerCase().includes(regStudentSearch.toLowerCase()) ||
        s.studentId.toLowerCase().includes(regStudentSearch.toLowerCase()))
  );

  const allSelected =
    availableList.length > 0 && availableList.every((s) => selectedStudentIds.has(s.studentId));

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-5xl w-full p-6 shadow-xl space-y-4 max-h-[90vh] flex flex-col">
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
              <span>
                Học kỳ: <strong className="text-[#0F172A]">{registerModalCourse.semester}</strong>
              </span>
              <span>•</span>
              <span>
                Đã đăng ký:{' '}
                <strong
                  className={enrolledStudents.length < 5 ? 'text-amber-600' : 'text-emerald-600'}
                >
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
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-[#64748B] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sub-tab Navigation */}
        <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-2 shrink-0">
          <button
            type="button"
            onClick={() => onRegTabChange('select')}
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
            onClick={() => onRegTabChange('enrolled')}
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
                    onChange={(e) => onRegStudentSearchChange(e.target.value)}
                    placeholder="Tìm sinh viên Đang học theo mã hoặc họ tên..."
                    className="pl-9 pr-3 py-1.5 border border-[#E2E8F0] rounded-lg text-xs bg-[#F8FAFC] w-full"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[#64748B]">
                    Đã chọn: <strong className="text-[#2563EB]">{selectedStudentIds.size}</strong>{' '}
                    sinh viên
                  </span>
                </div>
              </div>

              {/* Student Table */}
              <div className="border border-[#E2E8F0] rounded-xl max-h-72 overflow-auto">
                <table className="w-full min-w-[760px] table-fixed text-left border-collapse text-xs">
                  <colgroup>
                    <col className="w-10" />
                    <col className="w-[110px]" />
                    <col className="w-[160px]" />
                    <col className="w-[100px]" />
                    <col />
                    <col className="w-[108px]" />
                  </colgroup>
                  <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] sticky top-0 z-10 text-[#475569]">
                    <tr>
                      <th className="py-2 px-3 text-center">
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
                            onSelectedStudentIdsChange(next);
                          }}
                          className="rounded border-[#CBD5E1] text-[#2563EB] cursor-pointer"
                        />
                      </th>
                      <th className="py-2 px-3">Mã SV</th>
                      <th className="py-2 px-3">Họ và tên</th>
                      <th className="py-2 px-3">Ngày sinh</th>
                      <th className="py-2 px-3">Khoa</th>
                      <th className="py-2 px-3 text-center whitespace-nowrap">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {availableList.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-6 text-center text-slate-500">
                          {students.length === 0
                            ? 'Đang tải danh sách sinh viên...'
                            : 'Không tìm thấy sinh viên "Đang học" nào chưa đăng ký học phần này.'}
                        </td>
                      </tr>
                    ) : (
                      availableList.map((s) => {
                        const isChecked = selectedStudentIds.has(s.studentId);
                        return (
                          <tr
                            key={s.studentId}
                            onClick={() => {
                              const next = new Set(selectedStudentIds);
                              if (next.has(s.studentId)) next.delete(s.studentId);
                              else next.add(s.studentId);
                              onSelectedStudentIdsChange(next);
                            }}
                            className={`cursor-pointer transition-colors ${
                              isChecked ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                            }`}
                          >
                            <td
                              className="py-2 px-3 text-center"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={(e) => {
                                  const next = new Set(selectedStudentIds);
                                  if (e.target.checked) next.add(s.studentId);
                                  else next.delete(s.studentId);
                                  onSelectedStudentIdsChange(next);
                                }}
                                className="rounded border-[#CBD5E1] text-[#2563EB] cursor-pointer"
                              />
                            </td>
                            <td className="py-2 px-3 font-bold text-[#2563EB] whitespace-nowrap">
                              {s.studentId}
                            </td>
                            <td className="py-2 px-3 font-medium text-[#0F172A] truncate" title={s.fullName}>
                              {s.fullName}
                            </td>
                            <td className="py-2 px-3 text-slate-600 whitespace-nowrap">
                              {formatDateOnly(s.dob)}
                            </td>
                            <td className="py-2 px-3 text-slate-600 truncate" title={s.deptName}>
                              {s.deptName}
                            </td>
                            <td className="py-2 px-3 text-center whitespace-nowrap">
                              <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap">
                                Đang học
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {regTab === 'enrolled' && (
            <div className="space-y-3">
              {isPastTwoWeeksFromStart(registerModalCourse.startDate) && (
                <div className="text-[11px] text-amber-800 bg-amber-50 p-2.5 rounded-lg border border-amber-200 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
                  <span>
                    Đã quá 2 tuần kể từ ngày bắt đầu học phần ({formatDateOnly(registerModalCourse.startDate)}), không thể hủy đăng ký sinh viên khỏi học phần.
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
                <div className="border border-[#E2E8F0] rounded-xl max-h-72 overflow-auto">
                  <table className="w-full min-w-[760px] table-fixed text-left border-collapse text-xs">
                    <colgroup>
                      <col className="w-12" />
                      <col className="w-[110px]" />
                      <col className="w-[160px]" />
                      <col className="w-[100px]" />
                      <col />
                      <col className="w-[108px]" />
                    </colgroup>
                    <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] sticky top-0 z-10 text-[#475569]">
                      <tr>
                        <th className="py-2 px-3 text-center">STT</th>
                        <th className="py-2 px-3">Mã SV</th>
                        <th className="py-2 px-3">Họ và tên</th>
                        <th className="py-2 px-3">Ngày sinh</th>
                        <th className="py-2 px-3">Khoa</th>
                        <th className="py-2 px-3 text-right whitespace-nowrap">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0]">
                      {enrolledStudents.map((st, idx) => {
                        const isUnregBlocked = isPastTwoWeeksFromStart(registerModalCourse.startDate);
                        return (
                          <tr key={st.studentId} className="hover:bg-slate-50 transition-colors">
                            <td className="py-2 px-3 text-center text-[#64748B] font-medium">
                              {idx + 1}
                            </td>
                            <td className="py-2 px-3 font-bold text-[#2563EB] whitespace-nowrap">
                              {st.studentId}
                            </td>
                            <td
                              className="py-2 px-3 font-medium text-[#0F172A] truncate"
                              title={st.fullName}
                            >
                              {st.fullName}
                            </td>
                            <td className="py-2 px-3 text-slate-600 whitespace-nowrap">
                              {formatDateOnly(st.dob)}
                            </td>
                            <td
                              className="py-2 px-3 text-slate-600 truncate"
                              title={st.deptName || undefined}
                            >
                              {st.deptName || '—'}
                            </td>
                            <td className="py-2 px-3 text-right whitespace-nowrap">
                              <button
                                type="button"
                                disabled={isSubmitting || isUnregBlocked}
                                onClick={() => onUnregisterStudent(st)}
                                className={`px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors inline-flex items-center gap-1 ${
                                  isUnregBlocked
                                    ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                                    : 'bg-rose-50 text-rose-600 hover:bg-rose-100 border-rose-200 cursor-pointer'
                                }`}
                                title={
                                  isUnregBlocked
                                    ? 'Đã quá thời hạn hủy đăng ký học phần (quá 2 tuần kể từ ngày bắt đầu học phần)'
                                    : 'Hủy đăng ký cho sinh viên này'
                                }
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>Hủy ĐK</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {enrolledStudents.length < 5 && (
                <div className="text-[11px] text-amber-700 bg-amber-50 p-2.5 rounded-lg border border-amber-200 flex items-start gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
                  <span>
                    <strong>Quy chế số lượng:</strong> Học phần hiện có {enrolledStudents.length}/5
                    sinh viên đăng ký. Nếu sau 2 tuần kể từ ngày bắt đầu (
                    {formatDateOnly(registerModalCourse.startDate)}) mà học phần không đủ 5 sinh
                    viên, hệ thống sẽ tự động chuyển sang trạng thái <strong>HỦY</strong>.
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
            onClick={onCancelCourse}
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
                onClick={onRegisterSubmit}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold shadow-xs transition-colors"
              >
                {isSubmitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <UserPlus className="w-4 h-4" />
                )}
                <span>
                  Đăng ký cho SV đã chọn{' '}
                  {selectedStudentIds.size > 0 ? `(${selectedStudentIds.size})` : ''}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm bg-slate-100 hover:bg-slate-200 text-[#475569] font-medium"
            >
              Đóng
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
