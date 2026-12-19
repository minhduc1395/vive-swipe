"use client";

import { useEffect, useState } from "react";
import { layTokenNhanVien } from "@/lib/nhan-vien/auth";
import { laLinkAnhAnToan } from "@/lib/ca/anh";
import { TEN_PHIEU, gioPhutVN } from "@/lib/ca/hien-thi";
import { ngayNgan } from "@/lib/ca/lich-truc";
import { ngayVN } from "@/lib/ca/tinh";
import { dinhDangTienGio } from "@/lib/dinh-dang";
import { ChipThu } from "../HomNay";
import { KhoiYeuCauSua } from "../KhoiYeuCauSua";
import { actionChiTietPhieu, actionNhatKy, type ChiTietPhieuXem, type DongNhatKyXem } from "./actions";
import { actionQuanTriSuaPhieu, type TienNhap } from "../actions";
import { BaoLoi, LOP_NUT_PHU } from "./KhungCa";

export const TEN_TRANG_THAI: Record<string, string> = {
  nhap: "Nháp",
  cho_nhan: "Chờ nhận",
  xong: "Xong",
  bao_lech: "Lệch",
  huy: "Đã huỷ",
};

function Muc({ tieuDe, children }: { tieuDe: string; children: React.ReactNode }) {
  return (
    <section aria-label={tieuDe} className="flex flex-col gap-2">
      <h3 className="m-0 text-[15px] font-semibold">{tieuDe}</h3>
      {children}
    </section>
  );
}

function Dong({ nhan, gia }: { nhan: string; gia: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3 py-1 border-b border-vien text-[14px]">
      <span className="text-xam">{nhan}</span>
      <span className="text-right font-medium break-words min-w-0">{gia}</span>
    </div>
  );
}

/** Nhật ký sửa 1 phiếu / 1 dòng (quản trị). */
export function NhatKySua({ bang, id }: { bang: Parameters<typeof actionNhatKy>[1]; id: string }) {
  const [ds, setDs] = useState<DongNhatKyXem[] | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  useEffect(() => {
    let huy = false;
    void (async () => {
      const kq = await actionNhatKy(await layTokenNhanVien(), bang, id);
      if (huy) return;
      if (kq.ok) setDs(kq.data);
      else setLoi(kq.loi);
    })();
    return () => {
      huy = true;
    };
  }, [bang, id]);
  if (loi) return <BaoLoi loi={loi} />;
  if (!ds) return <p className="m-0 text-[14px] text-xam">Đang tải nhật ký…</p>;
  if (ds.length === 0) return <p className="m-0 text-[14px] text-xam">Chưa có nhật ký.</p>;
  return (
    <ul className="m-0 p-0 list-none flex flex-col gap-2" data-nhat-ky>
      {ds.map((n) => (
        <li key={n.id} className="rounded-[12px] border border-vien p-3 text-[13px] flex flex-col gap-1">
          <span className="font-semibold">
            {n.nguoi} · {ngayNgan(ngayVN(n.luc))} {gioPhutVN(n.luc)} ·{" "}
            {n.hanhDong === "INSERT" ? "Tạo" : n.hanhDong === "UPDATE" ? "Sửa" : "Xoá"}
            {n.bang === "ca_tien" ? " (tiền)" : ""}
          </span>
          {n.thayDoi.map((t) => (
            <span key={t.cot} className="break-all">
              <code>{t.cot}</code>: <s className="text-xam">{t.cu}</s> → {t.moi}
            </span>
          ))}
        </li>
      ))}
    </ul>
  );
}

/** Xem 1 phiếu, chỉ đọc (Lịch sử, Ca trễ). */
export function XemPhieu({
  id,
  laQuanTri,
  toiId,
  onDong,
}: {
  id: string;
  laQuanTri: boolean;
  toiId?: string;
  onDong: () => void;
}) {
  const [ct, setCt] = useState<ChiTietPhieuXem | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  const [moNhatKy, setMoNhatKy] = useState(false);
  const [lanTai, setLanTai] = useState(0);
  const [dangDung, setDangDung] = useState(false);
  const [hoiDung, setHoiDung] = useState<number | null>(null);

  /** Quản trị dùng số tiền nháp gửi từ máy cho phiếu (ghi như quản trị sửa, có nhật ký). */
  const dungSoMay = async (tien: Record<string, unknown>) => {
    if (!ct || dangDung) return;
    setDangDung(true);
    setLoi(null);
    const kq = await actionQuanTriSuaPhieu(await layTokenNhanVien(), ct.phieu.id, { tien: tien as TienNhap });
    setDangDung(false);
    setHoiDung(null);
    if (!kq.ok) return setLoi(kq.loi);
    setLanTai((x) => x + 1);
  };

  useEffect(() => {
    let huy = false;
    void (async () => {
      const kq = await actionChiTietPhieu(await layTokenNhanVien(), id);
      if (huy) return;
      if (kq.ok) setCt(kq.data);
      else setLoi(kq.loi);
    })();
    return () => {
      huy = true;
    };
  }, [id, lanTai]);

  const ten = (x: string | null) => (x ? ct?.ten[x] ?? "Nhân viên" : "—");

  return (
    <div
      role="dialog"
      aria-label="Chi tiết phiếu"
      className="rounded-[20px] border-[1.5px] border-den bg-trang p-4 flex flex-col gap-4"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="m-0 text-[18px] font-bold">
          {ct ? `${TEN_PHIEU[ct.phieu.loai]} · ${ngayNgan(ct.phieu.ngay)}` : "Phiếu"}{" "}
          {ct?.laThu && <ChipThu />}
        </h2>
        <button type="button" onClick={onDong} className={LOP_NUT_PHU}>
          Đóng
        </button>
      </div>
      <BaoLoi loi={loi} />
      {!ct && !loi && <p className="m-0 text-[14px] text-xam">Đang tải…</p>}
      {ct && (
        <>
          {ct.thieu.length > 0 && (
            <ul
              data-phieu-thieu
              aria-label="Phiếu còn thiếu"
              className="m-0 list-none rounded-[14px] bg-loi-nen border border-loi-vien p-3 text-[14px] text-loi flex flex-col gap-1"
            >
              {ct.thieu.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          )}
          <Muc tieuDe="Thông tin">
            <Dong
              nhan="Trạng thái"
              gia={
                ct.phieu.trang_thai === "huy" ? (
                  <s>{TEN_TRANG_THAI.huy}</s>
                ) : (
                  TEN_TRANG_THAI[ct.phieu.trang_thai] ?? ct.phieu.trang_thai
                )
              }
            />
            <Dong nhan="Người lập" gia={ten(ct.phieu.nguoi_lap)} />
            {ct.phieu.loai === "giao_ca" && <Dong nhan="Người nhận" gia={ten(ct.phieu.nguoi_nhan)} />}
            <Dong nhan="Bắt đầu" gia={gioPhutVN(ct.phieu.bat_dau_luc)} />
            {ct.phieu.hoan_tat_luc && <Dong nhan="Hoàn tất" gia={gioPhutVN(ct.phieu.hoan_tat_luc)} />}
            {ct.phieu.nhan_luc && <Dong nhan="Nhận lúc" gia={gioPhutVN(ct.phieu.nhan_luc)} />}
            {ct.phieu.ly_do_lech && <Dong nhan="Ghi chú sai sót" gia={ct.phieu.ly_do_lech} />}
            {ct.phieu.ghi_chu && <Dong nhan="Ghi chú" gia={ct.phieu.ghi_chu} />}
            {ct.phieu.trang_thai === "huy" && (
              <Dong nhan="Huỷ bởi" gia={`${ten(ct.phieu.huy_boi)}${ct.phieu.ly_do_huy ? ` · ${ct.phieu.ly_do_huy}` : ""}`} />
            )}
          </Muc>

          <Muc tieuDe="Checklist">
            {ct.checklist.length === 0 ? (
              <p className="m-0 text-[14px] text-xam">Không có.</p>
            ) : (
              ct.checklist.map((c) => (
                <Dong
                  key={c.id}
                  nhan={c.noiDung}
                  gia={
                    // Server chỉ trả link cho mục kiểu ảnh; ở đây chặn thêm link không phải http(s)
                    laLinkAnhAnToan(c.link) ? (
                      <a href={c.link} target="_blank" rel="noreferrer" className="underline">
                        Xem ảnh
                      </a>
                    ) : (
                      c.giaTri
                    )
                  }
                />
              ))
            )}
          </Muc>

          {ct.vatTu.length > 0 && (
            <Muc tieuDe="Vật tư">
              {ct.vatTu.map((v) => (
                <Dong key={v.ten} nhan={v.ten} gia={v.ghiChu ? `${v.muc} · ${v.ghiChu}` : v.muc} />
              ))}
            </Muc>
          )}

          {ct.tien && (
            <Muc tieuDe="Tiền">
              <Dong nhan="Tiền mặt POS" gia={dinhDangTienGio(ct.tien.tien_mat_pos)} />
              <Dong nhan="Thẻ" gia={dinhDangTienGio(ct.tien.the_pos)} />
              <Dong nhan="Chuyển khoản" gia={dinhDangTienGio(ct.tien.chuyen_khoan_pos)} />
              <Dong nhan="Ví/khác" gia={dinhDangTienGio(ct.tien.vi_khac_pos)} />
              <Dong nhan="Hoàn tiền" gia={dinhDangTienGio(ct.tien.hoan_tien_pos)} />
              <Dong nhan="Tổng doanh thu" gia={<b>{dinhDangTienGio(ct.tien.tongDoanhThu)}</b>} />
              <Dong nhan="Tổng tiền mặt hiện có" gia={dinhDangTienGio(ct.tien.tien_mat_thuc)} />
              {ct.tien.hoa_don_do && <Dong nhan="Hoá đơn đỏ cần xuất" gia={ct.tien.hoa_don_do} />}
            </Muc>
          )}

          {!ct.tien && ct.phieu.loai !== "mo_ca" && ct.phieu.trang_thai !== "nhap" && ct.phieu.trang_thai !== "huy" && (
            <Muc tieuDe="Tiền">
              <p className="m-0 text-[14px] text-loi">Chưa có số tiền nào được lưu.</p>
            </Muc>
          )}

          {ct.nhapMay.map((n, i) => (
            <Muc key={`${n.nguoi}-${n.guiLuc}`} tieuDe="Số nháp gửi từ máy (chưa xác nhận)">
              <p className="m-0 text-[13px] text-xam" data-nhap-may-xem>
                {ten(n.nguoi)} nhập trên máy
                {n.luuTrenMayLuc && ` lúc ${gioPhutVN(n.luuTrenMayLuc)} ${ngayNgan(ngayVN(n.luuTrenMayLuc))}`}, gửi lên
                lúc {gioPhutVN(n.guiLuc)} {ngayNgan(ngayVN(n.guiLuc))} sau khi phiếu đã đóng.
                {n.daDung ? " Số tiền này đã được dùng cho phiếu." : " Chưa ghi vào phiếu."}
              </p>
              {n.tien && (
                <>
                  {n.tien.quy_dau !== null && <Dong nhan="Quỹ đầu ca" gia={dinhDangTienGio(n.tien.quy_dau)} />}
                  {ct.phieu.loai !== "mo_ca" && (
                    <>
                      <Dong nhan="Tiền mặt POS" gia={dinhDangTienGio(n.tien.tien_mat_pos)} />
                      <Dong nhan="Thẻ" gia={dinhDangTienGio(n.tien.the_pos)} />
                      <Dong nhan="Chuyển khoản" gia={dinhDangTienGio(n.tien.chuyen_khoan_pos)} />
                      <Dong nhan="Ví/khác" gia={dinhDangTienGio(n.tien.vi_khac_pos)} />
                      <Dong nhan="Hoàn tiền" gia={dinhDangTienGio(n.tien.hoan_tien_pos)} />
                      <Dong nhan="Tổng doanh thu" gia={<b>{dinhDangTienGio(n.tien.tongDoanhThu)}</b>} />
                      <Dong nhan="Tổng tiền mặt hiện có" gia={dinhDangTienGio(n.tien.tien_mat_thuc)} />
                      {n.tien.hoa_don_do && <Dong nhan="Hoá đơn đỏ cần xuất" gia={n.tien.hoa_don_do} />}
                    </>
                  )}
                </>
              )}
              {n.ghiChu && <Dong nhan="Ghi chú" gia={n.ghiChu} />}
              {n.checklist.map((c) => (
                <Dong key={c.id} nhan={c.noiDung} gia={c.giaTri} />
              ))}
              {laQuanTri && n.tienGoc && !n.daDung && (
                hoiDung === i ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[14px]">Ghi số tiền này vào phiếu?</span>
                    <button
                      type="button"
                      onClick={() => {
                        if (n.tienGoc) void dungSoMay(n.tienGoc);
                      }}
                      disabled={dangDung}
                      className={LOP_NUT_PHU}
                    >
                      {dangDung ? "Đang lưu…" : "Xác nhận"}
                    </button>
                    <button type="button" onClick={() => setHoiDung(null)} disabled={dangDung} className={LOP_NUT_PHU}>
                      Thôi
                    </button>
                  </div>
                ) : (
                  <button type="button" onClick={() => setHoiDung(i)} className={LOP_NUT_PHU} data-dung-so-may>
                    Dùng số tiền này cho phiếu
                  </button>
                )
              )}
            </Muc>
          ))}

          {ct.anh.some(laLinkAnhAnToan) && (
            <Muc tieuDe="Ảnh">
              <div className="flex flex-wrap gap-2">
                {ct.anh.filter(laLinkAnhAnToan).map((l, i) => (
                  <a key={l} href={l} target="_blank" rel="noreferrer" className={`${LOP_NUT_PHU} inline-flex items-center`}>
                    Ảnh {i + 1}
                  </a>
                ))}
              </div>
            </Muc>
          )}

          {toiId && (
            <KhoiYeuCauSua phieu={ct.phieu} toiId={toiId} laQuanTri={laQuanTri} />
          )}

          {laQuanTri && (
            <Muc tieuDe="Bình luận">
              {ct.binhLuan.length === 0 ? (
                <p className="m-0 text-[14px] text-xam">Chưa có bình luận.</p>
              ) : (
                ct.binhLuan.map((b) => (
                  <p key={b.id} className="m-0 text-[14px]">
                    <b>{ten(b.nguoi)}</b> · {gioPhutVN(b.luc)}: {b.noiDung}
                  </p>
                ))
              )}
            </Muc>
          )}

          {laQuanTri && (
            <div className="flex flex-col gap-2">
              <button type="button" onClick={() => setMoNhatKy((m) => !m)} className={`${LOP_NUT_PHU} self-start`}>
                {moNhatKy ? "Ẩn nhật ký sửa" : "Nhật ký sửa"}
              </button>
              {moNhatKy && <NhatKySua bang="ca_phieu" id={ct.phieu.id} />}
            </div>
          )}
        </>
      )}
    </div>
  );
}
