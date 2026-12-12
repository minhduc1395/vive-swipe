"use client";

import { useEffect } from "react";

const KHOA = "vive_xem_mua";
const CAC_MUA = ["giang-sinh"];

/**
 * Xem thử giao diện mùa lễ trên web thật mà khách chưa thấy (chỉ có hiệu lực trong tab đang mở):
 * - `?mua=giang-sinh`: bật giao diện Giáng sinh cho tab này.
 * - `?mua=tat`: tắt (kể cả khi mùa đang bật) để so sánh.
 * - `?mua=mac-dinh`: bỏ lựa chọn, về đúng trạng thái đang chạy cho khách.
 * Không đặt cookie, không gửi gì lên server.
 */
export function XemThuMuaLe() {
  useEffect(() => {
    try {
      const goc = document.documentElement;
      const chon = new URLSearchParams(window.location.search).get("mua");
      if (chon === "mac-dinh") {
        window.sessionStorage.removeItem(KHOA);
        return;
      }
      if (chon === "tat" || (chon && CAC_MUA.includes(chon))) {
        window.sessionStorage.setItem(KHOA, chon);
      }
      const luu = window.sessionStorage.getItem(KHOA);
      if (luu === "tat") goc.removeAttribute("data-mua");
      else if (luu && CAC_MUA.includes(luu)) goc.setAttribute("data-mua", luu);
    } catch {
      // Trình duyệt chặn sessionStorage: bỏ qua, giữ giao diện server trả về.
    }
  }, []);
  return null;
}
