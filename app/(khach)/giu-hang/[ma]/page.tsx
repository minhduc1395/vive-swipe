import { lopNut } from "@/components/ui/Nut";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { NutQuayLai } from "@/components/NutQuayLai";
import { layDonGiuHangTheoMa } from "@/lib/giu-hang/kho-giu-hang";
import type { DonGiuHangCongKhai } from "@/lib/giu-hang/types";
import { ChiTietMaGiuHang } from "./ChiTietMaGiuHang";

export const dynamic = "force-dynamic";

export default async function TrangMaGiuHang({
  params,
}: {
  params: Promise<{ ma: string }>;
}) {
  const { ma } = await params;
  const t = await getTranslations("giu-hang");
  // Bảo mật 13/12: chỉ nhận đúng dạng mã VIVE-xxxx (chữ, số, gạch nối), không đưa chuỗi lạ xuống kho hay log
  let maTho = ma;
  try {
    maTho = decodeURIComponent(ma);
  } catch {
    /* giữ nguyên khi chuỗi mã hóa hỏng */
  }
  const maChuanHoa = maTho.toUpperCase().slice(0, 40);
  const maHopLe = /^VIVE-[A-Z0-9-]{1,30}$/.test(maChuanHoa);

  const donGoc = maHopLe ? await layDonGiuHangTheoMa(maChuanHoa) : null;

  if (!donGoc) {
    return (
      <div className="w-full flex-1 min-h-0 flex flex-col">
        <div className="max-w-[540px] w-full mx-auto px-4 md:px-6 pt-4 md:pt-8">
          <NutQuayLai fallback="/gio" nhan={t("chung.quayLai")} />
        </div>
        <main className="max-w-[540px] mx-auto px-6 py-12 flex flex-col items-center gap-4 text-center">
          <h1 className="m-0 text-[24px] font-bold">{t("ma.khongThay", { ma: maChuanHoa })}</h1>
          <p className="m-0 text-[15px] text-xam-dam">{t("ma.khongThayMoTa")}</p>
          <Link href="/gio" className={lopNut("phu","lon")}>{t("ma.veGio")}</Link>
        </main>
      </div>
    );
  }

  // Ai biết mã cũng mở được trang này (mã chỉ có 4 số): KHÔNG gửi tên, số điện thoại, email,
  // mã khách hay ghi chú nhân viên xuống trình duyệt. Chỉ gửi đúng các trường trang cần hiển thị.
  const don: DonGiuHangCongKhai = {
    ma: donGoc.ma,
    ngayDen: donGoc.ngayDen,
    hetHan: donGoc.hetHan,
    tongUocTinh: donGoc.tongUocTinh,
    quaDuKien: donGoc.quaDuKien ?? null,
    cacDong: donGoc.cacDong,
    coEmail: Boolean(donGoc.email),
  };

  return (
    <div className="max-w-[540px] mx-auto px-4 md:px-6 py-4 md:py-8 w-full">
      <main>
        <ChiTietMaGiuHang don={don} />
      </main>
    </div>
  );
}
