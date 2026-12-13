import { cookies } from "next/headers";
import { choPhepKhoTam, layAdmin } from "@/lib/supabase/admin";
import {
  SO_TAY_KHUNG_MAC_DINH,
  type CaSoTay,
  type CaThongBao,
  type CaThongBaoDaDoc,
  type LoaiThongBao,
  type NhanThongBao,
} from "@/lib/ca/thong-bao-so-tay";

interface KhoTamTbSt {
  thongBao: CaThongBao[];
  daDoc: CaThongBaoDaDoc[];
  soTay: CaSoTay[];
  nextTbId: number;
  nextStId: number;
}

const g = globalThis as unknown as {
  __viveKhoTbSt?: Map<string, KhoTamTbSt>;
};

async function tenKhoangTam(): Promise<string> {
  try {
    const c = await cookies();
    // Cùng luật `docDev` (actions.ts): tên khoang chỉ gồm chữ, số, _ , - (tối đa 80 ký tự)
    const ten = c.get("vive_ca_dev_khoang")?.value;
    return ten && /^[A-Za-z0-9_,-]{1,80}$/.test(ten) ? ten : "mac_dinh";
  } catch {
    return "mac_dinh";
  }
}

/**
 * Bảo mật 13/12: ghi vào kho tạm chỉ khi được phép (máy dev/e2e). Production thiếu khoá
 * service role thì báo lỗi như `layKhoCa`, không lặng lẽ ghi vào bộ nhớ.
 */
function khoTamDuocGhi(): void {
  if (!choPhepKhoTam()) throw new Error("Chưa cấu hình SUPABASE_SERVICE_ROLE_KEY trên server");
}

async function khoTam(): Promise<KhoTamTbSt> {
  if (!g.__viveKhoTbSt) g.__viveKhoTbSt = new Map();
  const k = await tenKhoangTam();
  let v = g.__viveKhoTbSt.get(k);
  if (!v) {
    v = {
      thongBao: [],
      daDoc: [],
      soTay: SO_TAY_KHUNG_MAC_DINH.map((b) => ({ ...b })),
      nextTbId: 1,
      nextStId: SO_TAY_KHUNG_MAC_DINH.length + 1,
    };
    g.__viveKhoTbSt.set(k, v);
  }
  return v;
}

export interface DuLieuThongBao {
  danhSach: CaThongBao[];
  daDocIds: number[];
  daDocTheoBai: Record<number, number>;
  tongNhanVien: number;
}

export async function docThongBaoKho(): Promise<DuLieuThongBao> {
  const sb = layAdmin();
  if (!sb) {
    if (!choPhepKhoTam()) {
      return { danhSach: [], daDocIds: [], daDocTheoBai: {}, tongNhanVien: 0 };
    }
    const t = await khoTam();
    const daDocTheoBai: Record<number, number> = {};
    for (const d of t.daDoc) {
      daDocTheoBai[d.thong_bao_id] = (daDocTheoBai[d.thong_bao_id] ?? 0) + 1;
    }
    return {
      danhSach: t.thongBao.map((x) => ({ ...x })),
      daDocIds: [],
      daDocTheoBai,
      tongNhanVien: 4,
    };
  }

  const [{ data: tb }, { data: dd }, { data: nvs, error: loiNv }] = await Promise.all([
    sb
      .from("ca_thong_bao")
      .select("*")
      .order("ghim", { ascending: false })
      .order("dang_luc", { ascending: false }),
    sb.from("ca_thong_bao_da_doc").select("thong_bao_id,nhan_vien_id,luc"),
    sb.from("nhan_vien").select("id,ten,la_tai_khoan_thu"),
  ]);
  if (loiNv) console.error("docThongBaoKho: đọc nhan_vien lỗi", loiNv.message);

  const idThu = new Set<string>();
  const tenTheoId = new Map<string, string>();
  let tongNhanVien = 0;
  for (const nv of nvs ?? []) {
    const r = nv as { id: string; ten?: string | null; la_tai_khoan_thu?: boolean };
    if (r.ten) tenTheoId.set(r.id, r.ten);
    if (r.la_tai_khoan_thu) {
      idThu.add(r.id);
    } else {
      tongNhanVien++;
    }
  }

  const daDocTheoBai: Record<number, number> = {};
  for (const d of dd ?? []) {
    const r = d as CaThongBaoDaDoc;
    if (idThu.has(r.nhan_vien_id)) continue;
    daDocTheoBai[r.thong_bao_id] = (daDocTheoBai[r.thong_bao_id] ?? 0) + 1;
  }

  return {
    danhSach: ((tb ?? []) as CaThongBao[]).map((x) => ({
      ...x,
      dang_luc: x.dang_luc ?? x.tao_luc,
      nguoi_dang_ten: tenTheoId.get(x.tao_boi) ?? null,
    })),
    daDocIds: [],
    daDocTheoBai,
    tongNhanVien,
  };
}

export async function docDaDocCuaNguoi(nhanVienId: string): Promise<number[]> {
  const sb = layAdmin();
  if (!sb) {
    if (!choPhepKhoTam()) return [];
    const t = await khoTam();
    return t.daDoc
      .filter((d) => d.nhan_vien_id === nhanVienId)
      .map((d) => d.thong_bao_id);
  }
  const { data } = await sb
    .from("ca_thong_bao_da_doc")
    .select("thong_bao_id")
    .eq("nhan_vien_id", nhanVienId);
  return (data ?? []).map((r) => (r as { thong_bao_id: number }).thong_bao_id);
}

export async function danhDauDaDocKho(
  thongBaoId: number,
  nhanVienId: string,
): Promise<void> {
  const sb = layAdmin();
  if (!sb) {
    if (!choPhepKhoTam()) return;
    const t = await khoTam();
    if (
      !t.daDoc.some(
        (d) => d.thong_bao_id === thongBaoId && d.nhan_vien_id === nhanVienId,
      )
    ) {
      t.daDoc.push({
        thong_bao_id: thongBaoId,
        nhan_vien_id: nhanVienId,
        luc: new Date().toISOString(),
      });
    }
    return;
  }
  await sb.from("ca_thong_bao_da_doc").upsert(
    {
      thong_bao_id: thongBaoId,
      nhan_vien_id: nhanVienId,
      luc: new Date().toISOString(),
    },
    { onConflict: "thong_bao_id,nhan_vien_id" },
  );
}

export async function luuThongBaoKho(input: {
  id?: number;
  tieu_de: string;
  noi_dung: string;
  loai: LoaiThongBao;
  ghim: boolean;
  hien_tu: string | null;
  hien_den: string | null;
  dang_dung: boolean;
  /** ISO; trống thì giữ nguyên (sửa) hoặc đăng ngay (mới). */
  dang_luc?: string | null;
  /** undefined: giữ nguyên (sửa) / không nhãn (mới). */
  nhan?: NhanThongBao | null;
  nguoi_id: string;
}): Promise<CaThongBao> {
  const sb = layAdmin();
  const now = new Date().toISOString();
  if (!sb) {
    khoTamDuocGhi();
    const t = await khoTam();
    if (input.id) {
      const idx = t.thongBao.findIndex((x) => x.id === input.id);
      if (idx < 0) throw new Error("Không tìm thấy thông báo.");
      const moi: CaThongBao = {
        ...t.thongBao[idx],
        tieu_de: input.tieu_de,
        noi_dung: input.noi_dung,
        loai: input.loai,
        ghim: input.ghim,
        hien_tu: input.hien_tu,
        hien_den: input.hien_den,
        dang_dung: input.dang_dung,
        dang_luc: input.dang_luc ?? t.thongBao[idx].dang_luc,
        nhan: input.nhan === undefined ? (t.thongBao[idx].nhan ?? null) : input.nhan,
        cap_nhat_luc: now,
      };
      t.thongBao[idx] = moi;
      return { ...moi };
    }
    const moi: CaThongBao = {
      id: t.nextTbId++,
      tieu_de: input.tieu_de,
      noi_dung: input.noi_dung,
      loai: input.loai,
      ghim: input.ghim,
      hien_tu: input.hien_tu,
      hien_den: input.hien_den,
      dang_dung: input.dang_dung,
      tao_boi: input.nguoi_id,
      tao_luc: now,
      cap_nhat_luc: now,
      dang_luc: input.dang_luc ?? now,
      nhan: input.nhan ?? null,
    };
    t.thongBao.unshift(moi);
    return { ...moi };
  }

  if (input.id) {
    const { data, error } = await sb
      .from("ca_thong_bao")
      .update({
        tieu_de: input.tieu_de,
        noi_dung: input.noi_dung,
        loai: input.loai,
        ghim: input.ghim,
        hien_tu: input.hien_tu,
        hien_den: input.hien_den,
        dang_dung: input.dang_dung,
        ...(input.dang_luc ? { dang_luc: input.dang_luc } : {}),
        ...(input.nhan !== undefined ? { nhan: input.nhan } : {}),
        cap_nhat_luc: now,
      })
      .eq("id", input.id)
      .select("*")
      .single();
    if (error || !data) throw new Error(error?.message ?? "Lỗi cập nhật thông báo.");
    return data as CaThongBao;
  }

  const { data, error } = await sb
    .from("ca_thong_bao")
    .insert({
      tieu_de: input.tieu_de,
      noi_dung: input.noi_dung,
      loai: input.loai,
      ghim: input.ghim,
      hien_tu: input.hien_tu,
      hien_den: input.hien_den,
      dang_dung: input.dang_dung,
      dang_luc: input.dang_luc ?? now,
      nhan: input.nhan ?? null,
      tao_boi: input.nguoi_id,
    })
    .select("*")
    .single();
  if (error || !data) throw new Error(error?.message ?? "Lỗi tạo thông báo.");
  return data as CaThongBao;
}

/** Đổi nhanh ghim / ẩn-hiện / nhãn của một thông báo (chỉ các trường được gửi). */
export async function capNhatNhanhThongBaoKho(
  id: number,
  patch: { ghim?: boolean; dang_dung?: boolean; nhan?: NhanThongBao | null },
): Promise<CaThongBao> {
  const sb = layAdmin();
  const now = new Date().toISOString();
  const doi: Partial<CaThongBao> = {};
  if (patch.ghim !== undefined) doi.ghim = patch.ghim;
  if (patch.dang_dung !== undefined) doi.dang_dung = patch.dang_dung;
  if (patch.nhan !== undefined) doi.nhan = patch.nhan;
  if (!sb) {
    const t = await khoTam();
    const idx = t.thongBao.findIndex((x) => x.id === id);
    if (idx < 0) throw new Error("Không tìm thấy thông báo.");
    t.thongBao[idx] = { ...t.thongBao[idx], ...doi, cap_nhat_luc: now };
    return { ...t.thongBao[idx] };
  }
  const { data, error } = await sb
    .from("ca_thong_bao")
    .update({ ...doi, cap_nhat_luc: now })
    .eq("id", id)
    .select("*")
    .single();
  if (error || !data) throw new Error(error?.message ?? "Lỗi cập nhật thông báo.");
  return data as CaThongBao;
}

export async function docSoTayKho(): Promise<CaSoTay[]> {
  const sb = layAdmin();
  if (!sb) {
    if (!choPhepKhoTam()) return [];
    const t = await khoTam();
    return t.soTay.map((x) => ({ ...x }));
  }
  const { data } = await sb
    .from("ca_so_tay")
    .select("*")
    .order("thu_tu", { ascending: true })
    .order("id", { ascending: true });
  return (data ?? []) as CaSoTay[];
}

export async function luuSoTayKho(input: {
  id?: number;
  nhom: string;
  tieu_de: string;
  noi_dung: string;
  thu_tu?: number;
  dang_dung: boolean;
  nguoi_id: string;
}): Promise<CaSoTay> {
  const sb = layAdmin();
  const now = new Date().toISOString();
  if (!sb) {
    khoTamDuocGhi();
    const t = await khoTam();
    if (input.id) {
      const idx = t.soTay.findIndex((x) => x.id === input.id);
      if (idx < 0) throw new Error("Không tìm thấy mục sổ tay.");
      const moi: CaSoTay = {
        ...t.soTay[idx],
        nhom: input.nhom,
        tieu_de: input.tieu_de,
        noi_dung: input.noi_dung,
        thu_tu: input.thu_tu ?? t.soTay[idx].thu_tu,
        dang_dung: input.dang_dung,
        cap_nhat_boi: input.nguoi_id,
        cap_nhat_luc: now,
      };
      t.soTay[idx] = moi;
      return { ...moi };
    }
    const maxThuTu = t.soTay.reduce((m, x) => Math.max(m, x.thu_tu), 0);
    const moi: CaSoTay = {
      id: t.nextStId++,
      nhom: input.nhom,
      tieu_de: input.tieu_de,
      noi_dung: input.noi_dung,
      thu_tu: input.thu_tu ?? maxThuTu + 1,
      dang_dung: input.dang_dung,
      cap_nhat_boi: input.nguoi_id,
      cap_nhat_luc: now,
    };
    t.soTay.push(moi);
    return { ...moi };
  }

  if (input.id) {
    const patch: Record<string, unknown> = {
      nhom: input.nhom,
      tieu_de: input.tieu_de,
      noi_dung: input.noi_dung,
      dang_dung: input.dang_dung,
      cap_nhat_boi: input.nguoi_id,
      cap_nhat_luc: now,
    };
    if (input.thu_tu !== undefined) patch.thu_tu = input.thu_tu;
    const { data, error } = await sb
      .from("ca_so_tay")
      .update(patch)
      .eq("id", input.id)
      .select("*")
      .single();
    if (error || !data) throw new Error(error?.message ?? "Lỗi cập nhật sổ tay.");
    return data as CaSoTay;
  }

  const { data: cu } = await sb
    .from("ca_so_tay")
    .select("thu_tu")
    .order("thu_tu", { ascending: false })
    .limit(1);
  const nextThuTu =
    input.thu_tu ?? (((cu?.[0] as { thu_tu?: number } | undefined)?.thu_tu ?? 0) + 1);

  const { data, error } = await sb
    .from("ca_so_tay")
    .insert({
      nhom: input.nhom,
      tieu_de: input.tieu_de,
      noi_dung: input.noi_dung,
      thu_tu: nextThuTu,
      dang_dung: input.dang_dung,
      cap_nhat_boi: input.nguoi_id,
      cap_nhat_luc: now,
    })
    .select("*")
    .single();
  if (error || !data) throw new Error(error?.message ?? "Lỗi thêm mục sổ tay.");
  return data as CaSoTay;
}

export async function doiThuTuSoTayKho(
  id: number,
  huong: "len" | "xuong",
  nguoiId: string,
): Promise<void> {
  const ds = (await docSoTayKho()).sort((a, b) =>
    a.thu_tu !== b.thu_tu ? a.thu_tu - b.thu_tu : a.id - b.id,
  );
  const idx = ds.findIndex((x) => x.id === id);
  if (idx < 0) return;
  const swapIdx = huong === "len" ? idx - 1 : idx + 1;
  if (swapIdx < 0 || swapIdx >= ds.length) return;
  const a = ds[idx];
  const b = ds[swapIdx];
  const thuTuA = a.thu_tu === b.thu_tu ? idx + 1 : a.thu_tu;
  const thuTuB = a.thu_tu === b.thu_tu ? swapIdx + 1 : b.thu_tu;

  await luuSoTayKho({
    id: a.id,
    nhom: a.nhom,
    tieu_de: a.tieu_de,
    noi_dung: a.noi_dung,
    thu_tu: thuTuB,
    dang_dung: a.dang_dung,
    nguoi_id: nguoiId,
  });
  await luuSoTayKho({
    id: b.id,
    nhom: b.nhom,
    tieu_de: b.tieu_de,
    noi_dung: b.noi_dung,
    thu_tu: thuTuA,
    dang_dung: b.dang_dung,
    nguoi_id: nguoiId,
  });
}
