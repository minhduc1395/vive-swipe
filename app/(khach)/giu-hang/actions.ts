"use server";

import { headers } from "next/headers";
import { ipNguoiGoi } from "@/lib/gioi-han-tan-suat";
import { xuLyTaoGiuHangCongKhai } from "@/lib/giu-hang/tao-giu-hang";
import type { KetQuaTaoGiuHang, ThongTinDatGiuHangInput } from "@/lib/giu-hang/types";

export async function actionTaoGiuHang(
  input: ThongTinDatGiuHangInput
): Promise<KetQuaTaoGiuHang> {
  return xuLyTaoGiuHangCongKhai(input, ipNguoiGoi(await headers()));
}
