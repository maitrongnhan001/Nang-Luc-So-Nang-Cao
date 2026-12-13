import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Loader2,
  Plus,
  Search,
  Sliders,
  X,
} from 'lucide-react';
import {
  CourseItem,
  createTeacher,
  DepartmentItem,
  fetchTeachers,
  SubjectItem,
  TeacherItem,
} from '../../api/client';
import {
  preventNonIntegerKeyDown,
  sanitizeIntegerInput,
  validateWeightInputs,
} from '../../utils/formatters';
import { formatSemesterWindowLabel } from '../../utils/semesterCalendar';

export interface CourseFormState {
  courseId: string;
  courseName: string;
  deptId: number;
  credits: number;
  semester: string;
  lecturerName: string;
  registrationStartDate: string;
  startDate: string;
  endDate: string;
  midtermWeight: string;
  finalWeight: string;
  reuseExistingCourse?: boolean;
}

export interface AvailableCourseSemesterOption {
  value: string;
  label: string;
  defaultRegStart: string;
  defaultStart: string;
  defaultEnd: string;
}

interface AddCourseModalProps {
  isOpen: boolean;
  courseForm: CourseFormState;
  onFormChange: (form: CourseFormState) => void;
  departments?: DepartmentItem[];
  subjects?: SubjectItem[];
  existingCourses?: CourseItem[];
  availableCourseSemesters: AvailableCourseSemesterOption[];
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

interface SelectableSubjectOption {
  key: string;
  courseId: string;
  subjectCode: string;
  courseName: string;
  credits: number;
  deptId: number;
  deptName: string;
  midtermWeight: number;
  finalWeight: number;
  lecturerName?: string;
  status?: string;
}

export function AddCourseModal({
  isOpen,
  courseForm,
  onFormChange,
  departments = [],
  subjects = [],
  existingCourses = [],
  availableCourseSemesters,
  isSubmitting,
  onClose,
  onSubmit,
}: AddCourseModalProps) {
  const [subjectQuery, setSubjectQuery] = useState('');
  const [subjectDropdownOpen, setSubjectDropdownOpen] = useState(false);
  const subjectDropdownRef = useRef<HTMLDivElement>(null);

  const [teachers, setTeachers] = useState<TeacherItem[]>([]);
  const [teacherQuery, setTeacherQuery] = useState('');
  const [teacherDropdownOpen, setTeacherDropdownOpen] = useState(false);
  const [isLoadingTeachers, setIsLoadingTeachers] = useState(false);
  const teacherDropdownRef = useRef<HTMLDivElement>(null);

  const [showCreateTeacher, setShowCreateTeacher] = useState(false);
  const [newTeacherName, setNewTeacherName] = useState('');
  const [newTeacherDegree, setNewTeacherDegree] = useState('');
  const [newTeacherEmail, setNewTeacherEmail] = useState('');
  const [newTeacherPhone, setNewTeacherPhone] = useState('');
  const [isCreatingTeacher, setIsCreatingTeacher] = useState(false);
  const [createTeacherError, setCreateTeacherError] = useState<string | null>(null);

  useEffect(() => {
    setSubjectQuery('');
    setSubjectDropdownOpen(false);
    setTeacherQuery('');
    setTeacherDropdownOpen(false);
    setShowCreateTeacher(false);
    setNewTeacherName('');
    setNewTeacherDegree('');
    setNewTeacherEmail('');
    setNewTeacherPhone('');
    setCreateTeacherError(null);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setIsLoadingTeachers(true);
    const timer = window.setTimeout(() => {
      fetchTeachers(teacherQuery, courseForm.deptId)
        .then((res) => {
          if (!cancelled) {
            setTeachers(res.data.items || []);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setTeachers([]);
          }
        })
        .finally(() => {
          if (!cancelled) {
            setIsLoadingTeachers(false);
          }
        });
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isOpen, teacherQuery, courseForm.deptId]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        subjectDropdownRef.current &&
        !subjectDropdownRef.current.contains(event.target as Node)
      ) {
        setSubjectDropdownOpen(false);
      }
      if (
        teacherDropdownRef.current &&
        !teacherDropdownRef.current.contains(event.target as Node)
      ) {
        setTeacherDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSaveNewTeacher = async () => {
    const fullName = newTeacherName.trim();
    if (!fullName) {
      setCreateTeacherError('Vui lòng nhập họ tên giảng viên.');
      return;
    }
    setIsCreatingTeacher(true);
    setCreateTeacherError(null);
    try {
      const res = await createTeacher({
        fullName,
        degree: newTeacherDegree.trim() || undefined,
        email: newTeacherEmail.trim() || undefined,
        phone: newTeacherPhone.trim() || undefined,
        deptId: courseForm.deptId,
      });
      const created = res.data;
      setTeachers((prev) => [created, ...prev.filter((t) => t.id !== created.id)]);
      onFormChange({ ...courseForm, lecturerName: created.fullName });
      setTeacherQuery('');
      setShowCreateTeacher(false);
      setTeacherDropdownOpen(false);
      setNewTeacherName('');
      setNewTeacherDegree('');
      setNewTeacherEmail('');
      setNewTeacherPhone('');
    } catch (err: unknown) {
      setCreateTeacherError((err as Error).message || 'Không thể thêm giảng viên.');
    } finally {
      setIsCreatingTeacher(false);
    }
  };

  const subjectOptions = useMemo<SelectableSubjectOption[]>(() => {
    const courseById = new Map<string, CourseItem>();
    for (const c of existingCourses) {
      const existing = courseById.get(c.courseId);
      if (!existing || (existing.status === 'CANCELLED' && c.status !== 'CANCELLED')) {
        courseById.set(c.courseId, c);
      }
    }

    const options: SelectableSubjectOption[] = [];
    const seenCourseIds = new Set<string>();

    for (const s of subjects) {
      const matchedCourse = courseById.get(s.courseCode);
      if (matchedCourse?.status === 'CANCELLED') {
        continue;
      }
      seenCourseIds.add(s.courseCode);
      options.push({
        key: `subj-${s.courseCode || s.subjectCode}`,
        courseId: s.courseCode,
        subjectCode: s.subjectCode,
        courseName: s.subjectName,
        credits: s.credits,
        deptId: s.deptId,
        deptName: s.deptName,
        midtermWeight: matchedCourse?.midtermWeight ?? s.midtermWeight ?? 40,
        finalWeight: matchedCourse?.finalWeight ?? s.finalWeight ?? 60,
        lecturerName:
          matchedCourse?.lecturerName && matchedCourse.lecturerName !== 'Chưa phân công'
            ? matchedCourse.lecturerName
            : undefined,
        status: matchedCourse?.status,
      });
    }

    for (const c of courseById.values()) {
      if (c.status === 'CANCELLED' || seenCourseIds.has(c.courseId)) {
        continue;
      }
      seenCourseIds.add(c.courseId);
      options.push({
        key: `course-${c.courseId}`,
        courseId: c.courseId,
        subjectCode: c.courseId,
        courseName: c.courseName,
        credits: c.credits,
        deptId: c.deptId ?? departments[0]?.deptId ?? 1,
        deptName: c.deptName || 'Chưa rõ khoa',
        midtermWeight: c.midtermWeight ?? 40,
        finalWeight: c.finalWeight ?? 60,
        lecturerName:
          c.lecturerName && c.lecturerName !== 'Chưa phân công' ? c.lecturerName : undefined,
        status: c.status,
      });
    }

    return options;
  }, [subjects, existingCourses, departments]);

  const selectedOption = useMemo(
    () =>
      subjectOptions.find((opt) => courseForm.courseId && opt.courseId === courseForm.courseId),
    [subjectOptions, courseForm.courseId]
  );

  const filteredOptions = useMemo(() => {
    const q = subjectQuery.trim().toLowerCase();
    if (!q) return subjectOptions;
    return subjectOptions.filter(
      (o) =>
        o.subjectCode.toLowerCase().includes(q) ||
        o.courseId.toLowerCase().includes(q) ||
        o.courseName.toLowerCase().includes(q) ||
        o.deptName.toLowerCase().includes(q)
    );
  }, [subjectOptions, subjectQuery]);

  if (!isOpen) return null;

  const weightCheck = validateWeightInputs(courseForm.midtermWeight, courseForm.finalWeight);
  const hasSelectedSubject = Boolean(courseForm.courseId.trim() && courseForm.courseName.trim());

  return (
    <div className="fixed inset-0 z-[60] bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
          <div>
            <h3 className="text-lg font-bold text-[#0F172A]">Thêm đăng ký học phần</h3>
            <p className="text-xs text-[#64748B]">
              Chọn học phần và thiết lập tỉ lệ điểm (hk_hp), giảng viên &amp; lịch học
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-[#64748B] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div className="p-3 rounded-xl bg-[#EFF6FF]/60 border border-[#BFDBFE] space-y-2.5">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-[#1E40AF]">
              <BookOpen className="w-3.5 h-3.5" />
              <span>Chọn học phần *</span>
            </label>
            <div ref={subjectDropdownRef} className="relative">
              <div className="w-full border border-[#93C5FD] rounded-lg px-3 py-2 text-sm bg-white text-[#0F172A] flex items-center gap-2 focus-within:ring-2 focus-within:ring-[#2563EB]/20">
                <Search className="w-4 h-4 text-[#64748B] shrink-0" />
                <input
                  type="text"
                  value={
                    subjectDropdownOpen
                      ? subjectQuery
                      : selectedOption
                        ? `${selectedOption.subjectCode} (${selectedOption.courseId}) — ${selectedOption.courseName}`
                        : hasSelectedSubject
                          ? `${courseForm.courseId} — ${courseForm.courseName}`
                          : subjectQuery
                  }
                  onFocus={() => setSubjectDropdownOpen(true)}
                  onChange={(e) => {
                    setSubjectQuery(e.target.value);
                    setSubjectDropdownOpen(true);
                  }}
                  placeholder="Tìm theo mã học phần, tên học phần hoặc khoa..."
                  className="w-full bg-transparent text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none"
                />
                {(hasSelectedSubject || subjectQuery) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSubjectQuery('');
                      onFormChange({
                        ...courseForm,
                        reuseExistingCourse: false,
                        courseId: '',
                        courseName: '',
                      });
                    }}
                    className="text-[#94A3B8] hover:text-[#475569] p-0.5"
                    title="Xóa lựa chọn"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSubjectDropdownOpen((prev) => !prev)}
                  className="text-[#64748B] hover:text-[#0F172A] p-0.5"
                  title="Mở danh sách học phần"
                >
                  <ChevronDown
                    className={`w-4 h-4 transition-transform ${
                      subjectDropdownOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
              </div>

              {subjectDropdownOpen && (
                <div className="absolute z-30 mt-1 w-full max-h-60 overflow-y-auto rounded-lg border border-[#93C5FD] bg-white shadow-lg divide-y divide-[#F1F5F9]">
                  {filteredOptions.length === 0 ? (
                    <div className="px-3 py-3 text-xs text-[#64748B] text-center">
                      Không tìm thấy học phần phù hợp.
                    </div>
                  ) : (
                    filteredOptions.map((opt) => {
                      const isSelected = opt.courseId === courseForm.courseId;
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() => {
                            onFormChange({
                              ...courseForm,
                              reuseExistingCourse: true,
                              courseId: opt.courseId,
                              courseName: opt.courseName,
                              credits: opt.credits,
                              deptId: opt.deptId,
                              lecturerName: courseForm.lecturerName || opt.lecturerName || '',
                              midtermWeight: String(opt.midtermWeight),
                              finalWeight: String(opt.finalWeight),
                            });
                            setSubjectQuery('');
                            setSubjectDropdownOpen(false);
                          }}
                          className={`w-full text-left px-3 py-2 text-xs hover:bg-[#EFF6FF] transition-colors flex items-center justify-between gap-2 ${
                            isSelected ? 'bg-[#EFF6FF] font-semibold' : ''
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-[#0F172A] truncate">
                              <span className="font-mono font-semibold text-[#2563EB]">
                                {opt.subjectCode}
                              </span>{' '}
                              {opt.courseId !== opt.subjectCode && (
                                <span className="text-[#64748B]">(Mã HP: {opt.courseId}) </span>
                              )}
                              — {opt.courseName}
                            </div>
                            <div className="text-[11px] text-[#64748B] truncate">
                              {opt.deptName}
                            </div>
                          </div>
                          <span className="shrink-0 px-2 py-0.5 rounded-full bg-slate-100 text-[#334155] font-medium">
                            {opt.credits} TC
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            {hasSelectedSubject && (
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#1E3A8A] bg-white/80 border border-[#BFDBFE] rounded-lg px-2.5 py-1.5">
                <span className="font-mono font-bold">{courseForm.courseId}</span>
                <span>•</span>
                <span className="font-medium truncate">{courseForm.courseName}</span>
                <span>•</span>
                <span>{selectedOption?.deptName || departments.find((d) => d.deptId === courseForm.deptId)?.deptName || 'Khoa'}</span>
                <span>•</span>
                <span className="font-semibold">{courseForm.credits} tín chỉ</span>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">Khoa *</label>
            <select
              value={courseForm.deptId}
              onChange={(e) =>
                onFormChange({ ...courseForm, deptId: Number(e.target.value), lecturerName: '' })
              }
              className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm bg-white"
            >
              {departments.map((d) => (
                <option key={d.deptId} value={d.deptId}>
                  {d.deptName}
                </option>
              ))}
            </select>
            <span className="text-[11px] text-[#64748B]">
              Danh sách giảng viên sẽ được lọc theo khoa đã chọn.
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">
                Học kỳ áp dụng *
              </label>
              <select
                value={courseForm.semester}
                onChange={(e) => {
                  const chosen = availableCourseSemesters.find((s) => s.value === e.target.value);
                  onFormChange({
                    ...courseForm,
                    semester: e.target.value,
                    registrationStartDate: chosen
                      ? chosen.defaultStart
                      : courseForm.registrationStartDate,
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
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">
                Giảng viên phụ trách
              </label>
              <div ref={teacherDropdownRef} className="relative">
                <div className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm bg-white text-[#0F172A] flex items-center gap-2 focus-within:ring-2 focus-within:ring-[#2563EB]/20">
                  <Search className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
                  <input
                    type="text"
                    value={teacherDropdownOpen ? teacherQuery : courseForm.lecturerName}
                    onFocus={() => setTeacherDropdownOpen(true)}
                    onChange={(e) => {
                      setTeacherQuery(e.target.value);
                      setTeacherDropdownOpen(true);
                    }}
                    placeholder="Tìm hoặc thêm giảng viên..."
                    className="w-full bg-transparent text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none"
                  />
                  {(courseForm.lecturerName || teacherQuery) && (
                    <button
                      type="button"
                      onClick={() => {
                        setTeacherQuery('');
                        onFormChange({ ...courseForm, lecturerName: '' });
                      }}
                      className="text-[#94A3B8] hover:text-[#475569] p-0.5"
                      title="Xóa giảng viên"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setTeacherDropdownOpen((prev) => !prev)}
                    className="text-[#64748B] hover:text-[#0F172A] p-0.5"
                    title="Mở danh sách giảng viên"
                  >
                    <ChevronDown
                      className={`w-4 h-4 transition-transform ${
                        teacherDropdownOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                </div>

                {teacherDropdownOpen && (
                  <div className="absolute z-30 mt-1 w-full rounded-lg border border-[#CBD5E1] bg-white shadow-lg overflow-hidden">
                    <div className="max-h-48 overflow-y-auto divide-y divide-[#F1F5F9]">
                      {isLoadingTeachers ? (
                        <div className="px-3 py-3 text-xs text-[#64748B] flex items-center justify-center gap-1.5">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Đang tìm giảng viên...</span>
                        </div>
                      ) : teachers.length === 0 ? (
                        <div className="px-3 py-3 text-xs text-[#64748B] text-center">
                          Không tìm thấy giảng viên trong CSDL.
                        </div>
                      ) : (
                        teachers.map((t) => {
                          const isSelected = courseForm.lecturerName === t.fullName;
                          return (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => {
                                onFormChange({ ...courseForm, lecturerName: t.fullName });
                                setTeacherQuery('');
                                setTeacherDropdownOpen(false);
                                setShowCreateTeacher(false);
                              }}
                              className={`w-full text-left px-3 py-2 text-xs hover:bg-[#EFF6FF] transition-colors ${
                                isSelected ? 'bg-[#EFF6FF] font-semibold text-[#2563EB]' : ''
                              }`}
                            >
                              <div className="text-[#0F172A] truncate">{t.fullName}</div>
                              {(t.degree || t.email) && (
                                <div className="text-[11px] text-[#64748B] truncate">
                                  {[t.degree, t.email].filter(Boolean).join(' · ')}
                                </div>
                              )}
                            </button>
                          );
                        })
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setNewTeacherName(teacherQuery.trim());
                        setCreateTeacherError(null);
                        setShowCreateTeacher(true);
                        setTeacherDropdownOpen(false);
                      }}
                      className="w-full px-3 py-2 text-xs font-semibold text-[#2563EB] bg-[#F8FAFC] hover:bg-[#EFF6FF] border-t border-[#E2E8F0] flex items-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>
                        Thêm giảng viên mới
                        {teacherQuery.trim() ? `: "${teacherQuery.trim()}"` : ''}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {showCreateTeacher && (
            <div className="bg-emerald-50/60 border border-emerald-200 rounded-xl p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-900">
                  Thêm giảng viên mới vào hệ thống
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateTeacher(false);
                    setCreateTeacherError(null);
                  }}
                  className="text-emerald-700 hover:text-emerald-900 p-0.5"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-medium text-[#334155] mb-1">
                    Họ và tên giảng viên *
                  </label>
                  <input
                    type="text"
                    value={newTeacherName}
                    onChange={(e) => setNewTeacherName(e.target.value)}
                    placeholder="VD: TS. Nguyễn Văn An"
                    className="w-full border border-[#CBD5E1] rounded-lg px-2.5 py-1.5 text-xs bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#334155] mb-1">
                    Học vị / Chức danh
                  </label>
                  <input
                    type="text"
                    value={newTeacherDegree}
                    onChange={(e) => setNewTeacherDegree(e.target.value)}
                    placeholder="VD: Tiến sĩ / Thạc sĩ"
                    className="w-full border border-[#CBD5E1] rounded-lg px-2.5 py-1.5 text-xs bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#334155] mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    value={newTeacherEmail}
                    onChange={(e) => setNewTeacherEmail(e.target.value)}
                    placeholder="VD: gv@ctu.edu.vn"
                    className="w-full border border-[#CBD5E1] rounded-lg px-2.5 py-1.5 text-xs bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#334155] mb-1">
                    Số điện thoại
                  </label>
                  <input
                    type="text"
                    value={newTeacherPhone}
                    onChange={(e) => setNewTeacherPhone(e.target.value)}
                    placeholder="VD: 0901234567"
                    className="w-full border border-[#CBD5E1] rounded-lg px-2.5 py-1.5 text-xs bg-white"
                  />
                </div>
              </div>
              {createTeacherError && (
                <div className="text-[11px] text-rose-700 bg-rose-50 px-2.5 py-1.5 rounded-lg border border-rose-200">
                  {createTeacherError}
                </div>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateTeacher(false);
                    setCreateTeacherError(null);
                  }}
                  className="px-3 py-1 rounded-lg text-xs bg-white border border-[#CBD5E1] text-[#475569] hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={isCreatingTeacher}
                  onClick={handleSaveNewTeacher}
                  className="px-3 py-1 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 inline-flex items-center gap-1"
                >
                  {isCreatingTeacher && <Loader2 className="w-3 h-3 animate-spin" />}
                  <span>Lưu giảng viên</span>
                </button>
              </div>
            </div>
          )}

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-3">
            <div className="text-xs font-bold text-[#1E293B] flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-[#2563EB]" />
              <span>Thời gian học &amp; Đăng ký</span>
            </div>
            <div className="text-[11px] text-blue-800 bg-blue-50 p-2.5 rounded-lg border border-blue-200 space-y-1.5">
              <div className="font-semibold text-blue-900">Khung thời gian học kỳ</div>
              <ul className="list-disc pl-4 space-y-1">
                <li>
                  Ngày bắt đầu nằm trong HK:{' '}
                  <strong>{formatSemesterWindowLabel(courseForm.semester)}</strong>
                </li>
                <li>Ngày kết thúc được phép lấn sang năm sau.</li>
                <li>Mở đăng ký = ngày bắt đầu HK (tự điền, không chỉnh tay).</li>
              </ul>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] font-medium text-[#475569] mb-1">
                  Mở đăng ký (theo HK)
                </label>
                <input
                  type="date"
                  disabled
                  value={courseForm.registrationStartDate}
                  className="w-full border border-[#E2E8F0] rounded-lg px-2 py-1.5 text-xs bg-slate-100 text-[#64748B] cursor-not-allowed"
                  title="Tự lấy theo ngày bắt đầu học kỳ"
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
                  onChange={(e) => onFormChange({ ...courseForm, startDate: e.target.value })}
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
                  onChange={(e) => onFormChange({ ...courseForm, endDate: e.target.value })}
                  className="w-full border border-[#E2E8F0] rounded-lg px-2 py-1.5 text-xs bg-white"
                />
              </div>
            </div>
            <div className="text-[11px] text-amber-800 bg-amber-50 p-2.5 rounded-lg border border-amber-200 space-y-1.5">
              <div className="flex items-center gap-1.5 font-semibold text-amber-900">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-600" />
                <span>Quy định học phần</span>
              </div>
              <ul className="list-disc pl-4 space-y-1 text-amber-800">
                <li>Ngày kết thúc phải sau ngày bắt đầu ít nhất 1 tháng.</li>
                <li>Sau 2 tuần kể từ ngày bắt đầu học phần thì không còn đăng ký được.</li>
                <li>
                  Tới ngày bắt đầu mà <strong>chưa phân công giảng viên</strong> → học phần tự động{' '}
                  <strong>HỦY</strong>.
                </li>
                <li>
                  Sau 2 tuần mà còn <strong>dưới 5 sinh viên</strong> → học phần tự động{' '}
                  <strong>HỦY</strong>.
                </li>
              </ul>
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-3">
            <div className="text-xs font-bold text-[#1E293B] flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Sliders className="w-4 h-4 text-[#2563EB]" />
                <span>Tỉ lệ tính điểm trong học kỳ (hk_hp)</span>
              </div>
              <span className="text-[11px] text-[#64748B]">Mặc định: 40% - 60% (số nguyên)</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-[#475569] mb-1">
                  Tỉ lệ quá trình - ti_le_qt (%)
                </label>
                <div className="relative">
                  <input
                    type="number"
                    inputMode="numeric"
                    step="1"
                    min="0"
                    max="100"
                    required
                    value={courseForm.midtermWeight}
                    onKeyDown={preventNonIntegerKeyDown}
                    onChange={(e) =>
                      onFormChange({
                        ...courseForm,
                        midtermWeight: sanitizeIntegerInput(e.target.value),
                      })
                    }
                    className="w-full border border-[#E2E8F0] rounded-lg px-2.5 py-1.5 pr-7 text-xs bg-white font-medium"
                    placeholder="VD: 40"
                  />
                  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-[#64748B] font-semibold">
                    %
                  </span>
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#475569] mb-1">
                  Tỉ lệ thi cuối kỳ - ti_le_thi (%)
                </label>
                <div className="relative">
                  <input
                    type="number"
                    inputMode="numeric"
                    step="1"
                    min="0"
                    max="100"
                    required
                    value={courseForm.finalWeight}
                    onKeyDown={preventNonIntegerKeyDown}
                    onChange={(e) =>
                      onFormChange({
                        ...courseForm,
                        finalWeight: sanitizeIntegerInput(e.target.value),
                      })
                    }
                    className="w-full border border-[#E2E8F0] rounded-lg px-2.5 py-1.5 pr-7 text-xs bg-white font-medium"
                    placeholder="VD: 60"
                  />
                  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-[#64748B] font-semibold">
                    %
                  </span>
                </div>
              </div>
            </div>
            {!weightCheck.valid ? (
              <div className="text-[11px] text-rose-700 bg-rose-50 p-2 rounded-lg border border-rose-200 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-rose-600" />
                <span>{weightCheck.error}</span>
              </div>
            ) : (
              <div className="text-[11px] text-emerald-700 bg-emerald-50 p-2 rounded-lg border border-emerald-200 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
                <span>
                  Tỉ lệ hợp lệ: Giữa kỳ {weightCheck.mw}% + Cuối kỳ {weightCheck.fw}% = 100%
                </span>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm bg-slate-100 hover:bg-slate-200 text-[#475569] font-medium"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !hasSelectedSubject || !weightCheck.valid}
              className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#2563EB] text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
            >
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Lưu đăng ký học phần</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
