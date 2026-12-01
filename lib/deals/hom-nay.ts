/**
 * Điểm đọc "hôm nay" dùng chung cho deal và giữ hàng (job #162).
 *
 * Chỉ dùng khi kiểm thử: đặt NEXT_PUBLIC_NGAY_GIA_LAP (ISO có múi giờ, ví dụ
 * 2026-11-25T12:00:00+07:00) thì mọi nơi tính deal/thưởng dùng ngày đó, cả server lẫn
 * trình duyệt (biến NEXT_PUBLIC_ được nhúng vào bundle). Không đặt biến, hoặc ở
 * production, thì dùng ngày thật như cũ.
 */
export function layHomNay(): Date {
  const gia = process.env.NEXT_PUBLIC_NGAY_GIA_LAP?.trim();
  if (gia && process.env.NODE_ENV !== "production") {
    const d = new Date(gia);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return new Date();
}
