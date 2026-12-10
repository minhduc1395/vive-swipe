"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { layTokenNhanVien } from "@/lib/nhan-vien/auth";
import { nhomSoTay, type CaSoTay } from "@/lib/ca/thong-bao-so-tay";
import {
  actionDanhSachSoTay,
  actionDoiThuTuSoTay,
  actionLuuSoTay,
} from "./actions-thong-bao";
import { MarkdownAnToan } from "./MarkdownAnToan";

interface FormSoTay {
  id?: number;
  nhom: string;
  tieu_de: string;
  noi_dung: string;
  dang_dung: boolean;
}

const FORM_TRONG: FormSoTay = {
  nhom: "Dùng app Ca làm việc",
  tieu_de: "",
  noi_dung: "",
  dang_dung: true,
};

export function SoTay({ laQuanTri }: { laQuanTri: boolean }) {
  const [ds, setDs] = useState<CaSoTay[] | null>(null);
  const [tuKhoa, setTuKhoa] = useState("");
  const [moId, setMoId] = useState<number | null>(null);
  const [form, setForm] = useState<FormSoTay | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  const [dangLuu, setDangLuu] = useState(false);

  const tai = useCallback(async () => {
    const kq = await actionDanhSachSoTay(await layTokenNhanVien());
    if (!kq.ok) {
      setLoi(kq.loi);
      return;
    }
    setLoi(null);
    setDs(kq.data);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void tai();
  }, [tai]);

  const cacNhom = useMemo(
    () => (ds ? nhomSoTay(ds, tuKhoa, !laQuanTri) : []),
    [ds, tuKhoa, laQuanTri],
  );

  const baiDangMo = useMemo(
    () => ds?.find((b) => b.id === moId) ?? null,
    [ds, moId],
  );

  const guiForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form || dangLuu) return;
    setDangLuu(true);
    setLoi(null);
    const kq = await actionLuuSoTay(await layTokenNhanVien(), {
      id: form.id,
      nhom: form.nhom,
      tieu_de: form.tieu_de,
      noi_dung: form.noi_dung,
      dang_dung: form.dang_dung,
    });
    setDangLuu(false);
    if (!kq.ok) {
      setLoi(kq.loi);
      return;
    }
    setForm(null);
    setMoId(kq.data.id);
    await tai();
  };

  const doiThuTu = async (id: number, huong: "len" | "xuong") => {
    setDangLuu(true);
    const kq = await actionDoiThuTuSoTay(await layTokenNhanVien(), id, huong);
    setDangLuu(false);
    if (!kq.ok) {
      setLoi(kq.loi);
      return;
    }
    await tai();
  };

  const doiAnHien = async (b: CaSoTay) => {
    setDangLuu(true);
    const kq = await actionLuuSoTay(await layTokenNhanVien(), {
      id: b.id,
      nhom: b.nhom,
      tieu_de: b.tieu_de,
      noi_dung: b.noi_dung,
      thu_tu: b.thu_tu,
      dang_dung: !b.dang_dung,
    });
    setDangLuu(false);
    if (!kq.ok) {
      setLoi(kq.loi);
      return;
    }
    await tai();
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="m-0 text-[24px] font-bold">Sổ tay nhân viên</h1>
          <p className="m-0 text-[14px] text-xam">
            Hướng dẫn thao tác tại quầy và quy trình ca làm việc.
          </p>
        </div>
        {laQuanTri && !form && (
          <button
            type="button"
            onClick={() => setForm({ ...FORM_TRONG })}
            className="min-h-[44px] px-5 rounded-full bg-den text-trang text-[14px] font-semibold cursor-pointer"
          >
            Thêm mục sổ tay
          </button>
        )}
      </div>

      <label className="flex flex-col gap-1">
        <span className="sr-only">Tìm trong sổ tay</span>
        <input
          type="search"
          value={tuKhoa}
          onChange={(e) => setTuKhoa(e.target.value)}
          placeholder="Tìm theo từ khóa (gõ không dấu được)…"
          className="min-h-[44px] rounded-full border border-vien bg-trang px-4 text-[15px]"
        />
      </label>

      {loi && (
        <p role="alert" className="m-0 rounded-[14px] bg-loi-nen border border-loi-vien p-3 text-[14px] text-loi">
          {loi}
        </p>
      )}

      {form && (
        <form
          onSubmit={guiForm}
          className="rounded-[20px] bg-kem border border-vien p-4 flex flex-col gap-3"
        >
          <h2 className="m-0 text-[16px] font-bold">
            {form.id ? "Sửa mục sổ tay" : "Thêm mục sổ tay mới"}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1 text-[14px]">
              <span className="font-medium">Nhóm</span>
              <input
                type="text"
                required
                value={form.nhom}
                onChange={(e) => setForm({ ...form, nhom: e.target.value })}
                className="min-h-[44px] rounded-[12px] border border-vien bg-trang px-3 text-[15px]"
              />
            </label>
            <label className="flex flex-col gap-1 text-[14px]">
              <span className="font-medium">Tiêu đề</span>
              <input
                type="text"
                required
                value={form.tieu_de}
                onChange={(e) => setForm({ ...form, tieu_de: e.target.value })}
                className="min-h-[44px] rounded-[12px] border border-vien bg-trang px-3 text-[15px]"
              />
            </label>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1 text-[14px]">
              <span className="font-medium">Nội dung (Markdown)</span>
              <textarea
                rows={5}
                value={form.noi_dung}
                onChange={(e) => setForm({ ...form, noi_dung: e.target.value })}
                className="rounded-[12px] border border-vien bg-trang p-3 text-[14px]"
              />
            </label>
            <div className="flex flex-col gap-1 text-[14px]">
              <span className="font-medium text-xam">Xem trước</span>
              <div className="flex-1 rounded-[12px] border border-vien bg-trang p-3 min-h-[120px]">
                <MarkdownAnToan noiDung={form.noi_dung} />
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={dangLuu}
              className="min-h-[44px] px-5 rounded-full bg-den text-trang text-[14px] font-semibold cursor-pointer disabled:opacity-50"
            >
              {dangLuu ? "Đang lưu…" : "Lưu sổ tay"}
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
      )}

      {baiDangMo && (
        <article className="rounded-[20px] border border-moc bg-kem p-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="m-0 text-[12px] font-semibold uppercase tracking-wider text-xam">
                {baiDangMo.nhom}
              </p>
              <h2 className="m-0 text-[18px] font-bold text-den">
                {baiDangMo.tieu_de}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setMoId(null)}
              className="min-h-[44px] px-4 rounded-full border border-vien bg-trang text-[13px] font-semibold cursor-pointer"
            >
              Đóng bài
            </button>
          </div>
          <div className="pt-2 border-t border-vien">
            <MarkdownAnToan noiDung={baiDangMo.noi_dung} />
          </div>
        </article>
      )}

      {!ds ? (
        <p className="m-0 text-[14px] text-xam">Đang tải sổ tay…</p>
      ) : cacNhom.length === 0 ? (
        <p className="m-0 rounded-[20px] border border-vien bg-kem p-5 text-[15px] text-xam">
          Không tìm thấy mục nào phù hợp.
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          {cacNhom.map((nh) => (
            <section
              key={nh.nhom}
              className="rounded-[20px] border border-vien bg-trang p-4 flex flex-col gap-2"
            >
              <h2 className="m-0 text-[15px] font-bold text-den">{nh.nhom}</h2>
              <ul className="m-0 p-0 list-none flex flex-col gap-2">
                {nh.bai.map((b) => (
                  <li
                    key={b.id}
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-[14px] border p-2.5 ${
                      b.dang_dung
                        ? "bg-kem border-vien"
                        : "bg-nen-phu border-vien opacity-70"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setMoId(b.id)}
                      className="flex-1 min-h-[44px] px-2 text-left text-[15px] font-semibold text-den cursor-pointer"
                    >
                      {b.tieu_de}
                      {!b.dang_dung && " (Đang ẩn)"}
                    </button>
                    {laQuanTri && (
                      <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
                        <button
                          type="button"
                          disabled={dangLuu}
                          onClick={() => void doiThuTu(b.id, "len")}
                          aria-label={`Đưa "${b.tieu_de}" lên`}
                          className="min-h-[36px] px-2.5 rounded-full border border-vien bg-trang cursor-pointer"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          disabled={dangLuu}
                          onClick={() => void doiThuTu(b.id, "xuong")}
                          aria-label={`Đưa "${b.tieu_de}" xuống`}
                          className="min-h-[36px] px-2.5 rounded-full border border-vien bg-trang cursor-pointer"
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setForm({
                              id: b.id,
                              nhom: b.nhom,
                              tieu_de: b.tieu_de,
                              noi_dung: b.noi_dung,
                              dang_dung: b.dang_dung,
                            })
                          }
                          className="min-h-[36px] px-3 rounded-full border border-vien bg-trang font-medium cursor-pointer"
                        >
                          Sửa
                        </button>
                        <button
                          type="button"
                          disabled={dangLuu}
                          onClick={() => void doiAnHien(b)}
                          className="min-h-[36px] px-3 rounded-full border border-vien bg-trang font-medium cursor-pointer"
                        >
                          {b.dang_dung ? "Ẩn" : "Hiện"}
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
