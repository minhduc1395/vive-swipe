import type { CSSProperties } from "react";

/**
 * Hình trang trí mùa lễ dùng chung (tuyết rơi + dây thông). Luôn có trong DOM nhưng ẩn sẵn;
 * chỉ hiện khi <html data-mua="giang-sinh"> (xem components/mua-le/mua-le.css, lib/mua-le.ts).
 * Không có chữ, không nhận chạm (pointer-events: none), aria-hidden, tự tắt chuyển động khi
 * máy bật "giảm chuyển động".
 */

// Danh sách cố định, xếp cho giống ngẫu nhiên (không gọi Math.random) để server và trình duyệt
// vẽ giống nhau. Bông to bông nhỏ xen kẽ, chỗ rơi và nhịp rơi không đều. Chỉ 12 bông (điện thoại
// hiện 7 bông đầu) để không tranh sự chú ý với sản phẩm.
// [trái %, cỡ px, thời gian rơi s, trễ s, lệch ngang px, độ rõ, kiểu]
// kiểu: "hat" = chấm tròn trắng (bông nhỏ), "bong" = tinh thể tuyết trắng (bông to)
type KieuTuyet = "hat" | "bong";
const BONG_TUYET: ReadonlyArray<readonly [number, number, number, number, number, number, KieuTuyet]> = [
  [8, 6, 17, -3, 22, 0.95, "hat"],
  [27, 18, 21, -12, -26, 1, "bong"],
  [44, 4, 15, -7, 16, 0.9, "hat"],
  [61, 9, 19, -1, -20, 0.95, "hat"],
  [79, 14, 23, -16, 28, 1, "bong"],
  [93, 5, 16, -9, -14, 0.9, "hat"],
  [36, 7, 24, -19, 18, 0.95, "hat"],
  [17, 22, 26, -5, -30, 1, "bong"],
  [53, 5, 18, -14, 24, 0.9, "hat"],
  [70, 10, 22, -21, -18, 0.95, "hat"],
  [86, 16, 20, -10, 20, 1, "bong"],
  [3, 4, 25, -23, 14, 0.9, "hat"],
];

export function TuyetRoi() {
  return (
    <div className="ml-tuyet" aria-hidden="true">
      {BONG_TUYET.map(([trai, co, giay, tre, lech, ro, kieu], i) => (
        <i
          key={i}
          data-k={kieu}
          style={
            {
              "--x": `${trai}%`,
              "--c": `${co}px`,
              "--t": `${giay}s`,
              "--d": `${tre}s`,
              "--l": `${lech}px`,
              "--o": ro,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

/** Dây thông treo châu, nằm ngay dưới thanh điều hướng. Chiếm chỗ thật nên không đè lên nội dung. */
export function DayThong({ className = "" }: { className?: string }) {
  return <div className={`ml-day-thong ${className}`} aria-hidden="true" />;
}
