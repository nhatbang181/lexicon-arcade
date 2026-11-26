/** Kiểm tra lỗi hết bộ nhớ trình duyệt (PB-17) — tách riêng khỏi backup.ts để không kéo Zod vào entry chunk. */
export function isQuotaExceededError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: string; code?: number; inner?: { name?: string }; message?: string };
  if (e.name === 'QuotaExceededError' || e.inner?.name === 'QuotaExceededError') return true;
  if (e.code === 22 || e.code === 1014) return true;
  if (typeof e.message === 'string' && /quota|storage.*full/i.test(e.message)) return true;
  return false;
}
