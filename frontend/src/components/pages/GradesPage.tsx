import { AlertTriangle, Ban, CalendarPlus, Edit3, Plus, RefreshCw, Search, Sliders, UserPlus } from 'lucide-react';
import { AcademicYearDto, CourseGradesResponse, CourseItem, GradeEntryItem } from '../../api/client';
import { GradeSubTab } from '../../types/navigation';
import {
  checkCanUpdateGrade,
  formatDateOnly,
  formatScore,
  parseLocalDate,
} from '../../utils/formatters';

interface GradesPageProps {
  gradeSubTab: GradeSubTab;
  onSubTabChange: (subTab: GradeSubTab) => void;
  gradeYear: string;
  onYearChange: (year: string) => void;
  gradeSemester: string;
  onSemesterChange: (semester: string) => void;
  academicYears: AcademicYearDto[];
  courses: CourseItem[];
  selectedCourseId: string;
  onSelectCourseId: (courseId: string) => void;
  courseSearch: string;
  onCourseSearchChange: (search: string) => void;
  courseGrades: CourseGradesResponse | null;
  filteredGradeItems: GradeEntryItem[];
  gradeStudentSearch: string;
  onGradeStudentSearchChange: (search: string) => void;
  onRefresh: () => void;
  onOpenAddYearModal: () => void;
  onOpenAddCourseModal: () => void;
  onOpenEditCourseModal: (course: CourseItem) => void;
  onOpenRegisterModal: (course: CourseItem) => void;
  onOpenWeightsModal: (course: CourseItem) => void;
  onEditGrade: (grade: GradeEntryItem) => void;
}

export function GradesPage({
  gradeSubTab,
  onSubTabChange,
  gradeYear,
  onYearChange,
  gradeSemester,
  onSemesterChange,
  academicYears,
  courses,
  selectedCourseId,
  onSelectCourseId,
  courseSearch,
  onCourseSearchChange,
  courseGrades,
  filteredGradeItems,
  gradeStudentSearch,
  onGradeStudentSearchChange,
  onRefresh,
  onOpenAddYearModal,
  onOpenAddCourseModal,
  onOpenEditCourseModal,
  onOpenRegisterModal,
  onOpenWeightsModal,
  onEditGrade,
}: GradesPageProps) {
  const handleYearSelect = (y: string) => {
    onYearChange(y);
    if (y) {
      onSemesterChange(`${y} HK1`);
    } else {
      onSemesterChange('');
    }
  };

  const renderYearOptions = () =>
    academicYears.length > 0 ? (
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
    );

  const renderSemesterOptions = () =>
    gradeYear ? (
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
    );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Học phần &amp; Điểm số</h1>
          <p className="text-sm text-[#475569]">
            Quản lý danh mục học phần mở và cập nhật điểm số từng sinh viên theo môn học.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onOpenAddYearModal}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-[#E2E8F0] text-[#0F172A] text-sm font-semibold shadow-xs transition-colors cursor-pointer"
            title="Thêm năm học mới (tự động tạo HK1 & HK2)"
          >
            <CalendarPlus className="w-4 h-4 text-[#2563EB]" />
            <span>Thêm năm học</span>
          </button>

          {/* Sub-tabs separating Courses vs Student Grades */}
          <div className="inline-flex bg-white border border-[#E2E8F0] p-1 rounded-xl shadow-xs">
            <button
              onClick={() => onSubTabChange('courses')}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
                gradeSubTab === 'courses'
                  ? 'bg-[#2563EB] text-white shadow-xs'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              Danh sách Học phần
            </button>
            <button
              onClick={() => onSubTabChange('scores')}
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
                onChange={(e) => handleYearSelect(e.target.value)}
                className="border border-[#E2E8F0] rounded-lg px-2.5 py-1.5 text-xs bg-[#F8FAFC] font-medium text-[#0F172A]"
                title="Lọc năm học"
              >
                <option value="">Tất cả năm học</option>
                {renderYearOptions()}
              </select>

              {/* Filter Semester */}
              <select
                value={gradeSemester}
                onChange={(e) => onSemesterChange(e.target.value)}
                className="border border-[#E2E8F0] rounded-lg px-2.5 py-1.5 text-xs bg-[#F8FAFC] font-medium text-[#0F172A]"
                title="Lọc học kỳ"
              >
                <option value="">Tất cả học kỳ</option>
                {renderSemesterOptions()}
              </select>

              <div className="relative">
                <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={courseSearch}
                  onChange={(e) => onCourseSearchChange(e.target.value)}
                  placeholder="Tìm mã HP, tên môn hoặc GV..."
                  className="pl-9 pr-3 py-1.5 border border-[#E2E8F0] rounded-lg text-xs bg-[#F8FAFC] w-52"
                />
              </div>
              <button
                onClick={onRefresh}
                className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 transition-colors"
                title="Làm mới"
              >
                <RefreshCw className="w-4 h-4" />
              </button>

              {/* Add Course Button */}
              <button
                type="button"
                onClick={onOpenAddCourseModal}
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
                <th className="py-3 px-3">Lịch học &amp; ĐK</th>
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
                courses.map((c) => {
                  const today = new Date();
                  today.setHours(0, 0, 0, 0);
                  const endD = parseLocalDate(c.endDate);
                  const isEnded =
                    c.status === 'COMPLETED' ||
                    c.status === 'CANCELLED' ||
                    Boolean(endD && endD <= today);
                  return (
                    <tr
                      key={c.courseId}
                      className={`transition-colors ${
                        selectedCourseId === c.courseId ? 'bg-blue-50/40' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-3 px-3 font-bold text-[#2563EB] whitespace-nowrap">
                        {c.courseId}
                      </td>
                      <td className="py-3 px-3 font-medium text-[#0F172A]">
                        <div>{c.courseName}</div>
                        <div className="text-[11px] text-[#64748B]">{c.deptName}</div>
                      </td>
                      <td className="py-3 px-2 text-center font-semibold text-slate-700">
                        {c.credits}
                      </td>
                      <td className="py-3 px-3 text-[#475569] whitespace-nowrap">{c.semester}</td>
                      <td className="py-3 px-3 text-[#334155]">
                        {!c.lecturerName ||
                        c.lecturerName.trim() === '' ||
                        c.lecturerName === 'Chưa phân công' ? (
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
                        <span
                          className={
                            c.enrolledCount < 5 && c.status === 'REGISTRATION'
                              ? 'text-amber-600'
                              : 'text-slate-800'
                          }
                        >
                          {c.enrolledCount}
                        </span>
                        {c.status === 'REGISTRATION' && c.enrolledCount < 5 && (
                          <span className="block text-[10px] text-amber-600 font-normal">
                            (&lt; 5 SV)
                          </span>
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
                          {isEnded ? (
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
                              onClick={() => onOpenEditCourseModal(c)}
                              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200 text-xs font-semibold transition-colors"
                              title="Chỉnh sửa mã HP, giảng viên, số tín chỉ, ngày học"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Sửa</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              onSelectCourseId(c.courseId);
                              onSubTabChange('scores');
                            }}
                            className="px-2.5 py-1 rounded-lg bg-[#EEF2F6] text-[#2563EB] hover:bg-blue-100 text-xs font-semibold transition-colors"
                            title="Xem bảng điểm học phần này"
                          >
                            Bảng điểm
                          </button>
                          {c.canRegister ? (
                            <button
                              type="button"
                              onClick={() => onOpenRegisterModal(c)}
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
                  );
                })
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
                onChange={(e) => handleYearSelect(e.target.value)}
                className="border border-[#E2E8F0] rounded-lg px-2.5 py-1.5 text-xs bg-[#F8FAFC] font-medium text-[#0F172A]"
                title="Lọc năm học"
              >
                <option value="">Tất cả năm học</option>
                {renderYearOptions()}
              </select>

              {/* Filter Semester */}
              <select
                value={gradeSemester}
                onChange={(e) => onSemesterChange(e.target.value)}
                className="border border-[#E2E8F0] rounded-lg px-2.5 py-1.5 text-xs bg-[#F8FAFC] font-medium text-[#0F172A]"
                title="Lọc học kỳ"
              >
                <option value="">Tất cả học kỳ</option>
                {renderSemesterOptions()}
              </select>

              <span className="text-xs font-semibold text-[#475569]">Chọn học phần:</span>
              <select
                value={selectedCourseId}
                onChange={(e) => onSelectCourseId(e.target.value)}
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
                onChange={(e) => onGradeStudentSearchChange(e.target.value)}
                placeholder="Tìm MSSV, họ tên hoặc xếp loại..."
                className="pl-9 pr-3 py-1.5 border border-[#E2E8F0] rounded-lg text-sm bg-[#F8FAFC] w-64"
              />
            </div>
          </div>

          {(() => {
            const currentCourse = courses.find((c) => c.courseId === selectedCourseId);
            const gradePerm = checkCanUpdateGrade(currentCourse);
            const mw = courseGrades?.midtermWeight ?? currentCourse?.midtermWeight ?? 40;
            const fw = courseGrades?.finalWeight ?? currentCourse?.finalWeight ?? 60;

            return (
              courseGrades && (
                <div>
                  {!gradePerm.allowed && (
                    <div className="mx-5 mt-3 mb-3 p-3 bg-amber-50 border border-amber-200 rounded-lg flex items-center gap-2 text-xs text-amber-800">
                      <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
                      <span>
                        <strong>Ràng buộc nhập điểm:</strong> {gradePerm.reason}
                      </span>
                    </div>
                  )}

                  {/* Course-level grade weights configuration bar */}
                  <div className="mx-5 mt-3 mb-3 p-3 bg-blue-50/70 border border-blue-200 rounded-lg flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2 text-blue-900">
                      <span className="font-semibold text-blue-800">Tỉ lệ tính điểm học phần:</span>
                      <span className="px-2 py-0.5 bg-white border border-blue-200 rounded font-bold text-blue-700">
                        Giữa kỳ: {mw}%
                      </span>
                      <span>+</span>
                      <span className="px-2 py-0.5 bg-white border border-blue-200 rounded font-bold text-blue-700">
                        Cuối kỳ: {fw}%
                      </span>
                      <span className="text-slate-500 font-normal ml-1">
                        (Áp dụng chung cho toàn bộ sinh viên trong học phần)
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={currentCourse?.status === 'CANCELLED'}
                      onClick={() =>
                        onOpenWeightsModal(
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
                        <th className="py-3 px-4">Điểm Giữa kỳ ({mw}%)</th>
                        <th className="py-3 px-4">Điểm Cuối kỳ ({fw}%)</th>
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
                            <td className="py-3 px-4">{formatScore(g.midtermScore)}</td>
                            <td className="py-3 px-4">{formatScore(g.finalScore)}</td>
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
                                type="button"
                                onClick={() => onEditGrade(g)}
                                disabled={!gradePerm.allowed}
                                className={`px-3 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 ${
                                  gradePerm.allowed
                                    ? 'bg-[#EEF2F6] text-[#2563EB] hover:bg-blue-100 cursor-pointer'
                                    : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                                }`}
                                title={
                                  gradePerm.allowed
                                    ? 'Sửa điểm cho sinh viên này'
                                    : gradePerm.reason
                                }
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
              )
            );
          })()}
        </div>
      )}
    </div>
  );
}
