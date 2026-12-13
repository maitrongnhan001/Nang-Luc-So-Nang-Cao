import React from 'react';
import { CourseItem } from '../api/client';

export function formatVnd(amount: number): string {
  return Number(amount || 0).toLocaleString('vi-VN');
}

/** Keep only digits for money form state / API payload. */
export function parseMoneyInput(value: string): string {
  return value.replace(/[^\d]/g, '');
}

/** Display money with vi-VN thousand separators while typing (e.g. 5.999.999). */
export function formatMoneyInput(value: string | number): string {
  const digits = String(value ?? '').replace(/[^\d]/g, '');
  if (!digits) return '';
  return Number(digits).toLocaleString('vi-VN');
}

export function formatGpa(val: number | string | null | undefined): string {
  if (val === null || val === undefined || val === '') return '—';
  const num = Number(val);
  return isNaN(num) ? '—' : num.toFixed(2);
}

export function formatScore(val: number | string | null | undefined): string {
  if (val === null || val === undefined || val === '') return '—';
  const num = Number(val);
  return isNaN(num) ? '—' : num.toFixed(1);
}

export function parseLocalDate(dateStr?: string | null): Date | null {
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
}

export function addMonthsLocal(date: Date, months: number): Date {
  const targetMonth = date.getMonth() + months;
  const result = new Date(
    date.getFullYear(),
    targetMonth,
    1,
    date.getHours(),
    date.getMinutes(),
    date.getSeconds(),
    date.getMilliseconds()
  );
  const lastDayOfTargetMonth = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
  result.setDate(Math.min(date.getDate(), lastDayOfTargetMonth));
  return result;
}

export function sanitizeIntegerInput(value: string): string {
  return value.replace(/[^0-9]/g, '');
}

export function preventNonIntegerKeyDown(e: React.KeyboardEvent<HTMLInputElement>): void {
  if (['.', ',', 'e', 'E', '-', '+'].includes(e.key)) {
    e.preventDefault();
  }
}

export function validateWeightInputs(
  mwRaw: string,
  fwRaw: string
): { valid: boolean; error?: string; mw?: number; fw?: number } {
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
  if (mw > 100 || fw > 100) {
    return { valid: false, error: 'Tỉ lệ giữa kỳ và cuối kỳ không được vượt quá 100%.' };
  }
  if (mw + fw !== 100) {
    return { valid: false, error: `Tổng 2 tỉ lệ phải bằng đúng 100% (Hiện tại: ${mw + fw}%).` };
  }
  return { valid: true, mw, fw };
}

export function isPastTwoWeeksFromStart(startDateStr?: string): boolean {
  const start = parseLocalDate(startDateStr);
  if (!start) return false;
  start.setDate(start.getDate() + 14);
  start.setHours(23, 59, 59, 999);
  return new Date() > start;
}

/** Label + tooltip when course registration button is disabled. */
export function getCourseRegisterBlockInfo(course: CourseItem): {
  label: string;
  title: string;
} {
  if (course.status === 'CANCELLED') {
    return { label: 'Đã hủy', title: 'Học phần đã hủy' };
  }
  if (course.status === 'COMPLETED') {
    return { label: 'Hết hạn', title: 'Học phần đã kết thúc' };
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Registration opens on academic-semester start date
  const semesterOpen = parseLocalDate(course.registrationStartDate);
  if (semesterOpen && today < semesterOpen) {
    return {
      label: 'Chưa đến hạn',
      title: `Chưa đến ngày bắt đầu học kỳ / mở đăng ký (từ ${formatDateOnly(course.registrationStartDate)})`,
    };
  }

  if (isPastTwoWeeksFromStart(course.startDate)) {
    return {
      label: 'Hết hạn',
      title: 'Không trong thời gian đăng ký (đã quá 2 tuần sau khi bắt đầu)',
    };
  }

  const end = parseLocalDate(course.endDate);
  if (end && today >= end) {
    return { label: 'Hết hạn', title: 'Học phần đã kết thúc' };
  }

  return {
    label: 'Không ĐK',
    title: 'Không thể đăng ký học phần này',
  };
}

export function checkCanUpdateGrade(course?: CourseItem | null): { allowed: boolean; reason?: string } {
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
    return {
      allowed: false,
      reason: 'Học phần đang ở trạng thái mở đăng ký, chưa bắt đầu học nên không thể nhập điểm!',
    };
  }
  if (start && today < start) {
    return {
      allowed: false,
      reason: `Chưa đến thời gian nhập điểm (Học phần bắt đầu từ ${formatDateOnly(course.startDate)})!`,
    };
  }
  if (end) {
    const endPlusOneMonth = addMonthsLocal(end, 1);
    endPlusOneMonth.setHours(23, 59, 59, 999);
    if (new Date() > endPlusOneMonth) {
      return {
        allowed: false,
        reason: `Đã quá thời hạn nhập điểm (quá 1 tháng kể từ ngày kết thúc học phần: ${formatDateOnly(course.endDate)})!`,
      };
    }
  }
  return { allowed: true };
}

export function formatDateOnly(d?: string): string {
  if (!d) return '—';
  try {
    const parts = d.split('-');
    if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
    return new Date(d).toLocaleDateString('vi-VN');
  } catch {
    return d;
  }
}

export function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('vi-VN');
  } catch {
    return iso;
  }
}
