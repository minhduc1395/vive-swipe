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
  layGiaHienThi,
  layTenHienThiQr,
  type SanPhamGoiYQr,
  type SanPhamQr,
} from "@/lib/goi-y/san-pham-qr";
import { ThuVienAnhQr } from "./ThuVienAnhQr";

interface Props {
  sanPham: SanPhamQr;
  goiY: SanPhamGoiYQr[];
  ngonNgu: NgonNgu;
}

export function TrangSanPhamQr({ sanPham, goiY, ngonNgu }: Props) {
  const nhan = NHAN_TRANG_QR[ngonNgu];
  const tamNgung = laTamNgung(sanPham);
  const ten = layTenHienThiQr(sanPham, ngonNgu);
  const gia = layGiaHienThi(sanPham, ngonNgu);
  const giaChuongTrinh = layGiaChuongTrinh(sanPham.id, ngonNgu);
  const hienKhoiGia = !tamNgung && (giaChuongTrinh !== null || coGiaHienThi(sanPham));
  const diemNoiBat = layDiemNoiBatQr(sanPham, ngonNgu);
  const cachDung = layCachDungQr(sanPham, ngonNgu);
  const thanhPhan = sanPham.thanh_phan.map((s) => s.trim()).filter(Boolean);
  const nguonNoiDung = sanPham.nguon_noi_dung?.trim() || null;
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
                  <p className="mt-2 text-sm leading-relaxed text-den">
                    {giaChuongTrinh.dong[0]}
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-den">
                    {giaChuongTrinh.dong[1]}
                  </p>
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

          {/* Khoi 5: Cach dung */}
          {!tamNgung && cachDung && (
            <section className="space-y-2 border-t border-vien pt-4">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-xam">
                {nhan.cachDung}
              </h2>
              <p className="whitespace-pre-line text-sm leading-relaxed text-den">
                {cachDung}
              </p>
            </section>
          )}

          {/* Khoi 6: Thanh phan */}
          {!tamNgung && thanhPhan.length > 0 && (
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

          {/* Khoi 7: Nguon noi dung */}
          {!tamNgung && nguonNoiDung && (
            <p className="border-t border-vien pt-3 text-xs text-xam">
              {nhan.nguonNoiDung}: {nguonNoiDung}
            </p>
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
              const href = sp.ma_qr
                ? `/q/${encodeURIComponent(sp.ma_qr)}`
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
