"use server";

import { revalidatePath } from "next/cache";
import { xacThucKhoHoacQuanTri } from "@/lib/nhan-vien/xac-thuc-server";
import {
  layDanhSachSanPhamKhoServer,
  layLichSuSanPhamServer,
  suaSanPhamKhoServer,
} from "@/lib/admin/kho-quan-tri";
import {
  kiemTraMaSanPham,
  lamSachDaXem,
  lamSachThayDoi,
} from "@/lib/admin/lam-sach-thay-doi";
import type {
  LichSuSanPhamItem,
  SanPhamKho,
  ThayDoiSanPhamInput,
} from "@/lib/admin/san-pham-kho";

export async function actionTaiSanPhamKho(token: string | null): Promise<{
  sanPham: SanPhamKho[];
  lichSu: LichSuSanPhamItem[];
  cheDoDatabase: "supabase" | "dev_memory";
}> {
  await xacThucKhoHoacQuanTri(token);
  return layDanhSachSanPhamKhoServer();
}

export async function actionSuaSanPhamKho(
  token: string | null,
  input: {
    id: string;
    thayDoi: ThayDoiSanPhamInput;
  },
): Promise<{
  sanPham: SanPhamKho;
  lichSu: LichSuSanPhamItem[];
}> {
  const nv = await xacThucKhoHoacQuanTri(token);
  const vaiTro: "kho" | "quan_tri" =
    nv.vaiTro === "quan_tri" ? "quan_tri" : "kho";

  // Kiểu TypeScript không được kiểm lúc chạy: kiểm lại toàn bộ dữ liệu trình duyệt gửi lên
  const { id, thayDoi } = lamSachThayDoi(input, vaiTro);

  const kq = await suaSanPhamKhoServer({
    id,
    thayDoi,
    nguon: "nguoi",
    boi: nv.ten,
    vaiTro,
  });

  revalidatePath("/quan-tri/san-pham");
  revalidatePath("/danh-muc");
  revalidatePath("/quet");
  return kq;
}

export async function actionDanhDauDaXemAi(
  token: string | null,
  input: {
    id: string;
    cacTruong: string[];
  },
): Promise<{
  sanPham: SanPhamKho;
  lichSu: LichSuSanPhamItem[];
}> {
  const nv = await xacThucKhoHoacQuanTri(token);
  // Dữ liệu từ trình duyệt: đọc như `unknown` rồi kiểm lại mã và danh sách trường
  const tho = (input ?? {}) as { id?: unknown; cacTruong?: unknown };
  if (!Array.isArray(tho.cacTruong) || tho.cacTruong.length === 0) {
    throw new Error("Không có trường nào được chọn để đánh dấu đã xem");
  }
  const id = kiemTraMaSanPham(tho.id);
  const cacTruong = lamSachDaXem(tho.cacTruong);
  const vaiTro: "kho" | "quan_tri" =
    nv.vaiTro === "quan_tri" ? "quan_tri" : "kho";

  const kq = await suaSanPhamKhoServer({
    id,
    thayDoi: { da_xem: cacTruong },
    nguon: "nguoi",
    boi: nv.ten,
    vaiTro,
  });

  revalidatePath("/quan-tri/san-pham");
  return kq;
}

export async function actionLayLichSuSanPham(
  token: string | null,
  sanPhamId: string,
): Promise<LichSuSanPhamItem[]> {
  await xacThucKhoHoacQuanTri(token);
  return layLichSuSanPhamServer(kiemTraMaSanPham(sanPhamId));
}
