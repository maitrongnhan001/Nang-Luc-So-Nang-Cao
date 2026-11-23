export function formatVnd(amount: number): string {
  return Number(amount || 0).toLocaleString('vi-VN');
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
