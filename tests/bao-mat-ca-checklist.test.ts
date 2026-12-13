/**
 * Bảo mật 13/12 · app Ca: giá trị checklist nhân viên gõ không thành link / URL ký. Kiểm theo kiểu
 * mục lúc nhập; màn xem chỉ tạo link cho mục kiểu ảnh đúng mẫu (kho tạm).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as A from "@/app/nhan-vien/ca/actions";
import * as LS from "@/app/nhan-vien/ca/lich-su/actions";
import { laLinkAnhAnToan } from "@/lib/ca/anh";
import {
  GHI_CHU_CHECKLIST_TOI_DA,
  SO_CHECKLIST_TOI_DA,
  docChecklistTheoMuc,
  giaTriHopKieu,
} from "@/lib/ca/checklist";
import { datLaiKhoCaTam, layKhoCa, type KhoCa } from "@/lib/ca/kho-ca";
import { dongChecklistXem, linkAnh } from "@/lib/ca/quan-ly/chi-tiet";
import { datLaiQuanLyTam } from "@/lib/ca/quan-ly/kho";
import type { CaMucChecklist, KieuMucChecklist } from "@/lib/ca/types";

const NV_A = "thu:nhan_vien"; // dev-nv
const QT = "thu:quan_tri"; // dev
const BAT_DAU = new Date("2026-12-11T02:00:00.000Z"); // 09:00 giờ VN
const ANH_DRIVE = "drive:1AbC_dEf-9xyz";
const ANH_BUCKET = "2026-12-01/hang-loi/11111111-1111-1111-1111-111111111111.jpg";
const LINK_DOC = "https://evil.example/trang-gia-mao";

function chacChan<T>(kq: A.KetQuaCa<T>): T {
  if (!kq.ok) throw new Error(`Mong ok, nhận ${kq.ma}: ${kq.loi}`);
  return kq.data;
}

const muc = (id: number, kieu: KieuMucChecklist): Pick<CaMucChecklist, "id" | "kieu" | "noi_dung"> => ({
  id,
  kieu,
  noi_dung: `Mục ${id}`,
});
const MUC = [muc(1, "tich"), muc(2, "so"), muc(3, "anh"), muc(4, "ghi_chu")];

/** Kho giả chỉ có `urlAnh`, để đếm số lần ký URL. */
function khoGia() {
  const urlAnh = vi.fn(async (duongDan: string) => `https://kho.example/ky/${duongDan}`);
  return { kho: { urlAnh } as unknown as KhoCa, urlAnh };
}

beforeEach(() => {
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(BAT_DAU);
  datLaiKhoCaTam();
  datLaiQuanLyTam();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("giaTriHopKieu / docChecklistTheoMuc (hàm thuần)", () => {
  it("mỗi kiểu mục chỉ nhận đúng kiểu giá trị; null luôn được", () => {
    for (const k of ["tich", "so", "anh", "ghi_chu"] as const) expect(giaTriHopKieu(k, null)).toBe(true);
    expect(giaTriHopKieu("tich", true)).toBe(true);
    expect(giaTriHopKieu("tich", false)).toBe(true);
    expect(giaTriHopKieu("tich", LINK_DOC)).toBe(false);
    expect(giaTriHopKieu("tich", 1)).toBe(false);

    expect(giaTriHopKieu("so", 12.5)).toBe(true);
    expect(giaTriHopKieu("so", SO_CHECKLIST_TOI_DA)).toBe(true);
    expect(giaTriHopKieu("so", SO_CHECKLIST_TOI_DA + 1)).toBe(false);
    expect(giaTriHopKieu("so", Number.NaN)).toBe(false);
    expect(giaTriHopKieu("so", Number.POSITIVE_INFINITY)).toBe(false);
    expect(giaTriHopKieu("so", "5")).toBe(false);

    expect(giaTriHopKieu("anh", true)).toBe(true);
    expect(giaTriHopKieu("anh", ANH_DRIVE)).toBe(true);
    expect(giaTriHopKieu("anh", LINK_DOC)).toBe(false);
    expect(giaTriHopKieu("anh", "javascript:alert(1)")).toBe(false);
    expect(giaTriHopKieu("anh", ANH_BUCKET)).toBe(false); // ảnh mới chỉ là ảnh Drive
    expect(giaTriHopKieu("anh", "khac/duong-dan.jpg")).toBe(false);

    expect(giaTriHopKieu("ghi_chu", "Hết túi giấy")).toBe(true);
    expect(giaTriHopKieu("ghi_chu", "")).toBe(true);
    expect(giaTriHopKieu("ghi_chu", "x".repeat(GHI_CHU_CHECKLIST_TOI_DA))).toBe(true);
    expect(giaTriHopKieu("ghi_chu", "x".repeat(GHI_CHU_CHECKLIST_TOI_DA + 1))).toBe(false);
    expect(giaTriHopKieu("ghi_chu", true)).toBe(false);
    expect(giaTriHopKieu("ghi_chu", { a: 1 })).toBe(false);
  });

  it("checklist hợp lệ của giao diện đi qua nguyên vẹn", () => {
    const vao = { "1": true, "2": 3, "3": ANH_DRIVE, "4": "ghi chú" };
    expect(docChecklistTheoMuc(vao, MUC)).toEqual({ ok: true, giaTri: vao });
    expect(docChecklistTheoMuc({}, MUC)).toEqual({ ok: true, giaTri: {} });
    expect(docChecklistTheoMuc({ "1": false, "3": true, "4": null }, MUC).ok).toBe(true);
  });

  it("link / đường dẫn tự gõ vào mục tích, mục ảnh bị từ chối", () => {
    for (const xau of [LINK_DOC, "javascript:alert(1)", "../../bi-mat.pdf", ANH_BUCKET]) {
      expect(docChecklistTheoMuc({ "1": xau }, MUC)).toEqual({ ok: false, loi: "Checklist không hợp lệ" });
      expect(docChecklistTheoMuc({ "3": xau }, MUC)).toEqual({ ok: false, loi: "Checklist không hợp lệ" });
    }
    expect(docChecklistTheoMuc({ "2": "9" }, MUC).ok).toBe(false);
    expect(docChecklistTheoMuc({ "4": "x".repeat(2001) }, MUC)).toEqual({
      ok: false,
      loi: "Ghi chú checklist quá dài",
    });
  });

  it("dạng sai: không phải đối tượng, khoá lạ, quá nhiều mục, giá trị là đối tượng", () => {
    for (const x of [null, [], "a", 1]) expect(docChecklistTheoMuc(x, MUC).ok).toBe(false);
    expect(docChecklistTheoMuc({ abc: true }, MUC).ok).toBe(false);
    expect(docChecklistTheoMuc({ __proto__x: true }, MUC).ok).toBe(false);
    expect(docChecklistTheoMuc({ "1": { a: 1 } }, MUC).ok).toBe(false);
    expect(docChecklistTheoMuc({ "99": [1] }, MUC).ok).toBe(false);
    const nhieu: Record<string, boolean> = {};
    for (let i = 1; i <= 201; i++) nhieu[String(i)] = true;
    expect(docChecklistTheoMuc(nhieu, MUC)).toEqual({ ok: false, loi: "Checklist quá dài" });
  });

  it("giá trị đã lưu sẵn (dữ liệu cũ) giữ nguyên được, nhưng không đổi sang giá trị sai kiểu khác", () => {
    const cu = { "1": "đã làm (dữ liệu cũ)", "3": ANH_BUCKET };
    expect(docChecklistTheoMuc({ ...cu, "4": "mới" }, MUC, cu)).toEqual({
      ok: true,
      giaTri: { ...cu, "4": "mới" },
    });
    expect(docChecklistTheoMuc({ "1": LINK_DOC }, MUC, cu).ok).toBe(false);
    expect(docChecklistTheoMuc({ "3": LINK_DOC }, MUC, cu).ok).toBe(false);
  });

  it("mục đã ẩn (không còn trong danh sách): luật cũ, chữ tối đa 2000 ký tự", () => {
    expect(docChecklistTheoMuc({ "77": "ghi chú cũ", "78": true, "79": 4, "80": null }, MUC).ok).toBe(true);
    expect(docChecklistTheoMuc({ "77": "x".repeat(2001) }, MUC).ok).toBe(false);
  });
});

describe("linkAnh / dongChecklistXem (màn xem phiếu)", () => {
  it("linkAnh: chỉ ảnh Drive hoặc đúng mẫu đường dẫn bucket cũ; không trả nguyên link http(s)", async () => {
    const { kho, urlAnh } = khoGia();
    expect(await linkAnh(kho, ANH_DRIVE)).toBe("https://drive.google.com/file/d/1AbC_dEf-9xyz/view");
    expect(await linkAnh(kho, LINK_DOC)).toBeNull();
    expect(await linkAnh(kho, "http://evil.example/x")).toBeNull();
    expect(await linkAnh(kho, "javascript:alert(1)")).toBeNull();
    expect(await linkAnh(kho, "../../khac/bi-mat.pdf")).toBeNull();
    expect(await linkAnh(kho, "2026-12-01/quay/11111111-1111-1111-1111-111111111111.jpg")).toBeNull();
    expect(await linkAnh(kho, "")).toBeNull();
    expect(await linkAnh(kho, 5)).toBeNull();
    expect(urlAnh).not.toHaveBeenCalled();

    expect(await linkAnh(kho, ANH_BUCKET)).toBe(`https://kho.example/ky/${ANH_BUCKET}`);
    expect(urlAnh).toHaveBeenCalledTimes(1);
    expect(urlAnh).toHaveBeenCalledWith(ANH_BUCKET, 600);
  });

  it("chỉ mục kiểu ảnh có link; mục tích / số / ghi chú / mục lạ luôn là chữ, không ký URL", async () => {
    const { kho, urlAnh } = khoGia();
    expect(await dongChecklistXem(kho, muc(3, "anh"), "3", ANH_DRIVE)).toEqual({
      id: "3",
      noiDung: "Mục 3",
      giaTri: "Ảnh",
      link: "https://drive.google.com/file/d/1AbC_dEf-9xyz/view",
    });
    expect((await dongChecklistXem(kho, muc(3, "anh"), "3", ANH_BUCKET)).link).toBe(
      `https://kho.example/ky/${ANH_BUCKET}`,
    );
    urlAnh.mockClear();
    // Mục ảnh nhưng giá trị là link tự gõ: không có link, hiện dạng chữ
    expect(await dongChecklistXem(kho, muc(3, "anh"), "3", LINK_DOC)).toMatchObject({
      giaTri: LINK_DOC,
      link: null,
    });
    for (const kieu of ["tich", "so", "ghi_chu"] as const) {
      for (const v of [LINK_DOC, ANH_DRIVE, ANH_BUCKET]) {
        expect((await dongChecklistXem(kho, muc(1, kieu), "1", v)).link).toBeNull();
      }
    }
    // Mục không còn trong cài đặt
    expect(await dongChecklistXem(kho, null, "55", ANH_DRIVE)).toEqual({
      id: "55",
      noiDung: "Mục #55",
      giaTri: "Ảnh",
      link: null,
    });
    expect((await dongChecklistXem(kho, null, "55", ANH_BUCKET)).link).toBeNull();
    expect(await dongChecklistXem(kho, muc(1, "tich"), "1", true)).toMatchObject({ giaTri: "Đã làm", link: null });
    expect(urlAnh).not.toHaveBeenCalled();
  });

  it("laLinkAnhAnToan: chỉ http(s)", () => {
    expect(laLinkAnhAnToan("https://drive.google.com/file/d/abc/view")).toBe(true);
    expect(laLinkAnhAnToan("http://127.0.0.1:54321/storage/v1/object/sign/ca-anh/x.jpg?token=1")).toBe(true);
    for (const x of ["javascript:alert(1)", "data:text/html,x", "//evil.example", "/tuong-doi", "", null, undefined, 1])
      expect(laLinkAnhAnToan(x)).toBe(false);
  });
});

describe("Server Action: checklist kiểm theo kiểu mục, màn Lịch sử không có link lạ", () => {
  it("lưu nháp: link tự gõ vào mục tích / mục ảnh bị từ chối, phiếu không đổi; ảnh Drive vẫn lưu được", async () => {
    const dsMuc = chacChan(await A.actionMucChecklist(NV_A, "mo_ca"));
    const tich = dsMuc.find((m) => m.kieu === "tich")!;
    const anh = dsMuc.find((m) => m.kieu === "anh")!;
    const p = chacChan(await A.actionTaoPhieu(NV_A, { loai: "mo_ca" }));

    for (const sai of [{ [tich.id]: LINK_DOC }, { [anh.id]: LINK_DOC }, { [anh.id]: ANH_BUCKET }]) {
      expect(await A.actionLuuNhapPhieu(NV_A, p.id, { checklist: sai })).toMatchObject({
        ok: false,
        ma: "khong_hop_le",
      });
    }
    expect(await A.actionTaoPhieu(NV_A, { loai: "mo_ca", checklist: { [tich.id]: LINK_DOC } })).toMatchObject({
      ok: false,
      ma: "khong_hop_le",
    });
    expect((await layKhoCa().layPhieu(p.id))?.checklist).toEqual({});

    const dung = { [tich.id]: true, [anh.id]: ANH_DRIVE };
    expect(chacChan(await A.actionLuuNhapPhieu(NV_A, p.id, { checklist: dung })).checklist).toEqual(dung);
    // Tự lưu nháp gửi lại nguyên checklist: vẫn được
    chacChan(await A.actionLuuNhapPhieu(NV_A, p.id, { checklist: dung, ghi_chu: "ok" }));
    // Quản trị sửa phiếu cũng theo luật kiểu mục
    expect(await A.actionQuanTriSuaPhieu(QT, p.id, { checklist: { [tich.id]: LINK_DOC } })).toMatchObject({
      ok: false,
      ma: "khong_hop_le",
    });
  });

  it("phiếu cũ có sẵn link ở checklist: màn xem không tạo thẻ link từ chữ nhân viên gõ", async () => {
    const dsMuc = chacChan(await A.actionMucChecklist(NV_A, "mo_ca"));
    const tich = dsMuc.find((m) => m.kieu === "tich")!;
    const anh = dsMuc.find((m) => m.kieu === "anh")!;
    const kho = layKhoCa();
    // Ghi thẳng vào kho như dữ liệu đã lọt vào trước khi vá
    const p = await kho.taoPhieu({
      ngay: "2026-12-11",
      loai: "mo_ca",
      nguoi_lap: "dev-nv",
      checklist: { [tich.id]: LINK_DOC, [anh.id]: "khac/bi-mat.pdf", "999": "https://evil.example/2" },
      vat_tu: {},
      ghi_chu: null,
      thay_cho: null,
    });
    const ct = chacChan(await LS.actionChiTietPhieu(NV_A, p.id));
    expect(ct.checklist.every((c) => c.link === null)).toBe(true);
    expect(ct.checklist.find((c) => c.id === String(tich.id))?.giaTri).toBe(LINK_DOC);

    await kho.capNhatPhieu(p.id, { checklist: { [anh.id]: ANH_DRIVE } });
    const ct2 = chacChan(await LS.actionChiTietPhieu(NV_A, p.id));
    expect(ct2.checklist.find((c) => c.id === String(anh.id))?.link).toBe(
      "https://drive.google.com/file/d/1AbC_dEf-9xyz/view",
    );
  });
});
