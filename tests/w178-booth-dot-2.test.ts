import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/** #178 (BOD 04/12): khối booth ghi đợt 2 Christmas Square 11/12 – 03/01, giữ Tầng LL2 và 10:00 – 21:00; không còn "đến 29/11". */
describe("#178 · khối booth: Christmas Square 11/12 – 03/01", () => {
  const doc = (f: string) => fs.readFileSync(path.join(process.cwd(), f), "utf8");
  const boChuThich = (s: string) => s.split("\n").filter((l) => !l.trim().startsWith("#")).join("\n");

  it.each(["data/chien-dich/mac-dinh.yaml", "data/chien-dich/lopoe-better-balance.yaml"])("%s: ngày đợt 2, giữ địa chỉ và giờ", (f) => {
    const s = boChuThich(doc(f));
    const booth = s.slice(s.indexOf("- loai: booth"));
    expect(booth).toContain('ngay_cuoi: "Christmas Square · 11/12 – 03/01"');
    expect(booth).toContain('ngay_cuoi_en: "Christmas Square · 11 Dec – 3 Jan"');
    expect(booth).toContain('gio: "10:00 – 21:00"');
    expect(booth).toContain("Tầng LL2 Union Square");
    expect(s).not.toMatch(/29\/11|Nov 29/);
  });

  it("messages: khóa ngayCuoi mặc định (khi yaml không ghi) cũng là đợt 2", () => {
    expect(doc("messages/vi/trang-chu.json")).toContain('"ngayCuoi": "Christmas Square · 11/12 – 03/01"');
    expect(doc("messages/en/trang-chu.json")).toContain('"ngayCuoi": "Christmas Square · 11 Dec – 3 Jan"');
    for (const f of ["messages/vi/trang-chu.json", "messages/en/trang-chu.json"]) expect(doc(f)).not.toMatch(/29\/11|Nov 29/);
  });
});
