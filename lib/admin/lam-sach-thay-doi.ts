import { ConHangSchema, DanhMucSchema } from "@/lib/data/types";
import { NHAN_TRUONG_SAN_PHAM, type ThayDoiSanPhamInput } from "./san-pham-kho";

/**
 * Kiểm tra dữ liệu Server Action sửa sản phẩm ngay tại server.
 * Kiểu TypeScript không được kiểm lúc chạy, nên mọi thứ trình duyệt gửi lên đều coi là `unknown`:
 * chỉ giữ các khóa đã biết của `ThayDoiSanPhamInput`, bỏ khóa lạ, luôn bỏ `_vai_tro` và `_url_truong`
 * (vai trò do server tự đặt sau khi xác thực).
 */

export type VaiTroSuaSanPham = "kho" | "quan_tri";

export const GIOI_HAN_GIA_SAN_PHAM = 1_000_000_000;
export const GIOI_HAN_TON_SAN_PHAM = 1_000_000;

const MAU_MA_SAN_PHAM = /^[A-Za-z0-9._-]{1,64}$/;
const MAU_TRUONG_DA_XEM = /^[a-z_]{1,40}$/;
const GIOI_HAN_SO_TRUONG_DA_XEM = 40;
const GIOI_HAN_SO_PHAN_TU_MANG = 30;
const GIOI_HAN_KY_TU_PHAN_TU = 100;
const GIOI_HAN_KY_TU_ANH = 500;
// Ký tự điều khiển (kể cả tab, xuống dòng) và dấu gạch chéo ngược không được có trong đường dẫn ảnh
const MAU_KY_TU_CAM_TRONG_ANH = /[\u0000-\u001f\u007f\\]/;

/** Trường chữ: độ dài tối đa và có cho phép `null` (xóa trắng) hay không. */
const TRUONG_CHUOI: ReadonlyArray<{
  truong:
    | "barcode"
    | "thuong_hieu"
    | "ten_goc"
    | "ten_hien_thi"
    | "ten_en"
    | "quy_cach"
    | "mo_ta"
    | "mo_ta_en"
    | "ghi_chu";
  toiDa: number;
  choNull: boolean;
}> = [
  { truong: "barcode", toiDa: 64, choNull: true },
  { truong: "thuong_hieu", toiDa: 200, choNull: false },
  { truong: "ten_goc", toiDa: 200, choNull: false },
  { truong: "ten_hien_thi", toiDa: 200, choNull: false },
  { truong: "ten_en", toiDa: 200, choNull: true },
  { truong: "quy_cach", toiDa: 200, choNull: true },
  { truong: "mo_ta", toiDa: 5000, choNull: true },
  { truong: "mo_ta_en", toiDa: 5000, choNull: true },
  { truong: "ghi_chu", toiDa: 2000, choNull: true },
];

const TRUONG_MANG = ["van_de", "thanh_phan", "loai_da"] as const;

function nhan(truong: string): string {
  return NHAN_TRUONG_SAN_PHAM[truong] || truong;
}

function laDoiTuongThuong(val: unknown): val is Record<string, unknown> {
  if (val === null || typeof val !== "object" || Array.isArray(val)) return false;
  const proto = Object.getPrototypeOf(val);
  return proto === Object.prototype || proto === null;
}

/** Đọc khóa của chính đối tượng (không đọc qua prototype); `undefined` coi như không gửi. */
function layKhoa(obj: Record<string, unknown>, khoa: string): unknown {
  return Object.prototype.hasOwnProperty.call(obj, khoa) ? obj[khoa] : undefined;
}

/** Mã sản phẩm: chỉ chữ, số, dấu chấm, gạch dưới, gạch ngang; tối đa 64 ký tự. */
export function kiemTraMaSanPham(id: unknown): string {
  if (typeof id !== "string" || !MAU_MA_SAN_PHAM.test(id)) {
    throw new Error(
      "Mã sản phẩm không hợp lệ (chỉ gồm chữ, số, dấu chấm, gạch dưới, gạch ngang; tối đa 64 ký tự)",
    );
  }
  return id;
}

/** Danh sách trường AI được đánh dấu "Đã xem": tối đa 40 tên trường dạng chữ thường và gạch dưới. */
export function lamSachDaXem(val: unknown): string[] {
  if (!Array.isArray(val) || val.length > GIOI_HAN_SO_TRUONG_DA_XEM) {
    throw new Error("Danh sách trường đánh dấu đã xem không hợp lệ");
  }
  const kq: string[] = [];
  for (const truong of val) {
    if (typeof truong !== "string" || !MAU_TRUONG_DA_XEM.test(truong)) {
      throw new Error("Danh sách trường đánh dấu đã xem không hợp lệ");
    }
    if (!kq.includes(truong)) kq.push(truong);
  }
  return kq;
}

function lamSachChuoi(
  truong: string,
  val: unknown,
  toiDa: number,
  choNull: boolean,
): string | null {
  if (val === null) {
    if (choNull) return null;
    throw new Error(`Trường "${nhan(truong)}" không được để trống`);
  }
  if (typeof val !== "string") {
    throw new Error(`Trường "${nhan(truong)}" phải là chữ`);
  }
  if (val.length > toiDa) {
    throw new Error(
      `Trường "${nhan(truong)}" dài quá ${toiDa.toLocaleString("vi-VN")} ký tự`,
    );
  }
  if (val.includes("\u0000")) {
    throw new Error(`Trường "${nhan(truong)}" chứa ký tự không hợp lệ`);
  }
  return val;
}

function lamSachMangChuoi(truong: string, val: unknown): string[] {
  if (!Array.isArray(val) || val.length > GIOI_HAN_SO_PHAN_TU_MANG) {
    throw new Error(
      `Trường "${nhan(truong)}" phải là danh sách tối đa ${GIOI_HAN_SO_PHAN_TU_MANG} mục`,
    );
  }
  return val.map((muc) => {
    if (
      typeof muc !== "string" ||
      muc.length > GIOI_HAN_KY_TU_PHAN_TU ||
      muc.includes("\u0000")
    ) {
      throw new Error(
        `Mỗi mục của "${nhan(truong)}" phải là chữ, tối đa ${GIOI_HAN_KY_TU_PHAN_TU} ký tự`,
      );
    }
    return muc;
  });
}

function layOriginKhoMedia(): string | null {
  const goc = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!goc) return null;
  try {
    const url = new URL(goc);
    return url.protocol === "https:" ? url.origin : null;
  } catch {
    return null;
  }
}

/**
 * Ảnh sản phẩm: `null`, đường dẫn trong web (bắt đầu bằng đúng một dấu `/`, như `/products/...`, `/san-pham/...`),
 * hoặc link `https://` thuộc đúng kho media Supabase của dự án (xem `lib/anh.ts`).
 * Chặn link ngoài, `//host`, `javascript:`, `data:` để ảnh trên web khách không trỏ ra máy chủ lạ.
 */
function lamSachAnh(val: unknown): string | null {
  if (val === null) return null;
  if (typeof val !== "string") {
    throw new Error(`Trường "${nhan("anh")}" phải là chữ`);
  }
  const sach = val.trim();
  if (!sach) return null;
  if (sach.length > GIOI_HAN_KY_TU_ANH || MAU_KY_TU_CAM_TRONG_ANH.test(sach)) {
    throw new Error(
      `Đường dẫn ảnh không hợp lệ (tối đa ${GIOI_HAN_KY_TU_ANH} ký tự, không chứa ký tự điều khiển hoặc dấu \\)`,
    );
  }
  if (sach.startsWith("/")) {
    if (sach.startsWith("//")) {
      throw new Error("Đường dẫn ảnh không được bắt đầu bằng //");
    }
    return sach;
  }

  const loiNguon = new Error(
    "Ảnh phải là đường dẫn trong web (bắt đầu bằng /) hoặc link https của kho media VIVE",
  );
  if (!/^https:\/\//i.test(sach)) throw loiNguon;
  let url: URL;
  try {
    url = new URL(sach);
  } catch {
    throw loiNguon;
  }
  const origin = layOriginKhoMedia();
  if (
    !origin ||
    url.protocol !== "https:" ||
    url.origin !== origin ||
    url.username !== "" ||
    url.password !== ""
  ) {
    throw loiNguon;
  }
  return sach;
}

function lamSachGia(truong: string, val: unknown): number {
  if (
    typeof val !== "number" ||
    !Number.isInteger(val) ||
    val <= 0 ||
    val > GIOI_HAN_GIA_SAN_PHAM
  ) {
    throw new Error(
      `${nhan(truong)} phải là số nguyên dương, tối đa ${GIOI_HAN_GIA_SAN_PHAM.toLocaleString("vi-VN")}`,
    );
  }
  return val;
}

/**
 * Làm sạch dữ liệu `actionSuaSanPhamKho` gửi lên. Ném `Error` (tiếng Việt) khi dữ liệu sai.
 *
 * Quyền theo vai trò bám đúng RPC `private.sua_san_pham`:
 * - `gia_goc`, `gia_ban`, `hien_thi`: kiểm kiểu rồi chuyển tiếp cho cả hai vai trò. Với `kho`, RPC tự chặn khi mã đã có
 *   ("không có quyền sửa giá và trạng thái hiển thị") và chỉ nhận giá cho mã mới (mã mới luôn ẩn).
 * - `ton`, `con_hang`: RPC không chặn theo vai trò, nên chặn ở đây: chỉ `quan_tri` được gửi.
 */
export function lamSachThayDoi(
  input: unknown,
  vaiTro: VaiTroSuaSanPham,
): { id: string; thayDoi: ThayDoiSanPhamInput } {
  if (!laDoiTuongThuong(input)) {
    throw new Error("Dữ liệu sửa sản phẩm không hợp lệ");
  }
  const id = kiemTraMaSanPham(layKhoa(input, "id"));
  const tho = layKhoa(input, "thayDoi");
  if (!laDoiTuongThuong(tho)) {
    throw new Error("Dữ liệu sửa sản phẩm không hợp lệ");
  }

  const thayDoi: ThayDoiSanPhamInput = {};

  for (const { truong, toiDa, choNull } of TRUONG_CHUOI) {
    const val = layKhoa(tho, truong);
    if (val === undefined) continue;
    const sach = lamSachChuoi(truong, val, toiDa, choNull);
    (thayDoi as Record<string, unknown>)[truong] = sach;
  }

  const danhMuc = layKhoa(tho, "danh_muc");
  if (danhMuc !== undefined) {
    const parsed = DanhMucSchema.safeParse(danhMuc);
    if (!parsed.success) {
      throw new Error(`${nhan("danh_muc")} (danh_muc) không hợp lệ`);
    }
    thayDoi.danh_muc = parsed.data;
  }

  for (const truong of TRUONG_MANG) {
    const val = layKhoa(tho, truong);
    if (val === undefined) continue;
    thayDoi[truong] = lamSachMangChuoi(truong, val);
  }

  const anh = layKhoa(tho, "anh");
  if (anh !== undefined) thayDoi.anh = lamSachAnh(anh);

  const giaGoc = layKhoa(tho, "gia_goc");
  if (giaGoc !== undefined) {
    thayDoi.gia_goc = giaGoc === null ? null : lamSachGia("gia_goc", giaGoc);
  }
  const giaBan = layKhoa(tho, "gia_ban");
  if (giaBan !== undefined) thayDoi.gia_ban = lamSachGia("gia_ban", giaBan);

  const hienThi = layKhoa(tho, "hien_thi");
  if (hienThi !== undefined) {
    if (typeof hienThi !== "boolean") {
      throw new Error(`Trường "${nhan("hien_thi")}" phải là bật hoặc tắt`);
    }
    thayDoi.hien_thi = hienThi;
  }

  const ton = layKhoa(tho, "ton");
  const conHang = layKhoa(tho, "con_hang");
  if (ton !== undefined || conHang !== undefined) {
    if (vaiTro !== "quan_tri") {
      throw new Error(
        "Vai trò kho không có quyền sửa tồn kho và trạng thái còn hàng",
      );
    }
    if (ton !== undefined) {
      if (
        ton !== null &&
        (typeof ton !== "number" ||
          !Number.isInteger(ton) ||
          ton < 0 ||
          ton > GIOI_HAN_TON_SAN_PHAM)
      ) {
        throw new Error(
          `Số lượng tồn phải là số nguyên từ 0 đến ${GIOI_HAN_TON_SAN_PHAM.toLocaleString("vi-VN")}`,
        );
      }
      thayDoi.ton = ton as number | null;
    }
    if (conHang !== undefined) {
      const parsed = ConHangSchema.safeParse(conHang);
      if (!parsed.success) {
        throw new Error("Trạng thái còn hàng không hợp lệ");
      }
      thayDoi.con_hang = parsed.data;
    }
  }

  const daXem = layKhoa(tho, "da_xem");
  if (daXem !== undefined) {
    // Danh sách rỗng không đổi gì nên không tính là một thay đổi
    const ds = lamSachDaXem(daXem);
    if (ds.length > 0) thayDoi.da_xem = ds;
  }

  if (Object.keys(thayDoi).length === 0) {
    throw new Error("Không có thay đổi hợp lệ nào để lưu");
  }

  return { id, thayDoi };
}
