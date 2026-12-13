import type { CSSProperties } from "react";

/**
 * Hình trang trí mùa lễ dùng chung (tuyết rơi + dây thông). Luôn có trong DOM nhưng ẩn sẵn;
 * chỉ hiện khi <html data-mua="giang-sinh"> (xem components/mua-le/mua-le.css, lib/mua-le.ts).
 * Không có chữ, không nhận chạm (pointer-events: none), aria-hidden, tự tắt chuyển động khi
 * máy bật "giảm chuyển động".
 */

// Vị trí cố định (không random) để server và trình duyệt vẽ giống nhau.
// [trái %, cỡ px, thời gian rơi s, trễ s, lệch ngang px, độ rõ]
const BONG_TUYET: ReadonlyArray<readonly [number, number, number, number, number, number]> = [
  [4, 12, 15, -2, 26, 0.55],
  [14, 9, 19, -9, -18, 0.45],
  [25, 14, 17, -5, 30, 0.5],
  [37, 8, 21, -13, -22, 0.4],
  [48, 11, 16, -7, 18, 0.5],
  [59, 13, 20, -1, -28, 0.45],
  [70, 9, 18, -11, 24, 0.5],
  [82, 12, 22, -4, -16, 0.45],
  [92, 10, 17, -15, 20, 0.5],
  [9, 8, 23, -17, 14, 0.4],
  [31, 10, 24, -19, -20, 0.4],
  [54, 8, 25, -3, 22, 0.35],
  [76, 11, 23, -8, -24, 0.4],
  [88, 8, 26, -21, 16, 0.35],
];

export function TuyetRoi() {
  return (
    <div className="ml-tuyet" aria-hidden="true">
      {BONG_TUYET.map(([trai, co, giay, tre, lech, ro], i) => (
        <i
          key={i}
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
