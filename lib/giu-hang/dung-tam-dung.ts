"use client";

import { useSyncExternalStore } from "react";
import { dangTamDungGiuHang } from "./tam-dung";

const khongTheoDoi = () => () => {};

/**
 * #177: trạng thái tạm dừng giữ hàng phía client. Trang dựng sẵn lúc build nên không tin ngày lúc build:
 * server/lúc hydrate trả null (chưa biết), sau khi hydrate tính theo ngày thật của máy khách (giờ VN).
 */
export function useTamDungGiuHang(): boolean | null {
  return useSyncExternalStore(khongTheoDoi, () => dangTamDungGiuHang(), () => null);
}
