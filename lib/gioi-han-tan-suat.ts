/**
 * Giới hạn tần suất đơn giản trong bộ nhớ (bảo mật 13/12) cho các hành động công khai.
 * Mỗi máy chủ Cloud Run đếm riêng, nên đây chỉ là lớp chặn đầu; lớp chặn chung nằm ở database
 * (vd cầu dao số đơn giữ hàng trong 10 phút ở `lib/giu-hang/tao-giu-hang.ts`).
 */
const SO_KHOA_TOI_DA = 5000;
const kho = new Map<string, number[]>();

/** Trả true khi `khoa` đã dùng hết `toiDa` lượt trong `ms` mili giây gần nhất (lượt này không được tính). */
export function quaTanSuat(khoa: string, toiDa: number, ms: number, bayGio: number = Date.now()): boolean {
  const tu = bayGio - ms;
  const cu = (kho.get(khoa) ?? []).filter((t) => t > tu);
  if (cu.length >= toiDa) {
    kho.set(khoa, cu);
    return true;
  }
  cu.push(bayGio);
  kho.delete(khoa);
  kho.set(khoa, cu);
  // Không để bộ nhớ phình: bỏ các khóa cũ nhất khi quá nhiều
  while (kho.size > SO_KHOA_TOI_DA) {
    const dau = kho.keys().next().value;
    if (dau === undefined) break;
    kho.delete(dau);
  }
  return false;
}

/** Chỉ dùng trong unit test. */
export function xoaBoDemTanSuat(): void {
  kho.clear();
}

/**
 * Địa chỉ IP người gọi theo header của hạ tầng phía trước (Cloudflare hoặc Google Cloud Run).
 * Header có thể bị giả khi gọi thẳng, nên chỉ dùng để giới hạn tần suất, không dùng để xác thực.
 */
export function ipNguoiGoi(h: { get(ten: string): string | null }): string {
  const cf = (h.get("cf-connecting-ip") ?? "").trim();
  if (cf && cf.length <= 64) return cf;
  const xff = (h.get("x-forwarded-for") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  // Google Cloud Run nối IP thật của khách vào CUỐI danh sách; phần đầu do người gọi tự gửi nên không tin
  const cuoi = xff[xff.length - 1];
  return cuoi && cuoi.length <= 64 ? cuoi : "khong-ro";
}
