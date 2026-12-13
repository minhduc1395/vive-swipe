"use client";

import { useEffect, useSyncExternalStore } from "react";
import { SAN_PHAM } from "@/lib/data/cong-khai";
import type { SanPham } from "@/lib/data/types";
import { taiSanPhamTuSupabase } from "@/lib/supabase/du-lieu";

/**
 * Danh sách sản phẩm cho app Ca (BOD 12/12): bảng `san_pham` trên Supabase gộp với bản tĩnh
 * (dòng DB đè dòng tĩnh cùng id). Mã chỉ có trên DB (vd RUEM, JEEARA) vẫn hiện ở gợi ý đếm,
 * nhập hàng và bảng tồn. Chưa tải xong / lỗi kết nối thì dùng bản tĩnh.
 */
export interface SanPhamCa {
  sanPham: readonly SanPham[];
  spTheoId: ReadonlyMap<string, SanPham>;
}

export function gopSanPhamCa(tinh: readonly SanPham[], db: readonly SanPham[]): SanPham[] {
  const m = new Map(tinh.map((sp) => [sp.id, sp]));
  for (const sp of db) m.set(sp.id, sp);
  return [...m.values()];
}

function taoBan(ds: readonly SanPham[]): SanPhamCa {
  return { sanPham: ds, spTheoId: new Map(ds.map((sp) => [sp.id, sp])) };
}

const BAN_TINH = taoBan(SAN_PHAM);
let ban = BAN_TINH;
let daTai = false;
const nghe = new Set<() => void>();

function taiMotLan() {
  if (daTai) return;
  daTai = true;
  void taiSanPhamTuSupabase()
    .then((db) => {
      if (db === SAN_PHAM) return;
      ban = taoBan(gopSanPhamCa(SAN_PHAM, db));
      for (const f of nghe) f();
    })
    .catch(() => {
      daTai = false;
    });
}

function dangKy(f: () => void) {
  nghe.add(f);
  return () => {
    nghe.delete(f);
  };
}

export function useSanPhamCa(): SanPhamCa {
  useEffect(taiMotLan, []);
  return useSyncExternalStore(
    dangKy,
    () => ban,
    () => BAN_TINH,
  );
}
