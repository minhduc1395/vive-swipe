import { THUT_TOI_DA } from "@/lib/ca/thong-bao-so-tay";

/** Các phép sửa chữ cho thanh công cụ soạn thông báo (chèn ký hiệu Markdown quanh chữ chọn). */

export interface KetQuaSua {
  giaTri: string;
  chonTu: number;
  chonDen: number;
}

/** Bọc chữ đang chọn bằng ký hiệu; chưa chọn gì thì chèn chữ mẫu và chọn sẵn chữ mẫu. */
export function bocChon(
  giaTri: string,
  tu: number,
  den: number,
  truoc: string,
  sau: string,
  chuMau = "chữ",
): KetQuaSua {
  const chon = giaTri.slice(tu, den);
  // Bấm lại lần nữa thì bỏ định dạng (chữ đang chọn đã được bọc đúng ký hiệu này)
  if (
    chon &&
    giaTri.slice(tu - truoc.length, tu) === truoc &&
    giaTri.slice(den, den + sau.length) === sau
  ) {
    return {
      giaTri: giaTri.slice(0, tu - truoc.length) + chon + giaTri.slice(den + sau.length),
      chonTu: tu - truoc.length,
      chonDen: den - truoc.length,
    };
  }
  const noi = chon || chuMau;
  return {
    giaTri: giaTri.slice(0, tu) + truoc + noi + sau + giaTri.slice(den),
    chonTu: tu + truoc.length,
    chonDen: tu + truoc.length + noi.length,
  };
}

/** Áp một phép biến đổi lên từng dòng có chữ đang chọn (cả dòng). */
export function suaTungDong(
  giaTri: string,
  tu: number,
  den: number,
  bienDoi: (dong: string, thuTu: number) => string,
): KetQuaSua {
  const dau = giaTri.lastIndexOf("\n", tu - 1) + 1;
  let cuoi = giaTri.indexOf("\n", den > tu && giaTri[den - 1] === "\n" ? den - 1 : den);
  if (cuoi === -1) cuoi = giaTri.length;
  const dongMoi = giaTri
    .slice(dau, cuoi)
    .split("\n")
    .map((d, i) => bienDoi(d, i))
    .join("\n");
  return {
    giaTri: giaTri.slice(0, dau) + dongMoi + giaTri.slice(cuoi),
    chonTu: dau,
    chonDen: dau + dongMoi.length,
  };
}

const DAU_DONG_RE = /^(\s*)(?:#{1,6}\s+|[-*+•]\s+|\d{1,4}[.)]\s+|>\s?)?/;

/** Đổi ký hiệu đầu dòng (tiêu đề, danh sách, lưu ý); bấm lại thì bỏ. Giữ mức lùi vào. */
export function doiDauDong(dong: string, dau: string, thuTu: number): string {
  const m = dong.match(DAU_DONG_RE);
  const thut = m?.[1] ?? "";
  const kyHieu = m?.[0].slice(thut.length) ?? "";
  const than = dong.slice(m?.[0].length ?? 0);
  const moi = dau === "1. " ? `${thuTu + 1}. ` : dau;
  const giong = dau === "1. " ? /^\d{1,4}[.)]\s+$/.test(kyHieu) : kyHieu === dau;
  return thut + (giong ? "" : moi) + than;
}

export function lui(dong: string, vao: boolean): string {
  if (vao) {
    const hien = (dong.match(/^ */)?.[0].length ?? 0) / 2;
    return hien >= THUT_TOI_DA ? dong : `  ${dong}`;
  }
  return dong.replace(/^ {1,2}|^\t/, "");
}
