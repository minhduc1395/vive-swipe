import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { xacThucKhoHoacQuanTri } from "@/lib/nhan-vien/xac-thuc-server";
import { taoLoXemTruocExcelServer } from "@/lib/admin/kho-quan-tri";
import { GIOI_HAN_BYTE_EXCEL, LoiNhapExcel } from "@/lib/admin/excel-san-pham";

export const runtime = "nodejs";

/** Phần dư cho khung multipart (ranh giới, tên trường, tên file) ngoài nội dung file. */
const BYTE_DU_MULTIPART = 64 * 1024;
const GIOI_HAN_BYTE_YEU_CAU = GIOI_HAN_BYTE_EXCEL + BYTE_DU_MULTIPART;
const GIOI_HAN_KY_TU_TEN_FILE = 200;

function tachBearerToken(header: string | null): string | null {
  if (!header) return null;
  const trimmed = header.trim();
  if (trimmed.toLowerCase().startsWith("bearer ")) {
    return trimmed.slice(7).trim() || null;
  }
  return trimmed || null;
}

function traLoi(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

export async function POST(request: Request) {
  // 1) Xác thực TRƯỚC khi đọc thân yêu cầu; token chỉ nhận từ header Authorization (không nhận từ trường form)
  const token = tachBearerToken(request.headers.get("authorization"));
  let nv;
  try {
    nv = await xacThucKhoHoacQuanTri(token);
  } catch (err) {
    console.warn(
      "[nhap-excel] Từ chối tải lên:",
      err instanceof Error ? err.message : err,
    );
    return traLoi(
      "Bạn không có quyền nhập file Excel. Vui lòng đăng nhập lại bằng tài khoản kho hoặc quản trị.",
      token ? 403 : 401,
    );
  }

  // 2) Chặn thân yêu cầu quá lớn dựa trên Content-Length, trước khi nạp vào bộ nhớ.
  // Thiếu Content-Length (proxy gửi dạng chunked) thì vẫn cho qua: người gọi đã xác thực là kho /
  // quản trị, và dung lượng file được kiểm lại ở dưới.
  const doDaiKhaiBao = (request.headers.get("content-length") ?? "").trim();
  if (doDaiKhaiBao && (!/^\d{1,15}$/.test(doDaiKhaiBao) || Number(doDaiKhaiBao) > GIOI_HAN_BYTE_YEU_CAU)) {
    return traLoi("Dung lượng file vượt quá giới hạn 5 MB.", 413);
  }

  try {
    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return traLoi(
        "Không đọc được dữ liệu tải lên. Vui lòng chọn lại file và thử lại.",
        400,
      );
    }

    const file = formData.get("file");
    if (!(file instanceof File)) {
      return traLoi("Vui lòng chọn một file .xlsx hoặc .csv để tải lên.", 400);
    }

    if (file.size === 0) {
      return traLoi("File tải lên bị rỗng.", 400);
    }

    if (file.size > GIOI_HAN_BYTE_EXCEL) {
      return traLoi(
        `Dung lượng file vượt quá giới hạn 5 MB (${(
          file.size /
          (1024 * 1024)
        ).toFixed(2)} MB).`,
        413,
      );
    }

    if (file.name.length > GIOI_HAN_KY_TU_TEN_FILE) {
      return traLoi(
        `Tên file quá dài (tối đa ${GIOI_HAN_KY_TU_TEN_FILE} ký tự). Vui lòng đổi tên file rồi tải lên lại.`,
        400,
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const vaiTro: "kho" | "quan_tri" =
      nv.vaiTro === "quan_tri" ? "quan_tri" : "kho";

    const lo = await taoLoXemTruocExcelServer({
      tenFile: file.name,
      buffer,
      boi: nv.ten,
      vaiTro,
    });

    revalidatePath("/quan-tri/san-pham/nhap");
    return NextResponse.json({ lo });
  } catch (err) {
    // Lỗi do nội dung file (thông báo viết sẵn cho người dùng): hiện nguyên văn
    if (err instanceof LoiNhapExcel) {
      return traLoi(err.message, 400);
    }
    // Lỗi khác (cơ sở dữ liệu, kho lưu file...): ghi log đầy đủ, không trả chi tiết cho trình duyệt
    console.error("[nhap-excel] Lỗi xử lý file tải lên:", err);
    return traLoi(
      "Máy chủ gặp lỗi khi xử lý file Excel. Vui lòng thử lại sau ít phút.",
      500,
    );
  }
}
