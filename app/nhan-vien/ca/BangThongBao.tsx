"use client";

import { useCallback, useEffect, useState } from "react";
import { layTokenNhanVien } from "@/lib/nhan-vien/auth";
import {
  LOAI_THONG_BAO,
  NHAN_LOAI_THONG_BAO,
  NHAN_THONG_BAO,
  daToiGioDang,
  nhanDangHien,
  hienThiGioDang,
  sangONhapGioVN,
  tomTatMarkdown,
  tuONhapGioVN,
  type CaThongBao,
  type LoaiThongBao,
  type NhanThongBao,
} from "@/lib/ca/thong-bao-so-tay";
import {
  actionDanhDauDaDoc,
  actionDanhSachThongBao,
  actionDoiNhanhThongBao,
  actionLuuThongBao,
  type DuLieuBangThongBao,
} from "./actions-thong-bao";
import { MarkdownAnToan } from "./MarkdownAnToan";
import { SoanMarkdown } from "./SoanMarkdown";

const MAU_NHAN: Record<NhanThongBao, string> = {
  moi: "bg-[#e8f5e9] text-[#1b5e20] border border-[#a5d6a7]",
  quan_trong: "bg-[#c62828] text-trang border border-[#c62828]",
};

const MAU_LOAI: Record<LoaiThongBao, string> = {
  su_kien: "bg-hong/60 text-den border border-moc",
  khuyen_mai: "bg-vang-nhat text-den border border-soi",
  chung: "bg-kem text-den border border-vien",
};

interface FormState {
  id?: number;
  tieu_de: string;
  noi_dung: string;
  loai: LoaiThongBao;
  ghim: boolean;
  /** Giữ nguyên giá trị cũ (form không còn ô này, dùng Đăng lúc thay). */
  hien_tu: string;
  hien_den: string;
  /** "YYYY-MM-DDTHH:mm" giờ Việt Nam; trống = đăng ngay. */
  dang_luc: string;
  /** "" = không nhãn. */
  nhan: NhanThongBao | "";
  dang_dung: boolean;
}

const FORM_RONG: FormState = {
  tieu_de: "",
  noi_dung: "",
  loai: "chung",
  ghim: false,
  hien_tu: "",
  hien_den: "",
  dang_luc: "",
  nhan: "moi",
  dang_dung: true,
};

const CHU_THICH_MARKDOWN =
  "Chọn chữ rồi bấm nút để định dạng (đậm, nghiêng, gạch chân, màu, lùi vào…). Xem trước ngay bên dưới, đúng như nhân viên thấy.";

export function BangThongBao({
  laQuanTri,
  onCapNhatChuaDoc,
}: {
  laQuanTri: boolean;
  onCapNhatChuaDoc?: (so: number) => void;
}) {
  const [duLieu, setDuLieu] = useState<DuLieuBangThongBao | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  const [moId, setMoId] = useState<number | null>(null);
  const [form, setForm] = useState<FormState | null>(null);
  const [dangLuu, setDangLuu] = useState(false);

  const tai = useCallback(async () => {
    const kq = await actionDanhSachThongBao(await layTokenNhanVien());
    if (!kq.ok) {
      setLoi(kq.loi);
      return;
    }
    setLoi(null);
    setDuLieu(kq.data);
    onCapNhatChuaDoc?.(kq.data.chuaDoc);
  }, [onCapNhatChuaDoc]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void tai();
  }, [tai]);

  // Bài hẹn giờ hoặc bài mới đăng (từ SQL/agent) tự hiện mà không cần tải lại trang
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") void tai();
    }, 60_000);
    return () => window.clearInterval(id);
  }, [tai]);

  const moBai = async (tb: CaThongBao) => {
    setMoId((cu) => (cu === tb.id ? null : tb.id));
    if (duLieu && !duLieu.daDocIds.includes(tb.id)) {
      const kq = await actionDanhDauDaDoc(await layTokenNhanVien(), tb.id);
      if (kq.ok) {
        await tai();
      }
    }
  };

  const guiForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form || dangLuu) return;
    setDangLuu(true);
    setLoi(null);
    const kq = await actionLuuThongBao(await layTokenNhanVien(), {
      id: form.id,
      tieu_de: form.tieu_de,
      noi_dung: form.noi_dung,
      loai: form.loai,
      ghim: form.ghim,
      hien_tu: form.hien_tu || null,
      hien_den: form.hien_den || null,
      dang_luc: tuONhapGioVN(form.dang_luc),
      nhan: form.nhan || null,
      dang_dung: form.dang_dung,
    });
    setDangLuu(false);
    if (!kq.ok) {
      setLoi(kq.loi);
      return;
    }
    setForm(null);
    await tai();
  };

  const doiNhanh = async (
    tb: CaThongBao,
    patch: { ghim?: boolean; dang_dung?: boolean; nhan?: NhanThongBao | null },
  ) => {
    setDangLuu(true);
    setLoi(null);
    const kq = await actionDoiNhanhThongBao(await layTokenNhanVien(), tb.id, patch);
    setDangLuu(false);
    if (!kq.ok) {
      setLoi(kq.loi);
      return;
    }
    await tai();
  };

  const formJsx = form && (
        <form
          onSubmit={guiForm}
          className="rounded-[20px] bg-kem border border-vien p-4 flex flex-col gap-3"
        >
          <h2 className="m-0 text-[16px] font-bold">
            {form.id ? "Sửa thông báo" : "Đăng thông báo mới"}
          </h2>
          <label className="flex flex-col gap-1 text-[14px]">
            <span className="font-medium">Tiêu đề</span>
            <input
              type="text"
              required
              value={form.tieu_de}
              onChange={(e) => setForm({ ...form, tieu_de: e.target.value })}
              className="min-h-[44px] rounded-[12px] border border-vien bg-trang px-3 text-[15px]"
              placeholder="Ví dụ: Chương trình LOPOE cuối tuần"
            />
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1 text-[14px]">
              <span className="font-medium">Loại</span>
              <select
                value={form.loai}
                onChange={(e) =>
                  setForm({ ...form, loai: e.target.value as LoaiThongBao })
                }
                className="min-h-[44px] rounded-[12px] border border-vien bg-trang px-3 text-[15px]"
              >
                {LOAI_THONG_BAO.map((l) => (
                  <option key={l} value={l}>
                    {NHAN_LOAI_THONG_BAO[l]}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-[14px]">
              <span className="font-medium">Nhãn</span>
              <select
                value={form.nhan}
                onChange={(e) =>
                  setForm({ ...form, nhan: e.target.value as NhanThongBao | "" })
                }
                className="min-h-[44px] rounded-[12px] border border-vien bg-trang px-3 text-[15px]"
              >
                <option value="">Không nhãn</option>
                <option value="moi">Mới (hiện 3 ngày)</option>
                <option value="quan_trong">Quan trọng</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-[14px]">
              <span className="font-medium">Đăng lúc (trống = đăng ngay)</span>
              <input
                type="datetime-local"
                value={form.dang_luc}
                onChange={(e) => setForm({ ...form, dang_luc: e.target.value })}
                className="min-h-[44px] rounded-[12px] border border-vien bg-trang px-3 text-[15px]"
              />
            </label>
            <label className="flex flex-col gap-1 text-[14px]">
              <span className="font-medium">Hiện đến ngày</span>
              <input
                type="date"
                value={form.hien_den}
                onChange={(e) => setForm({ ...form, hien_den: e.target.value })}
                className="min-h-[44px] rounded-[12px] border border-vien bg-trang px-3 text-[15px]"
              />
            </label>
          </div>
          <div className="flex flex-col gap-1 text-[14px]">
            <label htmlFor="tb-noi-dung" className="font-medium">
              Nội dung
            </label>
            <p id="tb-noi-dung-goi-y" className="text-[12px] text-xam">
              {CHU_THICH_MARKDOWN}
            </p>
            <SoanMarkdown
              id="tb-noi-dung"
              moTaId="tb-noi-dung-goi-y"
              giaTri={form.noi_dung}
              onDoi={(v) => setForm({ ...form, noi_dung: v })}
            />
          </div>
          <label className="inline-flex items-center gap-2 text-[14px] min-h-[44px] cursor-pointer">
            <input
              type="checkbox"
              checked={form.ghim}
              onChange={(e) => setForm({ ...form, ghim: e.target.checked })}
              className="h-5 w-5"
            />
            <span>Ghim lên đầu bảng</span>
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={dangLuu}
              className="min-h-[44px] px-5 rounded-full bg-den text-trang text-[14px] font-semibold cursor-pointer disabled:opacity-50"
            >
              {dangLuu ? "Đang lưu…" : "Lưu thông báo"}
            </button>
            <button
              type="button"
              onClick={() => setForm(null)}
              className="min-h-[44px] px-5 rounded-full bg-trang border border-vien text-den text-[14px] font-semibold cursor-pointer"
            >
              Huỷ
            </button>
          </div>
        </form>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="m-0 text-[24px] font-bold">Bảng thông báo</h1>
          <p className="m-0 text-[14px] text-xam">
            Tin tức sự kiện, khuyến mãi và lưu ý vận hành tại quầy.
          </p>
        </div>
        {laQuanTri && !form && (
          <button
            type="button"
            onClick={() => setForm({ ...FORM_RONG })}
            className="min-h-[44px] px-5 rounded-full bg-den text-trang text-[14px] font-semibold cursor-pointer"
          >
            Đăng thông báo
          </button>
        )}
      </div>

      {loi && (
        <p role="alert" className="m-0 rounded-[14px] bg-loi-nen border border-loi-vien p-3 text-[14px] text-loi">
          {loi}
        </p>
      )}

      {form && !form.id && formJsx}

      {!duLieu ? (
        <p className="m-0 text-[14px] text-xam">Đang tải thông báo…</p>
      ) : duLieu.danhSach.length === 0 ? (
        <p className="m-0 rounded-[20px] border border-vien bg-kem p-5 text-[15px] text-xam">
          Hiện chưa có thông báo nào.
        </p>
      ) : (
        <ul className="m-0 p-0 list-none flex flex-col gap-3">
          {duLieu.danhSach.map((tb) => {
            const daDoc = duLieu.daDocIds.includes(tb.id);
            const dangMo = moId === tb.id;
            const hetHan =
              Boolean(tb.hien_den && tb.hien_den < duLieu.ngayHomNay);
            const soDaDoc = duLieu.daDocTheoBai[tb.id] ?? 0;
            const henGio = !daToiGioDang(tb, Date.parse(duLieu.bayGio));
            const tomTat = dangMo ? "" : tomTatMarkdown(tb.noi_dung);
            const nhan = nhanDangHien(tb, Date.parse(duLieu.bayGio));
            const dangSua = form?.id === tb.id;

            return (
              <li
                key={tb.id}
                className={`rounded-[20px] border p-4 flex flex-col gap-2 ${
                  !tb.dang_dung || hetHan || henGio
                    ? "bg-nen-phu border-vien opacity-75"
                    : nhan === "quan_trong"
                      ? "bg-trang border-[#c62828] border-2"
                      : daDoc
                      ? "bg-trang border-vien"
                      : "bg-kem border-moc"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => void moBai(tb)}
                    aria-expanded={dangMo}
                    className="flex-1 min-h-[44px] text-left flex flex-wrap items-center gap-2 cursor-pointer"
                  >
                    {!daDoc && tb.dang_dung && !hetHan && !henGio && (
                      <span
                        aria-label="Chưa đọc"
                        className="inline-block w-2.5 h-2.5 rounded-full bg-bat-buoc shrink-0"
                      />
                    )}
                    <span
                      className={`inline-flex items-center h-[24px] px-2.5 rounded-full text-[12px] font-semibold ${MAU_LOAI[tb.loai]}`}
                    >
                      {NHAN_LOAI_THONG_BAO[tb.loai]}
                    </span>
                    {nhan && (
                      <span
                        data-nhan={nhan}
                        className={`inline-flex items-center h-[24px] px-2.5 rounded-full text-[12px] font-bold ${MAU_NHAN[nhan]}`}
                      >
                        {NHAN_THONG_BAO[nhan]}
                      </span>
                    )}
                    {henGio && (
                      <span className="inline-flex items-center h-[24px] px-2 rounded-full bg-vang-nhat border border-soi text-den text-[11px] font-semibold">
                        Hẹn đăng
                      </span>
                    )}
                    {tb.ghim && (
                      <span className="inline-flex items-center h-[24px] px-2 rounded-full bg-den text-trang text-[11px] font-semibold">
                        Ghim
                      </span>
                    )}
                    <span className="text-[16px] font-bold text-den">
                      {tb.tieu_de}
                    </span>
                  </button>

                  {laQuanTri && (
                    <div className="flex flex-wrap items-center gap-2 text-[12px] text-xam">
                      <span>
                        Đã đọc {soDaDoc}/{duLieu.tongNhanVien}
                      </span>
                      <button
                        type="button"
                        disabled={dangLuu}
                        onClick={() => void doiNhanh(tb, { ghim: !tb.ghim })}
                        aria-pressed={tb.ghim}
                        className={`min-h-[36px] px-3 rounded-full border font-medium cursor-pointer ${
                          tb.ghim ? "bg-den text-trang border-den" : "bg-trang text-den border-vien"
                        }`}
                      >
                        {tb.ghim ? "Bỏ ghim" : "Ghim lên đầu"}
                      </button>
                      <select
                        aria-label={`Đổi nhãn: ${tb.tieu_de}`}
                        disabled={dangLuu}
                        value={tb.nhan ?? ""}
                        onChange={(e) =>
                          void doiNhanh(tb, {
                            nhan: (e.target.value || null) as NhanThongBao | null,
                          })
                        }
                        className="min-h-[36px] px-2 rounded-full border border-vien bg-trang text-den font-medium cursor-pointer"
                      >
                        <option value="">Không nhãn</option>
                        <option value="moi">Mới</option>
                        <option value="quan_trong">Quan trọng</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          setForm({
                            id: tb.id,
                            tieu_de: tb.tieu_de,
                            noi_dung: tb.noi_dung,
                            loai: tb.loai,
                            ghim: tb.ghim,
                            hien_tu: tb.hien_tu ?? "",
                            hien_den: tb.hien_den ?? "",
                            dang_luc: sangONhapGioVN(tb.dang_luc),
                            nhan: tb.nhan ?? "",
                            dang_dung: tb.dang_dung,
                          });
                          setMoId(null);
                        }}
                        className="min-h-[36px] px-3 rounded-full border border-vien bg-trang text-den font-medium cursor-pointer"
                      >
                        Sửa
                      </button>
                      <button
                        type="button"
                        disabled={dangLuu}
                        onClick={() => void doiNhanh(tb, { dang_dung: !tb.dang_dung })}
                        className="min-h-[36px] px-3 rounded-full border border-vien bg-trang text-den font-medium cursor-pointer"
                      >
                        {tb.dang_dung ? "Ẩn với nhân viên" : "Hiện lại"}
                      </button>
                    </div>
                  )}
                </div>

                <p className="m-0 text-[12px] text-xam">
                  {henGio ? "Sẽ đăng " : "Đăng "}
                  {hienThiGioDang(tb.dang_luc)}
                  {tb.nguoi_dang_ten && ` · ${tb.nguoi_dang_ten}`}
                  {tb.hien_den && ` · hiện đến ${tb.hien_den}`}
                  {!tb.dang_dung && " · Đang ẩn"}
                  {hetHan && " · Đã hết hạn"}
                </p>

                {tomTat && !dangSua && (
                  <button
                    type="button"
                    onClick={() => void moBai(tb)}
                    tabIndex={-1}
                    aria-hidden="true"
                    className="m-0 p-0 text-left text-[14px] text-xam line-clamp-2 cursor-pointer"
                  >
                    {tomTat}
                  </button>
                )}

                {dangSua && formJsx}

                {dangMo && !dangSua && (
                  <div className="pt-2 border-t border-vien">
                    <MarkdownAnToan noiDung={tb.noi_dung} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
