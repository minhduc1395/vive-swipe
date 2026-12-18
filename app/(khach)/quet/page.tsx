"use client";
import { layHomNay } from "@/lib/deals/hom-nay";
import { lopNut } from "@/components/ui/Nut";

import {
  useState,
  useEffect,
  useLayoutEffect,
  useCallback,
  useMemo,
  useRef,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { TheSanPham } from "@/components/deck/TheSanPham";
import { TheDealDacBiet } from "@/components/deck/TheDealDacBiet";
import { BangChiTiet } from "@/components/deck/BangChiTiet";
import type { SanPham } from "@/lib/data/types";
import { xepDeck, type TheDeck } from "@/lib/goi-y/deck";
import {
  khoiTaoHoSo,
  capNhatHoSo,
  hoanTacHoSo,
  type HoSoKhach,
  type HanhDongHoSo,
} from "@/lib/goi-y/ho-so";
import { layTraLoiLocal, daTungKhaoSat } from "@/lib/khao-sat";
import { useDichQuet, useNhanQuet } from "@/components/deck/dung-dich";
import {
  ghiChuDealTheoNgonNgu,
  lyDoGoiY,
  tenSanPham,
  tienCoDon,
  truongTheoNgonNgu,
} from "@/components/deck/ngon-ngu-quet";
import { duongDanAnh } from "@/lib/anh";
import { taiSomChoQuet } from "./tai-som";
import { layDanhSachDealChoBan } from "@/lib/deals/diem-deal";
import { tinhGio, type MucGioInput } from "@/lib/deals/gio-hang";
import { dichQua } from "@/lib/deals/ngon-ngu";
import { chuanHoaNgay } from "@/lib/deals/hien-thi";
import { ghiLuotQuet } from "@/lib/supabase/luot-quet";
import { danhDauCanDongBoHoSo } from "@/lib/supabase/auth";
import { useDuLieu } from "@/lib/du-lieu-context";
import {
  MoiDangNhapKhiThich,
  useMoiDangNhapKhiThich,
} from "@/components/tai-khoan/MoiDangNhapKhiThich";
import {
  layDanhSachDaThich,
  themDaThich,
  xoaDaThich,
  layGioHang,
  themVaoGio,
  giamSoLuongGio,
  layDanhSachDaBoQua,
  themDaBoQua,
  xoaDaBoQua,
  layHoSoLocal,
  luuHoSoLocal,
  type ItemGioHang,
} from "@/lib/kho-luu-tru";

// #128: tải sớm dữ liệu và ảnh thẻ đầu, không chờ DuLieuProvider gắn xong (xem tai-som.ts).
taiSomChoQuet();

interface BuocLichSu {
  sanPham: SanPham;
  hanhDong: HanhDongHoSo;
  hoSoTruoc: HoSoKhach;
}

type GuTag = { nhom: "phuHopNhat" | "loaiDa" | "vanDe" | "nganSach"; ma: string };

const MA_NGAN_SACH = ["duoi-200k", "duoi_200", "200k-500k", "tu_200_500", "tren-500k", "tren_500"];

const HEARTS = [
  { x: -52, delay: 0, size: 18, fill: "#2B2B2A" },
  { x: -24, delay: 70, size: 14, fill: "#E8D2CC" },
  { x: 4, delay: 30, size: 22, fill: "#2B2B2A" },
  { x: 30, delay: 110, size: 16, fill: "#CFE3D5" },
  { x: 54, delay: 50, size: 14, fill: "#2B2B2A" },
  { x: -8, delay: 150, size: 12, fill: "#E8D2CC" },
];

export default function TrangQuet() {
  const router = useRouter();
  const ngonNgu = useLocale();
  const t = useTranslations("quet.deck");
  const tThe = useDichQuet("quet.the");
  const tGhiChu = useDichQuet("quet.ghiChuDeal");
  const nhan = useNhanQuet();
  const {
    sanPham: danhSachSanPham,
    deals: danhSachDeals,
    daSanSang,
  } = useDuLieu();
  const [daKiemTraKhaoSat, setDaKiemTraKhaoSat] = useState(false);
  const [deck, setDeck] = useState<TheDeck[]>([]);
  const [indexHienTai, setIndexHienTai] = useState<number>(0);
  const [daThich, setDaThich] = useState<string[]>([]);
  const [gioHang, setGioHang] = useState<ItemGioHang[]>([]);
  const [soLuongGio, setSoLuongGio] = useState<number>(0);
  const [hoSo, setHoSo] = useState<HoSoKhach>({});
  // Nhãn Gu của bạn lưu theo mã (nhóm + mã) để đổi ngôn ngữ vẫn đúng
  const [guTags, setGuTags] = useState<GuTag[]>([{ nhom: "phuHopNhat", ma: "" }]);
  const [lichSu, setLichSu] = useState<BuocLichSu[]>([]);
  const [sanPhamChiTiet, setSanPhamChiTiet] = useState<SanPham | null>(null);
  const [hienTheDealDacBiet, setHienTheDealDacBiet] = useState<boolean>(false);
  const [animState, setAnimState] = useState<"like" | "skip" | "cart" | "">("");
  const animStateRef = useRef<"like" | "skip" | "cart" | "">("");

  const capNhatAnimState = useCallback(
    (st: "like" | "skip" | "cart" | "") => {
      animStateRef.current = st;
      setAnimState(st);
    },
    []
  );

  const [toast, setToast] = useState<"" | "ungY" | "hopDa" | "vaoGio">("");
  const [burst, setBurst] = useState<boolean>(false);
  const [dragOffset, setDragOffset] = useState<{ dx: number; dy: number }>({
    dx: 0,
    dy: 0,
  });
  const [moiQuanTamLabels, setMoiQuanTamLabels] = useState<string[]>([]);
  const deckKhoiTaoRef = useRef(false);
  const khuDeckRef = useRef<HTMLElement | null>(null);
  const {
    dangMo: dangMoMoiDangNhap,
    daTaiTaiKhoan,
    daDangNhap,
    kichHoatKhiThich,
    dongLai: dongMoiDangNhap,
  } = useMoiDangNhapKhiThich();

  const sanPhamMap = useMemo(
    () => new Map<string, SanPham>(danhSachSanPham.map((sp) => [sp.id, sp])),
    [danhSachSanPham]
  );

  const nhanGuTag = (tag: GuTag) =>
    tag.nhom === "phuHopNhat" ? nhan.phuHopNhat() : nhan[tag.nhom](tag.ma);

  // Tên dòng trong giỏ theo ngôn ngữ: sản phẩm lấy tên en, combo lấy tên en của deal
  const tenDongGio = (dong: { loai: "san_pham" | "combo"; id: string; ten: string }) => {
    if (dong.loai === "san_pham") {
      const sp = sanPhamMap.get(dong.id);
      return sp ? tenSanPham(sp, ngonNgu) : dong.ten;
    }
    const deal = danhSachDeals.find((d) => d.id === dong.id);
    return (deal && truongTheoNgonNgu(deal, "ten", ngonNgu)) || dong.ten;
  };

  const { dealTopDacBiet, thongTinThuongHieu } = useMemo(() => {
    if (!hienTheDealDacBiet) {
      return {
        dealTopDacBiet: null,
        thongTinThuongHieu: { ten: null, dem: 0 },
      };
    }
    const listGio = layGioHang();
    const ds = layDanhSachDealChoBan(danhSachDeals, hoSo, sanPhamMap, daThich, listGio);
    const dealTop = ds.length > 0 ? ds[0] : null;

    const demMap = new Map<string, number>();
    for (const id of daThich) {
      const sp = sanPhamMap.get(id);
      if (sp) demMap.set(sp.thuong_hieu, (demMap.get(sp.thuong_hieu) ?? 0) + 1);
    }
    let maxTen = "";
    let maxDem = 0;
    for (const [ten, dem] of demMap.entries()) {
      if (dem > maxDem) {
        maxDem = dem;
        maxTen = ten;
      }
    }
    return {
      dealTopDacBiet: dealTop,
      thongTinThuongHieu: { ten: maxTen || null, dem: maxDem },
    };
  }, [hienTheDealDacBiet, hoSo, sanPhamMap, daThich, danhSachDeals]);

  // Kiểm tra đã làm khảo sát chưa; chưa làm thì đưa về trang chào /chao
  useEffect(() => {
    if (!daTungKhaoSat()) {
      router.replace("/chao");
      return;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDaKiemTraKhaoSat(true);
  }, [router]);

  // Khởi tạo deck và dữ liệu lưu trữ
  useEffect(() => {
    if (!daSanSang || !daKiemTraKhaoSat || !daTaiTaiKhoan) return;
    if (deckKhoiTaoRef.current) return;
    deckKhoiTaoRef.current = true;

    const listThich = layDanhSachDaThich({ daDangNhap });
    const listGio = layGioHang();
    const listBoQua = layDanhSachDaBoQua();
    const tongSoLuongGio = listGio.reduce((t, m) => t + m.soLuong, 0);

    setDaThich(listThich);
    setGioHang(listGio);
    setSoLuongGio(tongSoLuongGio);

    // Lấy hoặc khởi tạo hồ sơ từ khảo sát
    let hs = layHoSoLocal();
    const traLoi = layTraLoiLocal();

    if (Object.keys(hs).length === 0 && traLoi) {
      hs = khoiTaoHoSo(traLoi);
      luuHoSoLocal(hs);
    }
    setHoSo(hs);

    // Lấy label mối quan tâm hiển thị ở header phụ & cột Gu của bạn
    if (traLoi?.van_de?.length) {
      setMoiQuanTamLabels(
        traLoi.van_de.slice(0, 2)
      );
    }

    const tagsGu: GuTag[] = [];
    if (traLoi?.loai_da) {
      tagsGu.push({ nhom: "loaiDa", ma: traLoi.loai_da });
    }
    if (traLoi?.van_de?.length) {
      traLoi.van_de.slice(0, 3).forEach((k) => tagsGu.push({ nhom: "vanDe", ma: k }));
    }
    if (traLoi?.ngan_sach) {
      if (MA_NGAN_SACH.includes(traLoi.ngan_sach)) {
        tagsGu.push({ nhom: "nganSach", ma: traLoi.ngan_sach });
      }
    }
    if (tagsGu.length > 0) {
      setGuTags(tagsGu);
    }

    // Xếp deck
    const dsThe = xepDeck({
      sanPham: danhSachSanPham,
      hoSo: hs,
      daThich: listThich,
      daVaoGio: listGio
        .map((g) => g.sanPhamId)
        .filter((id): id is string => Boolean(id)),
      daBoQua: listBoQua,
    });
    setDeck(dsThe);
  }, [daSanSang, daKiemTraKhaoSat, danhSachSanPham, daTaiTaiKhoan, daDangNhap]);

  // Preload ảnh của 3 thẻ kế tiếp. Với thẻ đầu tiên, đợi ảnh thẻ trên cùng tải xong (hoặc 3 giây)
  // để các ảnh này không tranh băng thông 4G với ảnh LCP (#128).
  useEffect(() => {
    if (typeof window === "undefined") return;
    const taiAnhKeTiep = () => {
      for (
        let i = indexHienTai + 1;
        i <= indexHienTai + 3 && i < deck.length;
        i++
      ) {
        const sp = deck[i]?.san_pham;
        const anh = duongDanAnh(sp?.anh, "the");
        if (anh) {
          const img = new Image();
          img.src = anh;
        }
      }
    };
    if (indexHienTai > 0 || deck.length === 0) {
      taiAnhKeTiep();
      return;
    }
    let xong = false;
    const chay = () => {
      if (xong) return;
      xong = true;
      taiAnhKeTiep();
    };
    const timer = window.setTimeout(chay, 3000);
    const anhTren = khuDeckRef.current?.querySelector("article img");
    if (!anhTren || (anhTren as HTMLImageElement).complete) {
      chay();
    } else {
      anhTren.addEventListener("load", chay, { once: true });
      anhTren.addEventListener("error", chay, { once: true });
    }
    return () => {
      xong = true;
      window.clearTimeout(timer);
      anhTren?.removeEventListener("load", chay);
      anhTren?.removeEventListener("error", chay);
    };
  }, [deck, indexHienTai]);

  const theHienTai = deck[indexHienTai];
  const theTiepTheo = deck[indexHienTai + 1];
  const daHetDeck = deck.length > 0 && indexHienTai >= deck.length;

  // Xử lý Thích
  const xuLyThich = useCallback(() => {
    if (!theHienTai || animStateRef.current) return;
    const sp = theHienTai.san_pham;

    const isReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const hoanTat = () => {
      themDaThich(sp.id);
      setDaThich((prev) => (prev.includes(sp.id) ? prev : [sp.id, ...prev]));
      kichHoatKhiThich();

      ghiLuotQuet({
        san_pham_id: sp.id,
        hanh_dong: "thich",
        nguon: theHienTai.nguon,
        vi_tri: indexHienTai + 1,
      });

      const soLuotDaQuet = lichSu.length;
      const hoSoMoi = capNhatHoSo(hoSo, sp, "thich", soLuotDaQuet);
      setHoSo(hoSoMoi);
      luuHoSoLocal(hoSoMoi);
      danhDauCanDongBoHoSo();

      setLichSu((prev) => [
        ...prev,
        { sanPham: sp, hanhDong: "thich", hoSoTruoc: hoSo },
      ]);

      // Kiểm tra mốc 5 lượt thích để hiển thị thẻ đặc biệt
      if ((daThich.length + 1) % 5 === 0) {
        setHienTheDealDacBiet(true);
      }

      setIndexHienTai((prev) => prev + 1);
      capNhatAnimState("");
      setDragOffset({ dx: 0, dy: 0 });
    };

    if (isReduced) {
      hoanTat();
      return;
    }

    const toastText: "ungY" | "hopDa" =
      sp.danh_muc === "trang-diem" ||
      sp.danh_muc === "duong-the" ||
      sp.danh_muc === "thiet-bi" ||
      sp.danh_muc === "dich-vu"
        ? "ungY"
        : "hopDa";

    capNhatAnimState("like");
    setToast(toastText);
    setBurst(true);

    setTimeout(() => {
      hoanTat();
    }, 380);

    setTimeout(() => {
      setToast("");
    }, 900);

    setTimeout(() => {
      setBurst(false);
    }, 900);
  }, [
    theHienTai,
    capNhatAnimState,
    hoSo,
    lichSu.length,
    daThich.length,
    indexHienTai,
    kichHoatKhiThich,
  ]);

  // Xử lý Bỏ qua
  const xuLyBoQua = useCallback(() => {
    if (!theHienTai || animStateRef.current) return;
    const sp = theHienTai.san_pham;

    const isReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const hoanTat = () => {
      themDaBoQua(sp.id);

      ghiLuotQuet({
        san_pham_id: sp.id,
        hanh_dong: "bo_qua",
        nguon: theHienTai.nguon,
        vi_tri: indexHienTai + 1,
      });

      const soLuotDaQuet = lichSu.length;
      const hoSoMoi = capNhatHoSo(hoSo, sp, "bo_qua", soLuotDaQuet);
      setHoSo(hoSoMoi);
      luuHoSoLocal(hoSoMoi);
      danhDauCanDongBoHoSo();

      setLichSu((prev) => [
        ...prev,
        { sanPham: sp, hanhDong: "bo_qua", hoSoTruoc: hoSo },
      ]);

      setIndexHienTai((prev) => prev + 1);
      capNhatAnimState("");
      setDragOffset({ dx: 0, dy: 0 });
    };

    if (isReduced) {
      hoanTat();
      return;
    }

    capNhatAnimState("skip");
    setTimeout(() => {
      hoanTat();
    }, 380);
  }, [theHienTai, capNhatAnimState, hoSo, lichSu.length, indexHienTai]);

  // Xử lý Vào giỏ
  const xuLyVaoGio = useCallback(() => {
    if (!theHienTai || animStateRef.current) return;
    const sp = theHienTai.san_pham;

    const isReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const hoanTat = () => {
      themVaoGio(sp.id, 1);
      setGioHang(layGioHang());
      setSoLuongGio((prev) => prev + 1);

      // Vào giỏ cũng tính là thích mạnh
      themDaThich(sp.id);
      setDaThich((prev) => (prev.includes(sp.id) ? prev : [sp.id, ...prev]));

      ghiLuotQuet({
        san_pham_id: sp.id,
        hanh_dong: "gio",
        nguon: theHienTai.nguon,
        vi_tri: indexHienTai + 1,
      });

      const soLuotDaQuet = lichSu.length;
      const hoSoMoi = capNhatHoSo(hoSo, sp, "gio", soLuotDaQuet);
      setHoSo(hoSoMoi);
      luuHoSoLocal(hoSoMoi);
      danhDauCanDongBoHoSo();

      setLichSu((prev) => [
        ...prev,
        { sanPham: sp, hanhDong: "gio", hoSoTruoc: hoSo },
      ]);

      setIndexHienTai((prev) => prev + 1);
      capNhatAnimState("");
      setDragOffset({ dx: 0, dy: 0 });
    };

    if (isReduced) {
      hoanTat();
      return;
    }

    capNhatAnimState("cart");
    setToast("vaoGio");

    setTimeout(() => {
      hoanTat();
    }, 380);

    setTimeout(() => {
      setToast("");
    }, 900);
  }, [theHienTai, capNhatAnimState, hoSo, lichSu.length, indexHienTai]);

  // Xử lý Hoàn tác
  const xuLyHoanTac = useCallback(() => {
    if (lichSu.length === 0 || indexHienTai <= 0 || animStateRef.current) return;

    const buocCuoi = lichSu[lichSu.length - 1];
    const sp = buocCuoi.sanPham;

    // Phục hồi hồ sơ
    const hoSoPhucHoi = hoanTacHoSo(
      hoSo,
      sp,
      buocCuoi.hanhDong,
      lichSu.length - 1
    );
    setHoSo(hoSoPhucHoi);
    luuHoSoLocal(hoSoPhucHoi);
    danhDauCanDongBoHoSo();

    ghiLuotQuet({
      san_pham_id: sp.id,
      hanh_dong: "hoan_tac",
      vi_tri: indexHienTai,
    });

    // Gỡ khỏi danh sách tương ứng
    if (buocCuoi.hanhDong === "thich") {
      xoaDaThich(sp.id);
      setDaThich((prev) => prev.filter((id) => id !== sp.id));
    } else if (buocCuoi.hanhDong === "gio") {
      giamSoLuongGio(sp.id);
      setGioHang(layGioHang());
      setSoLuongGio((prev) => Math.max(0, prev - 1));
      xoaDaThich(sp.id);
      setDaThich((prev) => prev.filter((id) => id !== sp.id));
    } else if (buocCuoi.hanhDong === "bo_qua") {
      xoaDaBoQua(sp.id);
    }

    setLichSu((prev) => prev.slice(0, -1));
    setIndexHienTai((prev) => Math.max(0, prev - 1));
    setHienTheDealDacBiet(false);
  }, [lichSu, indexHienTai, hoSo]);

  // Phím tắt bàn phím (máy tính): giữ ref hàm mới nhất đồng bộ ngay sau DOM commit để không rớt phím khi chuyển thẻ nhanh
  const keyHandlersRef = useRef({
    sanPhamChiTiet,
    theHienTai,
    xuLyThich,
    xuLyBoQua,
    xuLyVaoGio,
    xuLyHoanTac,
  });

  useLayoutEffect(() => {
    keyHandlersRef.current = {
      sanPhamChiTiet,
      theHienTai,
      xuLyThich,
      xuLyBoQua,
      xuLyVaoGio,
      xuLyHoanTac,
    };
  });

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      const h = keyHandlersRef.current;

      // Nếu đang mở dialog chi tiết thì phím Escape để đóng
      if (h.sanPhamChiTiet) {
        if (e.key === "Escape") setSanPhamChiTiet(null);
        return;
      }

      if (e.key === "ArrowRight") {
        e.preventDefault();
        h.xuLyThich();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        h.xuLyBoQua();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        h.xuLyVaoGio();
      } else if (e.key === "z" || e.key === "Z" || e.key === "Backspace") {
        e.preventDefault();
        h.xuLyHoanTac();
      } else if (e.key === " " || e.code === "Space") {
        e.preventDefault();
        if (h.theHienTai) {
          setSanPhamChiTiet(h.theHienTai.san_pham);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Tính toán scale và style của các nút điều khiển khi đang kéo
  const { dx, dy } = dragOffset;
  const skipBtnScale = dx < 0 ? Math.min(1.16, 1 + -dx / 400) : 1;
  const skipBtnBg = dx < -55 ? "#F7EEEB" : "#FFFFFF";
  const likeBtnScale = dx > 0 ? Math.min(1.16, 1 + dx / 400) : 1;
  const likeRing = dx > 0 ? Math.min(8, (dx / 110) * 8) : 0;
  const cartBtnScale =
    dy < 0 && Math.abs(dx) < 60 ? Math.min(1.16, 1 + -dy / 400) : 1;

  // Lý do gợi ý & ghi chú deal cho thẻ hiện tại
  const lyDoHienTai = theHienTai
    ? lyDoGoiY(tThe, nhan, theHienTai.san_pham.van_de, theHienTai.san_pham.loai_da)
    : undefined;

  const ghiChuDealHienTai = theHienTai
    ? ghiChuDealTheoNgonNgu(tGhiChu, ngonNgu, theHienTai.san_pham, danhSachDeals)
    : undefined;

  // Top deal cho bạn hiển thị ở cột phải trên máy tính bảng & máy tính
  const topDealsAside = useMemo(() => {
    return layDanhSachDealChoBan(
      danhSachDeals,
      hoSo,
      sanPhamMap,
      daThich,
      gioHang
    ).slice(0, 3);
  }, [danhSachDeals, hoSo, sanPhamMap, daThich, gioHang]);

  // Tóm tắt giỏ cho cột phải trên máy tính bảng & máy tính
  const ketQuaGioAside = useMemo(() => {
    const mucInputs: MucGioInput[] = gioHang.map((m) =>
      m.loai === "combo" || m.dealId
        ? {
            loai: "combo" as const,
            deal_id: (m.dealId || m.sanPhamId) as string,
            so_luong: m.soLuong,
          }
        : {
            loai: "san_pham" as const,
            san_pham_id: m.sanPhamId as string,
            so_luong: m.soLuong,
          }
    );
    return tinhGio(mucInputs, danhSachSanPham, danhSachDeals, chuanHoaNgay(layHomNay()), {
      daThich,
    });
  }, [gioHang, danhSachSanPham, danhSachDeals, daThich]);

  if (!daKiemTraKhaoSat) {
    return (
      <div className="flex-1 flex items-center justify-center p-6">
        <h1 className="sr-only">{t("tieuDe")}</h1>
      </div>
    );
  }

  return (
    <div className="w-full h-full flex flex-col items-center bg-trang font-sans text-den overflow-hidden relative">
      <style>{`
        @keyframes vq-pop {
          0% { transform: scale(1); }
          35% { transform: scale(1.22); }
          70% { transform: scale(0.94); }
          100% { transform: scale(1); }
        }
        @keyframes vq-heart {
          0% { transform: translate(0, 0) scale(0.4); opacity: 0; }
          15% { opacity: 1; }
          100% { transform: translate(var(--x), -150px) scale(1.15); opacity: 0; }
        }
        @keyframes vq-toast {
          0% { transform: translateX(-50%) scale(0.6); opacity: 0; }
          30% { transform: translateX(-50%) scale(1.08); opacity: 1; }
          100% { transform: translateX(-50%) scale(1); opacity: 1; }
        }
      `}</style>
      <h1 className="sr-only">{t("tieuDe")}</h1>

        {/* Khung nội dung co giãn 3 mốc: 1 cột mobile | 2 cột tablet | 3 cột PC */}
        <div className="w-full flex-1 min-h-0 flex justify-center md:gap-6 lg:grid lg:grid-cols-[minmax(220px,280px)_minmax(360px,1fr)_minmax(260px,340px)] max-w-[1280px] px-0 md:px-6 lg:px-8 py-0 md:py-4 lg:gap-8 items-stretch">
          {/* Cột trái (Desktop >= 1024px): Gu của bạn & Phím tắt (QuetPC) */}
          <aside
            aria-label={t("guCuaBan")}
            className="hidden lg:flex flex-col gap-5 shrink-0 pt-2 overflow-y-auto"
          >
            <section className="rounded-[24px] bg-kem p-5 flex flex-col gap-3.5 border border-vien">
              <div className="flex justify-between items-center">
                <h2 className="m-0 text-[18px] font-bold">{t("guCuaBan")}</h2>
                <Link
                  href="/bat-dau"
                  className="text-[14px] font-semibold text-den hover:underline"
                >
                  {t("sua")}
                </Link>
              </div>
              <div className="flex flex-wrap gap-2">
                {guTags.map((tag) => (
                  <span
                    key={`${tag.nhom}-${tag.ma}`}
                    className="h-[34px] px-3.5 rounded-full bg-be text-den text-[13px] font-semibold flex items-center"
                  >
                    {nhanGuTag(tag)}
                  </span>
                ))}
              </div>
              <p className="m-0 text-[13px] text-xam-dam leading-[1.5]">
                {t("webHoc")}
              </p>
            </section>

            <section className="rounded-[24px] border border-vien p-5 flex flex-col gap-3.5 bg-trang">
              <h2 className="m-0 text-[18px] font-bold">{t("phimTat")}</h2>
              <ul className="m-0 p-0 list-none flex flex-col gap-2.5 text-[14px]">
                <li className="flex items-center justify-between">
                  <span>{t("boQua")}</span>
                  <kbd className="min-w-[28px] h-7 px-2 rounded-lg border border-hong bg-kem/40 font-semibold text-[13px] flex items-center justify-center">
                    ←
                  </kbd>
                </li>
                <li className="flex items-center justify-between">
                  <span>{t("thich")}</span>
                  <kbd className="min-w-[28px] h-7 px-2 rounded-lg border border-hong bg-kem/40 font-semibold text-[13px] flex items-center justify-center">
                    →
                  </kbd>
                </li>
                <li className="flex items-center justify-between">
                  <span>{t("vaoGio")}</span>
                  <kbd className="min-w-[28px] h-7 px-2 rounded-lg border border-hong bg-kem/40 font-semibold text-[13px] flex items-center justify-center">
                    ↑
                  </kbd>
                </li>
                <li className="flex items-center justify-between">
                  <span>{t("hoanTac")}</span>
                  <kbd className="min-w-[28px] h-7 px-2 rounded-lg border border-hong bg-kem/40 font-semibold text-[13px] flex items-center justify-center">
                    Z
                  </kbd>
                </li>
                <li className="flex items-center justify-between">
                  <span>{t("xemChiTiet")}</span>
                  <kbd className="min-w-[28px] h-7 px-2 rounded-lg border border-hong bg-kem/40 font-semibold text-[13px] flex items-center justify-center">
                    Space
                  </kbd>
                </li>
              </ul>
            </section>
          </aside>

          {/* Cột giữa: Thanh phụ + Deck quẹt + 4 nút */}
          <div className="flex-1 min-w-0 h-full flex flex-col items-center justify-between max-w-[460px] w-full mx-auto">
            {/* Thanh phụ: Xếp theo + Sửa */}
            <div className="w-full max-w-[480px] px-5 pt-1 pb-2.5 flex items-center gap-1.5 text-[13px] shrink-0 lg:hidden">
              <span className="text-xam">{t("xepTheo")}</span>
              {moiQuanTamLabels.length > 0 ? (
                moiQuanTamLabels.map((ma) => (
                  <span
                    key={ma}
                    className="h-[26px] px-2.5 rounded-full bg-kem flex items-center font-medium text-den"
                  >
                    {nhan.vanDe(ma)}
                  </span>
                ))
              ) : (
                <span className="h-[26px] px-2.5 rounded-full bg-kem flex items-center font-medium text-den">
                  {nhan.phuHopNhat()}
                </span>
              )}
              <Link
                href="/bat-dau"
                className="ml-auto font-medium text-den no-underline py-1 px-1.5 hover:underline"
              >
                {t("sua")}
              </Link>
            </div>

            {/* Khu vực Deck quẹt thẻ */}
            <section
              ref={khuDeckRef}
              aria-label={t("theSanPham")}
              className="relative flex-1 min-h-0 w-full px-4 md:px-0 max-w-[440px]"
            >
              <div className="relative w-full h-full">
          {hienTheDealDacBiet ? (
            <TheDealDacBiet
              onBoQua={() => setHienTheDealDacBiet(false)}
              soMonHopDa={daThich.length}
              dealTop={dealTopDacBiet}
              tenThuongHieuNoiBat={thongTinThuongHieu.ten}
              soMonThuongHieu={thongTinThuongHieu.dem}
            />
          ) : !daSanSang ? (
            <div className="absolute inset-0 rounded-[28px] bg-kem border border-vien p-8 flex flex-col items-center justify-center gap-3 text-center">
              <div className="w-10 h-10 rounded-full border-2 border-primary border-t-transparent animate-spin mb-1" />
              <span className="font-bold text-[16px] tracking-[-0.3px] text-chu">
                {t("dangChuanBi")}
              </span>
            </div>
          ) : theHienTai ? (
            <>
              {/* Thẻ phía dưới tạo chiều sâu */}
              {theTiepTheo && (
                <div
                  aria-hidden="true"
                  className="absolute inset-x-3.5 top-3 -bottom-2 rounded-[28px] bg-kem border border-vien scale-[0.96] transition-transform pointer-events-none"
                />
              )}

              {/* Thẻ trên cùng tương tác */}
              <TheSanPham
                key={theHienTai.san_pham.id}
                sanPham={theHienTai.san_pham}
                lyDoGoiY={lyDoHienTai}
                ghiChuDeal={ghiChuDealHienTai}
                onThich={xuLyThich}
                onBoQua={xuLyBoQua}
                onVaoGio={xuLyVaoGio}
                onMoChiTiet={() => {
                  ghiLuotQuet({
                    san_pham_id: theHienTai.san_pham.id,
                    hanh_dong: "xem_chi_tiet",
                    nguon: theHienTai.nguon,
                    vi_tri: indexHienTai + 1,
                  });
                  setSanPhamChiTiet(theHienTai.san_pham);
                }}
                isTopCard={true}
                animState={animState}
                onDragStateChange={(dragX, dragY) =>
                  setDragOffset({ dx: dragX, dy: dragY })
                }
              />
            </>
          ) : daHetDeck ? (
            /* Khi đã xem hết thẻ (docs/01 mục 2.3) */
            <div className="absolute inset-0 rounded-[28px] bg-kem border border-vien p-8 flex flex-col items-center justify-center gap-3 text-center">
              <span className="font-bold text-[26px] tracking-[-0.5px]">
                {t("xemHet")}
              </span>
              <p className="m-0 text-[15px] leading-relaxed text-xam-dam">
                {t("xemHetMoTa", { so: daThich.length })}
              </p>
              <Link
                href="/deal"
                className={lopNut("chinh","lon")}
              >
                {t("xemDeal")}
              </Link>
              <Link
                href="/da-thich"
                className="font-medium text-den no-underline p-2 hover:underline text-[14px]"
              >
                {t("xemDaThich", { so: daThich.length })}
              </Link>
            </div>
          ) : null}

          {/* Toast thông báo quẹt */}
          {toast && (
            <div
              role="status"
              style={{ animation: "vq-toast 420ms ease-out both" }}
              className="absolute left-1/2 top-[120px] -translate-x-1/2 z-50 h-[68px] px-7 rounded-full bg-den text-trang shadow-[0_12px_32px_rgba(43,43,42,0.22)] flex items-center gap-3 whitespace-nowrap pointer-events-none"
            >
              {toast === "vaoGio" ? (
                <svg
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
                  <path d="M3 6h18" />
                  <path d="M16 10a4 4 0 0 1-8 0" />
                </svg>
              ) : (
                <svg
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="#FFFFFF"
                  stroke="#FFFFFF"
                  strokeWidth="1.4"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                </svg>
              )}
              <span className="font-bold text-[24px] tracking-[-0.5px]">
                {t(`toast.${toast}`)}
              </span>
            </div>
          )}

          {/* Heart burst khi thích */}
          {burst && (
            <div
              aria-hidden="true"
              className="absolute left-1/2 bottom-[140px] w-0 h-0 pointer-events-none z-50"
            >
              {HEARTS.map((h, i) => (
                <svg
                  key={i}
                  width={h.size}
                  height={h.size}
                  viewBox="0 0 24 24"
                  fill={h.fill}
                  stroke="#2B2B2A"
                  strokeWidth="1.2"
                  strokeLinejoin="round"
                  style={
                    {
                      position: "absolute",
                      left: -9,
                      top: -9,
                      "--x": `${h.x}px`,
                      animation: `vq-heart 820ms ease-out ${h.delay}ms both`,
                    } as React.CSSProperties
                  }
                >
                  <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                </svg>
              ))}
            </div>
          )}
              </div>
            </section>

            {/* Thanh 4 nút điều khiển */}
            <div className="h-[88px] shrink-0 flex items-center justify-center gap-4.5 my-1">
              {/* Nút hoàn tác */}
              <button
                type="button"
                onClick={xuLyHoanTac}
                disabled={lichSu.length === 0 || !!animState}
                aria-label={t("hoanTac")}
                className="w-[52px] h-[52px] rounded-full border-[1.5px] border-hong bg-trang flex items-center justify-center text-den cursor-pointer hover:bg-kem disabled:opacity-40 disabled:cursor-not-allowed transition-all"
              >
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M1 4v6h6" />
                  <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
                </svg>
              </button>

              {/* Nút Bỏ qua (✕) */}
              <button
                type="button"
                onClick={xuLyBoQua}
                disabled={!theHienTai || !!animState}
                aria-label={t("boQua")}
                style={{
                  transform: `scale(${skipBtnScale})`,
                  backgroundColor: skipBtnBg,
                }}
                className="w-[68px] h-[68px] rounded-full bg-nen-phu flex items-center justify-center text-den cursor-pointer transition-transform duration-100 disabled:opacity-40"
              >
                <svg
                  width="28"
                  height="28"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M18 6L6 18M6 6l12 12" />
                </svg>
              </button>

              {/* Nút Thích (♥) */}
              <button
                type="button"
                onClick={xuLyThich}
                disabled={!theHienTai || !!animState}
                aria-label={t("thich")}
                style={{
                  transform: `scale(${likeBtnScale})`,
                  boxShadow: likeRing > 0 ? `0 0 0 ${likeRing}px #CFE3D5` : "none",
                }}
                className="w-[68px] h-[68px] rounded-full bg-hong text-den flex items-center justify-center cursor-pointer transition-transform duration-100 disabled:opacity-40"
              >
                <svg
                  width="28"
                  height="28"
                  viewBox="0 0 24 24"
                  fill="#FFFFFF"
                  stroke="#FFFFFF"
                  strokeWidth="1.4"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                </svg>
              </button>

              {/* Nút Thêm vào giỏ (👜) */}
              <button
                type="button"
                onClick={xuLyVaoGio}
                disabled={!theHienTai || !!animState}
                aria-label={t("ariaThemGio")}
                style={{
                  transform: `scale(${cartBtnScale})`,
                }}
                className="w-[52px] h-[52px] rounded-full border-[1.5px] border-hong bg-be text-den flex items-center justify-center cursor-pointer hover:opacity-90 transition-transform duration-100 disabled:opacity-40"
              >
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
                  <path d="M3 6h18" />
                  <path d="M16 10a4 4 0 0 1-8 0" />
                </svg>
              </button>
            </div>

            <p className="hidden md:block m-0 text-center text-[13px] text-xam pb-1 shrink-0">
              {t("huongDan")}
            </p>
          </div>

          {/* Cột phải (Tablet >= 768px cao >= 900px, Desktop >= 1024px): Deal cho bạn & Giỏ */}
          <aside
            aria-label={t("dealVaGio")}
            className="hidden md:flex [@media(max-width:1023px)_and_(max-height:899px)]:hidden flex-col gap-5 shrink-0 w-[260px] lg:w-[320px] pt-2 overflow-y-auto max-h-full"
          >
            <section className="rounded-[24px] bg-oliu-nhat p-5 flex flex-col gap-3.5 border border-be/40">
              <div className="flex justify-between items-center">
                <h2 className="m-0 text-[18px] font-bold">{t("dealChoBan")}</h2>
                <Link
                  href="/deal"
                  className="text-[14px] font-semibold text-den hover:underline"
                >
                  {t("tatCa")}
                </Link>
              </div>
              <ul className="m-0 p-0 list-none flex flex-col gap-3">
                {topDealsAside.map((d) => (
                  <li key={d.id} className="flex items-center gap-3">
                    <span className="w-12 h-12 shrink-0 rounded-xl bg-trang border border-be/30 flex items-center justify-center text-[10px] font-bold text-xam-dam text-center px-1 overflow-hidden">
                      {d.id.split("-")[0]}
                    </span>
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span className="text-[13px] font-bold text-den leading-[1.3] truncate">
                        {truongTheoNgonNgu(d, "ten", ngonNgu)}
                      </span>
                      <span className="text-[12px] text-xam-dam truncate">
                        {truongTheoNgonNgu(d, "hook", ngonNgu) ||
                          (d.gia_combo
                            ? tienCoDon(d.gia_combo, ngonNgu)
                            : t("uuDaiBooth"))}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            <section className="rounded-[24px] border border-vien p-5 flex flex-col gap-3.5 bg-trang">
              <div className="flex justify-between items-center">
                <h2 className="m-0 text-[18px] font-bold">
                  {t("gio", { so: soLuongGio })}
                </h2>
                <Link
                  href="/gio"
                  className="text-[14px] font-semibold text-den hover:underline"
                >
                  {t("moGio")}
                </Link>
              </div>

              {ketQuaGioAside.cac_dong.length > 0 && (
                <ul className="m-0 p-0 list-none flex flex-col gap-2 text-[13px]">
                  {ketQuaGioAside.cac_dong.slice(0, 3).map((dong) => (
                    <li
                      key={`${dong.loai}-${dong.id}`}
                      className="flex items-center justify-between gap-2"
                    >
                      <span className="truncate text-den">
                        {dong.so_luong > 1 ? `${dong.so_luong}× ` : ""}
                        {tenDongGio(dong)}
                      </span>
                      <strong className="shrink-0 text-den">
                        {tienCoDon(dong.gia_sau_uu_dai, ngonNgu)}
                      </strong>
                    </li>
                  ))}
                </ul>
              )}

              {ketQuaGioAside.qua_du_kien && (
                <div className="rounded-xl bg-kem px-3 py-2 text-[12px] text-den">
                  {t("quaDuKien", { qua: dichQua(ketQuaGioAside.qua_du_kien, danhSachDeals, ngonNgu) })}
                </div>
              )}

              <div className="border-t border-vien pt-3 flex justify-between font-bold text-[15px]">
                <span>{t("tamTinh")}</span>
                <span>{tienCoDon(ketQuaGioAside.tong_tam_tinh, ngonNgu)}</span>
              </div>
              <Link
                href="/giu-hang"
                className={lopNut("chinh","vua",true)}
              >
                {t("giuHang")}
              </Link>
            </section>
          </aside>
        </div>

        {/* Dialog chi tiết sản phẩm */}
        <BangChiTiet
          sanPham={sanPhamChiTiet}
          dangMo={sanPhamChiTiet !== null}
          onDong={() => setSanPhamChiTiet(null)}
          onThich={xuLyThich}
          onThemGio={xuLyVaoGio}
          daThich={
            sanPhamChiTiet !== null && daThich.includes(sanPhamChiTiet.id)
          }
        />

        <MoiDangNhapKhiThich
          dangMo={dangMoMoiDangNhap}
          onDong={dongMoiDangNhap}
          tiep="/quet"
        />
      </div>
  );
}
