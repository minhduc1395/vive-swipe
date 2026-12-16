import Link from "next/link";
import type { NgonNgu } from "@/i18n/ngon-ngu";
import { duongDanAnhCoThat } from "@/lib/anh";
import {
  DANH_MUC_NHAN_QR,
  NHAN_TRANG_QR,
  coGiaHienThi,
  laTamNgung,
  layCachDungQr,
  layDanhSachMediaQr,
  layDiemNoiBatQr,
  layGiaChuongTrinh,
  layQuaTangQr,
  layGiaHienThi,
  layTenHienThiQr,
  layThongTinThemQr,
  tenMienNguon,
  type SanPhamGoiYQr,
  type SanPhamQr,
} from "@/lib/goi-y/san-pham-qr";
import { duongDanSanPham } from "@/lib/seo/san-pham-url";
import { ThuVienAnhQr } from "./ThuVienAnhQr";

interface Props {
  sanPham: SanPhamQr;
  goiY: SanPhamGoiYQr[];
  ngonNgu: NgonNgu;
  /** Chỉ dùng cho test; mặc định đọc từ data/qr-qua-tang.json. */
  quaTang?: string[];
}

export function TrangSanPhamQr({ sanPham, goiY, ngonNgu, quaTang }: Props) {
  const nhan = NHAN_TRANG_QR[ngonNgu];
  const tamNgung = laTamNgung(sanPham);
  const ten = layTenHienThiQr(sanPham, ngonNgu);
  const gia = layGiaHienThi(sanPham, ngonNgu);
  const giaChuongTrinh = layGiaChuongTrinh(sanPham.id, ngonNgu);
  const dsQuaTang = tamNgung ? [] : (quaTang ?? layQuaTangQr(sanPham.id, ngonNgu));
  const hienKhoiGia =
    !tamNgung &&
    (giaChuongTrinh !== null || coGiaHienThi(sanPham) || dsQuaTang.length > 0);
  const diemNoiBat = layDiemNoiBatQr(sanPham, ngonNgu);
  const cachDung = layCachDungQr(sanPham, ngonNgu);
  const thanhPhan = sanPham.thanh_phan.map((s) => s.trim()).filter(Boolean);
  const nguonNoiDung = sanPham.nguon_noi_dung?.trim() || null;
  const tenMien = nguonNoiDung ? tenMienNguon(nguonNoiDung) : null;
  const them = layThongTinThemQr(sanPham, ngonNgu);
  const coLoaiDa =
    them.loaiDaDungDuoc.length > 0 || them.loaiDaPhuHopNhat.length > 0;
  const coThongTinSanPham = them.xuatXu !== null || them.nhaPhanPhoi !== null;
  const tieuDeKhoi = "text-xs font-semibold uppercase tracking-wider text-xam";
  const media = layDanhSachMediaQr(sanPham);
  const coMedia = media.anh.length > 0 || media.video !== null;
  const tenDanhMuc =
    DANH_MUC_NHAN_QR[sanPham.danh_muc]?.[ngonNgu] ?? sanPham.danh_muc ?? "";

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 lg:py-10">
      <div className="grid grid-cols-1 gap-6 md:grid-cols-12 md:gap-8">
        {/* Khoi 1: Anh / video san pham (an han khi khong co) */}
        {coMedia && (
          <div className="md:col-span-5">
            <ThuVienAnhQr
              anh={media.anh}
              video={media.video}
              ten={ten}
              nhanKhongCoAnh={nhan.khongCoAnh}
              nhanVideo={nhan.xemVideo}
              nhanAnh={nhan.xemAnh}
            />
          </div>
        )}

        <div
          className={`flex flex-col gap-5 ${coMedia ? "md:col-span-7" : "md:col-span-12"}`}
        >
          {tamNgung && (
            <div
              role="status"
              className="rounded-2xl border border-vien bg-kem px-4 py-3 text-den"
            >
              <p className="text-sm font-semibold">{nhan.tamNgungTieuDe}</p>
              <p className="mt-1 text-xs leading-relaxed text-xam">
                {nhan.tamNgungMoTa}
              </p>
            </div>
          )}

          {/* Khoi 2: Ten + thuong hieu + quy cach */}
          <section className="space-y-1.5">
            {(sanPham.thuong_hieu || tenDanhMuc) && (
              <div className="flex flex-wrap items-center gap-2 text-xs text-xam">
                {sanPham.thuong_hieu && (
                  <span className="font-semibold uppercase tracking-wider text-den">
                    {sanPham.thuong_hieu}
                  </span>
                )}
                {sanPham.thuong_hieu && tenDanhMuc && (
                  <span aria-hidden="true">·</span>
                )}
                {tenDanhMuc && <span>{tenDanhMuc}</span>}
              </div>
            )}
            <h1 className="font-serif text-2xl leading-snug font-medium text-den sm:text-3xl">
              {ten}
            </h1>
            {sanPham.quy_cach && (
              <p className="text-sm text-xam">{sanPham.quy_cach}</p>
            )}
          </section>

          {/* Khoi 3: Gia cung nguon voi tag */}
          {hienKhoiGia && (
            <section className="rounded-2xl border border-vien bg-kem px-4 py-3">
              {giaChuongTrinh ? (
                <>
                  <p className="text-2xl font-semibold text-den">
                    {giaChuongTrinh.giaLon}
                  </p>
                  {giaChuongTrinh.dong.map((dong, i) => (
                    <p
                      key={dong}
                      className={`${i === 0 ? "mt-2" : "mt-1.5"} text-sm leading-relaxed text-den`}
                    >
                      {dong}
                    </p>
                  ))}
                </>
              ) : (
                <div className="flex flex-wrap items-baseline gap-2.5">
                  <span className="text-2xl font-semibold text-den">
                    {gia.giaBan}
                  </span>
                  {gia.giaGoc && (
                    <span className="text-sm text-xam line-through">
                      {gia.giaGoc}
                    </span>
                  )}
                  {gia.giam && (
                    <span className="rounded-full bg-hong px-2.5 py-0.5 text-xs font-medium text-den">
                      {gia.giam}
                    </span>
                  )}
                </div>
              )}
              {dsQuaTang.length > 0 && (
                <div className="mt-3 border-t border-vien pt-2.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-xam">
                    {nhan.quaTang}
                  </p>
                  {dsQuaTang.map((cau, i) => (
                    <p
                      key={`${i}-${cau}`}
                      data-testid="qr-qua-tang"
                      className="mt-1 text-sm leading-relaxed break-words text-den"
                    >
                      {cau}
                    </p>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Khoi 3a: Mo ta (W085) */}
          {!tamNgung && them.moTa && (
            <section className="space-y-2 border-t border-vien pt-4">
              <h2 className={tieuDeKhoi}>{nhan.moTa}</h2>
              <p className="whitespace-pre-line text-sm leading-relaxed text-den">
                {them.moTa}
              </p>
            </section>
          )}

          {/* Khoi 3b: Thanh phan noi bat (W085); chua co thi dung the thanh phan cu */}
          {!tamNgung && them.thanhPhanNoiBat.length > 0 && (
            <section className="space-y-2 border-t border-vien pt-4">
              <h2 className={tieuDeKhoi}>{nhan.thanhPhanNoiBat}</h2>
              <ul className="space-y-1 text-sm leading-relaxed text-den">
                {them.thanhPhanNoiBat.map((dong) => (
                  <li key={dong}>{dong}</li>
                ))}
              </ul>
            </section>
          )}

          {/* Khoi 4: Diem noi bat */}
          {!tamNgung && diemNoiBat.length > 0 && (
            <section className="space-y-2 border-t border-vien pt-4">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-xam">
                {nhan.diemNoiBat}
              </h2>
              <ul className="space-y-1.5 text-sm leading-relaxed text-den">
                {diemNoiBat.map((dong) => (
                  <li key={dong} className="flex gap-2">
                    <span aria-hidden="true" className="text-xam">
                      •
                    </span>
                    <span>{dong}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Khoi 4b: Khuyen dung (W085) */}
          {!tamNgung && them.khuyenDung && (
            <section className="space-y-2 border-t border-vien pt-4">
              <h2 className={tieuDeKhoi}>{nhan.khuyenDung}</h2>
              <p className="whitespace-pre-line text-sm leading-relaxed text-den">
                {them.khuyenDung}
              </p>
            </section>
          )}

          {/* Khoi 5: Cach dung */}
          {!tamNgung && cachDung && (
            <section className="space-y-2 border-t border-vien pt-4">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-xam">
                {nhan.cachDung}
              </h2>
              <div className="space-y-1.5 text-sm leading-relaxed text-den">
                {cachDung.split("\n").map((dong, i) =>
                  dong.includes("→") ? (
                    <DayBuocQuyTrinh key={i} dong={dong} />
                  ) : (
                    <p key={i}>{dong}</p>
                  ),
                )}
              </div>
            </section>
          )}

          {/* Khoi 5b: Loai da (W085) */}
          {!tamNgung && coLoaiDa && (
            <section className="space-y-2 border-t border-vien pt-4">
              <h2 className={tieuDeKhoi}>{nhan.loaiDa}</h2>
              {them.loaiDaPhuHopNhat.length > 0 && (
                <p className="text-sm leading-relaxed text-den">
                  <span className="font-semibold">{nhan.loaiDaPhuHopNhat}:</span>{" "}
                  {them.loaiDaPhuHopNhat.join(", ")}
                </p>
              )}
              {them.loaiDaDungDuoc.length > 0 && (
                <p className="text-sm leading-relaxed text-den">
                  <span className="text-xam">{nhan.loaiDaDungDuoc}:</span>{" "}
                  {them.loaiDaDungDuoc.join(", ")}
                </p>
              )}
            </section>
          )}

          {/* Khoi 6: Thanh phan (the ngan cu, chi hien khi chua co Thanh phan noi bat) */}
          {!tamNgung && them.thanhPhanNoiBat.length === 0 && thanhPhan.length > 0 && (
            <section className="space-y-2 border-t border-vien pt-4">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-xam">
                {nhan.thanhPhan}
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {thanhPhan.map((tp) => (
                  <span
                    key={tp}
                    className="rounded-full border border-vien bg-kem px-3 py-1 text-xs text-den"
                  >
                    {tp}
                  </span>
                ))}
              </div>
            </section>
          )}

          {/* Khoi 6b: Thanh phan day du (W085), thu gon */}
          {!tamNgung && them.thanhPhanDayDu && (
            <details className="group border-t border-vien pt-4">
              <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-3">
                <span className={tieuDeKhoi}>{nhan.thanhPhanDayDu}</span>
                <span className="text-xs text-xam underline underline-offset-2">
                  {nhan.xemThanhPhanDayDu}
                </span>
              </summary>
              <p className="mt-2 break-words text-xs leading-relaxed text-den">
                {them.thanhPhanDayDu}
              </p>
            </details>
          )}

          {/* Khoi 6c: Thong tin san pham (W085) */}
          {!tamNgung && coThongTinSanPham && (
            <section className="space-y-2 border-t border-vien pt-4">
              <h2 className={tieuDeKhoi}>{nhan.thongTinSanPham}</h2>
              <dl className="space-y-1 text-sm leading-relaxed text-den">
                {them.xuatXu && (
                  <div className="flex flex-wrap gap-x-1.5">
                    <dt className="text-xam">{nhan.xuatXu}:</dt>
                    <dd>{them.xuatXu}</dd>
                  </div>
                )}
                {them.nhaPhanPhoi && (
                  <div className="flex flex-wrap gap-x-1.5">
                    <dt className="text-xam">{nhan.nhaPhanPhoi}:</dt>
                    <dd className="break-words">{them.nhaPhanPhoi}</dd>
                  </div>
                )}
              </dl>
            </section>
          )}

          {/* Khoi 7: Nguon noi dung (1 trang tieu bieu, co link) */}
          {!tamNgung && nguonNoiDung && (
            <p className="border-t border-vien pt-3 text-xs text-xam">
              {nhan.nguonNoiDung}:{" "}
              {tenMien ? (
                <a
                  href={nguonNoiDung}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline underline-offset-2 hover:text-den"
                >
                  {tenMien}
                </a>
              ) : (
                <span className="break-words">{nguonNoiDung}</span>
              )}
            </p>
          )}

          {/* Khoi 7b: So cong bo (chi khi co) + han su dung, chu nho in nghieng */}
          {!tamNgung && (
            <div
              data-testid="qr-phap-ly"
              className="space-y-0.5 text-[11px] italic leading-relaxed text-xam"
            >
              {them.soCongBo && (
                <p>
                  {nhan.soCongBo}: {them.soCongBo}
                </p>
              )}
              <p>
                {sanPham.danh_muc === "thiet-bi"
                  ? nhan.thongSoBaoHanh
                  : nhan.hanSuDung}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Khoi 8: Goi y cung nhom */}
      {goiY.length > 0 && (
        <section className="mt-10 border-t border-vien pt-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="font-serif text-lg font-medium text-den">
              {nhan.goiYCungNhom}
            </h2>
            <Link
              href={`/danh-muc?loai=${encodeURIComponent(sanPham.danh_muc)}`}
              className="inline-flex min-h-[44px] items-center rounded-full border border-vien px-4 text-xs font-medium text-den transition-colors hover:bg-kem"
            >
              {nhan.xemTatCaDanhMuc}
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
            {goiY.map((sp) => {
              const tenGoiY = layTenHienThiQr(sp, ngonNgu);
              const giaGoiY = layGiaHienThi(sp, ngonNgu);
              const srcAnh = duongDanAnhCoThat(sp.anh, "the-nho");
              // SEO 16/12: gợi ý trỏ về trang sản phẩm có tên (Google đọc được); /q/ vẫn mở như cũ
              const href = sp.ma_qr
                ? duongDanSanPham({ ma_qr: sp.ma_qr, thuong_hieu: sp.thuong_hieu, ten_hien_thi: sp.ten_hien_thi })
                : `/danh-muc?loai=${encodeURIComponent(sp.danh_muc)}`;
              return (
                <Link
                  key={sp.id}
                  href={href}
                  className="flex min-h-[44px] flex-col overflow-hidden rounded-2xl border border-vien bg-trang p-3 transition-colors hover:bg-kem"
                >
                  <div className="aspect-square w-full overflow-hidden rounded-xl bg-kem">
                    {srcAnh ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={srcAnh}
                        alt={tenGoiY}
                        className="h-full w-full object-contain p-2"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-xs text-xam">
                        {sp.thuong_hieu}
                      </div>
                    )}
                  </div>
                  <p className="mt-2.5 text-[11px] font-semibold uppercase tracking-wider text-xam">
                    {sp.thuong_hieu}
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-xs font-medium text-den">
                    {tenGoiY}
                  </p>
                  {coGiaHienThi(sp) && (
                    <p className="mt-auto pt-2 text-xs font-semibold text-den">
                      {giaGoiY.giaBan}
                    </p>
                  )}
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </main>
  );
}

/**
 * PRD 12/12 (BOD): dong quy trinh skincare "A → B → 【C】 → D" hien thanh chuoi o,
 * buoc cua san pham (boc trong 【】) duoc vien dam + nen hong de de nhan ra.
 */
function DayBuocQuyTrinh({ dong }: { dong: string }) {
  const cacBuoc = dong.split("→").map((b) => b.trim()).filter(Boolean);
  return (
    <ol className="flex flex-wrap items-center gap-x-1 gap-y-1.5 pt-0.5">
      {cacBuoc.map((buoc, i) => {
        const laBuocNay = /^【.*】/.test(buoc);
        const ten = buoc.replace(/[【】]/g, "");
        return (
          <li key={i} className="flex items-center gap-1">
            <span
              className={
                laBuocNay
                  ? "rounded-full border-2 border-den bg-hong px-2.5 py-0.5 text-xs font-semibold text-den"
                  : "rounded-full border border-vien px-2.5 py-0.5 text-xs text-xam"
              }
              aria-current={laBuocNay ? "step" : undefined}
            >
              {ten}
            </span>
            {i < cacBuoc.length - 1 && (
              <span aria-hidden="true" className="text-xs text-xam">
                →
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
