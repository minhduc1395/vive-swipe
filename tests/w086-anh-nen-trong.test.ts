import { describe, expect, it } from "vitest";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const THU_MUC_SAN_PHAM = join(process.cwd(), "public/san-pham");

function layTatCaAnhThe(): string[] {
  if (!existsSync(THU_MUC_SAN_PHAM)) return [];
  const ketQua: string[] = [];
  for (const muc of readdirSync(THU_MUC_SAN_PHAM, { withFileTypes: true })) {
    if (!muc.isDirectory()) continue;
    for (const tenFile of ["the.webp", "the-nho.webp"]) {
      const duongDan = join(THU_MUC_SAN_PHAM, muc.name, tenFile);
      if (existsSync(duongDan)) {
        ketQua.push(duongDan);
      }
    }
  }
  return ketQua.sort();
}

describe("W086 · ảnh thẻ trong public/san-pham phải có nền trong suốt (RGBA)", () => {
  const dsFile = layTatCaAnhThe();

  it("tìm thấy ảnh thẻ để kiểm tra", () => {
    expect(dsFile.length).toBeGreaterThan(0);
  });

  it("mọi the.webp (1000×1000) và the-nho.webp (400×400) đều RGBA và có ≥ 5% điểm ảnh trong suốt", async () => {
    const loi: string[] = [];

    for (const file of dsFile) {
      const laNho = file.endsWith("the-nho.webp");
      const kichThuocMongDoi = laNho ? 400 : 1000;
      const nhan = file.slice(THU_MUC_SAN_PHAM.length + 1);

      const { data, info } = await sharp(file)
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });

      const meta = await sharp(file).metadata();

      if (!meta.hasAlpha || meta.channels !== 4) {
        loi.push(`${nhan}: không có kênh alpha (hasAlpha=${meta.hasAlpha}, channels=${meta.channels})`);
        continue;
      }

      if (meta.width !== kichThuocMongDoi || meta.height !== kichThuocMongDoi) {
        loi.push(
          `${nhan}: sai kích thước ${meta.width}×${meta.height} (cần ${kichThuocMongDoi}×${kichThuocMongDoi})`
        );
        continue;
      }

      const tongPixel = info.width * info.height;
      let trongSuot = 0;
      for (let i = 3; i < data.length; i += 4) {
        if (data[i] < 250) trongSuot += 1;
      }
      const tyLe = trongSuot / tongPixel;
      if (tyLe < 0.05) {
        loi.push(`${nhan}: chỉ ${(tyLe * 100).toFixed(1)}% điểm ảnh trong suốt (cần ≥ 5%)`);
      }
    }

    expect(loi, loi.join("\n")).toEqual([]);
  });
});
