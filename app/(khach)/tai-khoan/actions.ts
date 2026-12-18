"use server";

import {
  layHoSoKhachServer,
  luuHoSoKhachServer,
  type KetQuaLayHoSo,
  type KetQuaLuuHoSo,
} from "@/lib/tai-khoan/kho-ho-so";
import type { DuLieuHoSoInput } from "@/lib/tai-khoan/ho-so";

export async function actionLayHoSo(
  accessToken: string | null
): Promise<KetQuaLayHoSo> {
  return layHoSoKhachServer(accessToken);
}

export async function actionLuuHoSo(
  accessToken: string | null,
  input: DuLieuHoSoInput
): Promise<KetQuaLuuHoSo> {
  return luuHoSoKhachServer(accessToken, input);
}
